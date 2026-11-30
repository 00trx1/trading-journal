// ----- Image handling: client-side compression, thumbnails, Storage upload, signed URLs -----
import { useEffect, useState } from "react";
import { supabase, BUCKET } from "./supabase";
import { uid } from "./format";
import { QUALITY_VALUE, type Settings, type TradeImage } from "./types";

export const MAX_IMAGES_PER_TRADE = 10;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const WARN_BYTES = 5 * 1024 * 1024;
const MAX_BYTES = 15 * 1024 * 1024;

export interface ImgCheck {
  ok: boolean;
  error?: string;
  warn?: string;
}

/** Validate type and size (secure handling of files) */
export function validateImage(file: File, compress: boolean): ImgCheck {
  const type = file.type || "";
  if (!ALLOWED.includes(type) && !/\.(jpe?g|png|webp|gif)$/i.test(file.name))
    return { ok: false, error: `«${file.name}» تصویر معتبر نیست (فقط JPG, PNG, WebP, GIF).` };
  if (file.size > MAX_BYTES) return { ok: false, error: `«${file.name}» بیش از ۱۵ مگابایت است و پذیرفته نمی‌شود.` };
  if (!compress && file.size > WARN_BYTES) return { ok: true, warn: `«${file.name}» بزرگ است؛ پیشنهاد می‌شود «کاهش حجم عکس» را فعال کنید.` };
  return { ok: true };
}

async function loadBitmap(src: Blob): Promise<{ draw: CanvasImageSource; w: number; h: number; close: () => void }> {
  if ("createImageBitmap" in window) {
    try {
      const bmp = await createImageBitmap(src, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { draw: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(src);
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error("خواندن تصویر ممکن نیست"));
    img.src = url;
  });
  return { draw: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
}

function canvasToBlob(c: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> {
  return new Promise((res) => c.toBlob((b) => res(b), type, q));
}

export interface Compressed {
  blob: Blob;
  width: number;
  height: number;
  ext: "webp" | "jpg";
}

/** Resize (longest side ≤ maxDim) and convert to WebP (fallback JPEG). Aims for ~100-250KB. */
export async function compressImage(src: Blob, maxDim = 1600, quality = 0.7, targetBytes = 260 * 1024): Promise<Compressed> {
  const bm = await loadBitmap(src);
  try {
    const scale = Math.min(1, maxDim / Math.max(bm.w, bm.h));
    let w = Math.round(bm.w * scale);
    let h = Math.round(bm.h * scale);
    let q = quality;
    let best: Blob | null = null;
    let type = "image/webp";
    for (let attempt = 0; attempt < 4; attempt++) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bm.draw, 0, 0, w, h);
      let blob = await canvasToBlob(c, "image/webp", q);
      if (!blob || blob.type !== "image/webp") {
        type = "image/jpeg";
        blob = await canvasToBlob(c, "image/jpeg", q);
      }
      if (!blob) throw new Error("فشرده‌سازی ناموفق بود");
      best = blob;
      if (blob.size <= targetBytes) break;
      q = Math.max(0.45, q - 0.1);
      if (attempt >= 1) {
        w = Math.round(w * 0.85);
        h = Math.round(h * 0.85);
      }
    }
    return { blob: best!, width: w, height: h, ext: type === "image/webp" ? "webp" : "jpg" };
  } finally {
    bm.close();
  }
}

export async function makeThumb(src: Blob): Promise<Compressed> {
  return compressImage(src, 400, 0.7, 40 * 1024);
}

export function settingsQuality(s: Settings): number {
  return QUALITY_VALUE[s.imageQuality] ?? 0.7;
}

// ----------------------------------------------------------------- storage
export interface UploadResult {
  path: string;
  thumb_path: string | null;
  size_bytes: number;
}

/** Upload full image + thumbnail to the PRIVATE bucket at {user_id}/{trade_id}/{uuid}.ext */
export async function uploadTradeImage(userId: string, tradeId: string, full: Blob, fullExt: string, thumb?: Blob | null): Promise<UploadResult> {
  const id = uid();
  const path = `${userId}/${tradeId}/${id}.${fullExt}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, full, {
    contentType: full.type || "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw error;
  let thumb_path: string | null = null;
  if (thumb) {
    const tp = `${userId}/${tradeId}/${id}_t.webp`;
    const r = await supabase.storage.from(BUCKET).upload(tp, thumb, { contentType: thumb.type || "image/webp", cacheControl: "31536000", upsert: false });
    if (!r.error) thumb_path = tp;
  }
  return { path, thumb_path, size_bytes: full.size + (thumb?.size ?? 0) };
}

export async function removeFiles(paths: (string | null | undefined)[]): Promise<void> {
  const list = paths.filter((p): p is string => !!p);
  for (let i = 0; i < list.length; i += 100) {
    const { error } = await supabase.storage.from(BUCKET).remove(list.slice(i, i + 100));
    if (error) throw error;
  }
}

// ----------------------------------------------------------------- signed URLs (cached)
const urlCache = new Map<string, { url: string; exp: number }>();
const inflight = new Map<string, Promise<string | null>>();
const TTL = 3600;

export function getSignedUrl(path: string): Promise<string | null> {
  const hit = urlCache.get(path);
  if (hit && hit.exp > Date.now()) return Promise.resolve(hit.url);
  const pending = inflight.get(path);
  if (pending) return pending;
  const p = supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, TTL)
    .then(({ data }) => {
      inflight.delete(path);
      if (!data?.signedUrl) return null;
      urlCache.set(path, { url: data.signedUrl, exp: Date.now() + (TTL - 300) * 1000 });
      return data.signedUrl;
    })
    .catch(() => {
      inflight.delete(path);
      return null;
    });
  inflight.set(path, p);
  return p;
}

export function useSignedUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (path ? urlCache.get(path)?.url ?? null : null));
  useEffect(() => {
    let alive = true;
    if (!path) {
      setUrl(null);
      return;
    }
    getSignedUrl(path).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [path]);
  return url;
}

/** Re-compress already uploaded images (frees storage). Returns bytes saved. */
export async function recompressExisting(
  images: TradeImage[],
  settings: Settings,
  onProgress: (done: number, total: number) => void
): Promise<{ saved: number; changed: number }> {
  const candidates = images.filter((i) => i.size_bytes > 350 * 1024);
  let saved = 0;
  let changed = 0;
  let done = 0;
  for (const img of candidates) {
    try {
      const dl = await supabase.storage.from(BUCKET).download(img.path);
      if (dl.error || !dl.data) throw dl.error;
      const comp = await compressImage(dl.data, settings.maxDimension, settingsQuality(settings));
      const thumbSize = img.thumb_path ? Math.max(0, img.size_bytes - dl.data.size) : 0;
      if (comp.blob.size < dl.data.size * 0.9) {
        const base = img.path.replace(/\.[a-z0-9]+$/i, "");
        const newPath = `${base}.${comp.ext}`;
        const up = await supabase.storage.from(BUCKET).upload(newPath, comp.blob, { contentType: comp.blob.type, upsert: true });
        if (up.error) throw up.error;
        const { error } = await supabase.from("trade_images").update({ path: newPath, size_bytes: comp.blob.size + thumbSize }).eq("id", img.id);
        if (error) throw error;
        if (newPath !== img.path) await removeFiles([img.path]);
        urlCache.delete(img.path);
        saved += dl.data.size - comp.blob.size;
        changed++;
      }
    } catch {
      /* skip this image */
    }
    done++;
    onProgress(done, candidates.length);
  }
  return { saved, changed };
}
