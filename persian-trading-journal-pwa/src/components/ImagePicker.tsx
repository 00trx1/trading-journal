// ----- Screenshot picker for the trade form: camera / gallery / drag&drop, compression, reorder, zoom -----
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { ImageQuality, TradeImage } from "../lib/types";
import { QUALITY_LABEL, QUALITY_VALUE } from "../lib/types";
import { compressImage, makeThumb, MAX_IMAGES_PER_TRADE, validateImage } from "../lib/images";
import { fmtBytes, uid } from "../lib/format";
import { Icon } from "./icons";
import { Spinner } from "./ui";
import { ImageViewer, SignedImg } from "./ImageViewer";
import { toast } from "../store/ui";
import { cn } from "../utils/cn";

export interface ImageItem {
  key: string;
  existing?: TradeImage;
  file?: File;
  previewUrl?: string;
  blob?: Blob;
  thumb?: Blob;
  ext?: string;
  origSize: number;
  newSize?: number;
  status: "processing" | "ready" | "error";
  kind: "before" | "after" | "other";
  caption: string;
}

const KIND_LABEL = { before: "قبل از ورود", after: "بعد از خروج", other: "سایر" } as const;

export function existingToItem(i: TradeImage): ImageItem {
  return { key: i.id, existing: i, origSize: i.size_bytes, newSize: i.size_bytes, status: "ready", kind: i.kind, caption: i.caption ?? "" };
}

export function ImagePicker({
  items,
  setItems,
  compress,
  onCompressChange,
  quality,
  maxDim,
}: {
  items: ImageItem[];
  setItems: Dispatch<SetStateAction<ImageItem[]>>;
  compress: boolean;
  onCompressChange: (v: boolean) => void;
  quality: ImageQuality;
  maxDim: number;
}) {
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);

  const process = async (key: string, file: File) => {
    try {
      const thumb = await makeThumb(file);
      let blob: Blob = file;
      let ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) ext = "jpg";
      if (compress) {
        const c = await compressImage(file, maxDim, QUALITY_VALUE[quality]);
        // only use the compressed copy when it is really smaller
        if (c.blob.size < file.size || file.type === "image/png") {
          blob = c.blob;
          ext = c.ext;
        }
      }
      setItems((prev) => prev.map((it) => (it.key === key ? { ...it, blob, ext, thumb: thumb.blob, newSize: blob.size, status: "ready" } : it)));
    } catch {
      setItems((prev) => prev.map((it) => (it.key === key ? { ...it, status: "error" } : it)));
    }
  };

  const addFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    const list = Array.from(files);
    const room = MAX_IMAGES_PER_TRADE - items.length;
    if (room <= 0) return toast.error(`حداکثر ${MAX_IMAGES_PER_TRADE} تصویر برای هر معامله مجاز است.`);
    const accepted = list.slice(0, room);
    if (list.length > room) toast.info(`فقط ${room} تصویر دیگر اضافه می‌شود (سقف ${MAX_IMAGES_PER_TRADE}).`);
    const fresh: ImageItem[] = [];
    accepted.forEach((f) => {
      const v = validateImage(f, compress);
      if (!v.ok) return toast.error(v.error!);
      if (v.warn) toast.info(v.warn);
      fresh.push({ key: uid(), file: f, previewUrl: URL.createObjectURL(f), origSize: f.size, status: "processing", kind: "other", caption: "" });
    });
    if (!fresh.length) return;
    setItems((p) => [...p, ...fresh]);
    fresh.forEach((it) => process(it.key, it.file!));
  };

  // re-process pending images when compression options change
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const pending = items.filter((i) => i.file);
    if (!pending.length) return;
    setItems((prev) => prev.map((i) => (i.file ? { ...i, status: "processing" } : i)));
    pending.forEach((i) => process(i.key, i.file!));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compress, quality, maxDim]);

  const move = (idx: number, dir: -1 | 1) =>
    setItems((prev) => {
      const j = idx + dir;
      if (j < 0 || j >= prev.length) return prev;
      const a = [...prev];
      [a[idx], a[j]] = [a[j], a[idx]];
      return a;
    });
  const remove = (key: string) =>
    setItems((prev) => {
      const it = prev.find((i) => i.key === key);
      if (it?.previewUrl) URL.revokeObjectURL(it.previewUrl);
      return prev.filter((i) => i.key !== key);
    });
  const patch = (key: string, p: Partial<ImageItem>) => setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const totalNew = items.filter((i) => i.file).reduce((s, i) => s + (i.newSize ?? 0), 0);
  const totalOrig = items.filter((i) => i.file).reduce((s, i) => s + i.origSize, 0);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        addFiles(e.dataTransfer.files);
      }}
      className={cn("space-y-3 rounded-2xl transition-all", drag && "ring-2 ring-emerald-300 bg-emerald-400/5")}
    >
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => camRef.current?.click()} className="min-h-[52px] rounded-2xl bg-emerald-400/10 border border-emerald-400/30 text-emerald-200 font-semibold flex items-center justify-center gap-2 active:bg-emerald-400/20">
          <Icon name="camera" size={20} /> 📷 گرفتن عکس
        </button>
        <button type="button" onClick={() => galRef.current?.click()} className="min-h-[52px] rounded-2xl bg-emerald-400/10 border border-emerald-400/30 text-emerald-200 font-semibold flex items-center justify-center gap-2 active:bg-emerald-400/20">
          <Icon name="image" size={20} /> 🖼️ انتخاب از گالری
        </button>
      </div>
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={galRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      <div className="text-[11px] text-muted text-center">در رایانه می‌توانید تصاویر را اینجا رها کنید • حداکثر {MAX_IMAGES_PER_TRADE} تصویر</div>

      <label className="flex items-start gap-3 rounded-2xl bg-black/20 border border-emerald-400/15 p-3 cursor-pointer min-h-[52px]">
        <input type="checkbox" checked={compress} onChange={(e) => onCompressChange(e.target.checked)} className="w-5 h-5 mt-0.5 accent-emerald-500 shrink-0" />
        <span className="text-[13px] leading-6">
          کاهش حجم عکس <span className="text-accent">(پیشنهادی – برای صرفه‌جویی در فضای ذخیره‌سازی)</span>
          <span className="block text-[11px] text-muted">کیفیت: {QUALITY_LABEL[quality]} • حداکثر ابعاد: {maxDim}px • قابل تنظیم در تنظیمات</span>
        </span>
      </label>

      {items.length > 0 && (
        <div className="space-y-2.5">
          {items.map((it, idx) => (
            <div key={it.key} className="rounded-2xl bg-black/20 border border-emerald-400/15 p-2.5 flex gap-3">
              <button type="button" onClick={() => setViewer(idx)} className="w-20 h-20 rounded-xl overflow-hidden shrink-0 relative bg-black/30">
                {it.existing ? <SignedImg path={it.existing.thumb_path ?? it.existing.path} className="w-full h-full" /> : <img src={it.previewUrl} className="w-full h-full object-cover" alt="" />}
                {it.status === "processing" && (
                  <span className="absolute inset-0 bg-black/60 grid place-items-center text-accent">
                    <Spinner size={22} />
                  </span>
                )}
              </button>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="text-[11px] text-muted flex items-center justify-between gap-2">
                  <span dir="ltr" className="truncate">
                    {it.existing ? fmtBytes(it.existing.size_bytes) : it.status === "error" ? "خطا در پردازش" : compress && it.newSize !== undefined ? `${fmtBytes(it.origSize)} → ${fmtBytes(it.newSize)}` : fmtBytes(it.origSize)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="w-8 h-8 grid place-items-center rounded-lg bg-white/5" aria-label="بالا"><Icon name="arrowUp" size={15} /></button>
                    <button type="button" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} className="w-8 h-8 grid place-items-center rounded-lg bg-white/5" aria-label="پایین"><Icon name="arrowDown" size={15} /></button>
                    <button type="button" onClick={() => remove(it.key)} className="w-8 h-8 grid place-items-center rounded-lg bg-rose-500/20 text-rose-300" aria-label="حذف"><Icon name="trash" size={15} /></button>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((k) => (
                    <button type="button" key={k} onClick={() => patch(it.key, { kind: k })} className={cn("px-2.5 min-h-[30px] rounded-full text-[11px] border", it.kind === k ? "bg-emerald-400/20 border-emerald-400 text-emerald-200" : "border-white/10 text-muted")}>
                      {KIND_LABEL[k]}
                    </button>
                  ))}
                </div>
                <input value={it.caption} onChange={(e) => patch(it.key, { caption: e.target.value })} placeholder="توضیح تصویر (اختیاری)" className="field-input !min-h-[38px] !text-[12px] !rounded-xl" />
              </div>
            </div>
          ))}
          {compress && totalOrig > 0 && (
            <div className="text-[12px] text-accent text-center" dir="ltr">
              {fmtBytes(totalOrig)} → {fmtBytes(totalNew)}
            </div>
          )}
        </div>
      )}

      {viewer !== null && (
        <ImageViewer
          images={items.map((i) => ({ src: i.previewUrl, path: i.existing?.path, caption: i.caption || KIND_LABEL[i.kind] }))}
          index={viewer}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
}
