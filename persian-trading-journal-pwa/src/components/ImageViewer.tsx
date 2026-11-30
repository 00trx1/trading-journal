// ----- Signed-URL image + full-screen zoom viewer -----
import { useEffect, useState } from "react";
import { useSignedUrl } from "../lib/images";
import { Icon } from "./icons";
import { Skeleton } from "./ui";
import { cn } from "../utils/cn";

export interface ViewerImage {
  src?: string; // local object URL (not yet uploaded)
  path?: string; // storage path (private bucket)
  caption?: string | null;
}

export function SignedImg({ path, src, className, alt = "" }: { path?: string | null; src?: string; className?: string; alt?: string }) {
  const url = useSignedUrl(src ? null : path);
  const finalUrl = src ?? url;
  if (!finalUrl) return <Skeleton className={cn("w-full h-full", className)} />;
  return <img src={finalUrl} alt={alt} className={cn("object-cover", className)} loading="lazy" draggable={false} />;
}

function ZoomImg({ img, zoomed, onToggle }: { img: ViewerImage; zoomed: boolean; onToggle: () => void }) {
  const url = useSignedUrl(img.src ? null : img.path);
  const finalUrl = img.src ?? url;
  return (
    <div className={cn("flex-1 overflow-auto flex", zoomed ? "items-start justify-start" : "items-center justify-center")} onClick={onToggle}>
      {finalUrl ? (
        <img
          src={finalUrl}
          alt={img.caption ?? ""}
          draggable={false}
          className={cn("transition-all select-none", zoomed ? "max-w-none w-[250%] cursor-zoom-out" : "max-w-full max-h-full object-contain cursor-zoom-in")}
        />
      ) : (
        <div className="text-muted m-auto">در حال بارگذاری…</div>
      )}
    </div>
  );
}

export function ImageViewer({ images, index, onClose, onIndex }: { images: ViewerImage[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => setZoomed(false), [index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && index < images.length - 1) onIndex(index + 1);
      if (e.key === "ArrowRight" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [index, images.length, onClose, onIndex]);

  const img = images[index];
  if (!img) return null;
  return (
    <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col safe-top safe-bottom">
      <div className="flex items-center justify-between p-3 text-white">
        <button onClick={onClose} className="w-11 h-11 grid place-items-center rounded-full bg-white/10" aria-label="بستن">
          <Icon name="x" />
        </button>
        <div className="text-[13px] text-white/80 truncate px-2">{img.caption || ""}</div>
        <div className="text-[13px] text-white/70 w-11 text-center" dir="ltr">
          {index + 1}/{images.length}
        </div>
      </div>
      <ZoomImg img={img} zoomed={zoomed} onToggle={() => setZoomed((z) => !z)} />
      {images.length > 1 && (
        <div className="flex items-center justify-center gap-6 p-3">
          <button disabled={index === 0} onClick={() => onIndex(index - 1)} className="w-12 h-12 grid place-items-center rounded-full bg-white/10 text-white" aria-label="قبلی">
            <Icon name="chevRight" />
          </button>
          <button disabled={index === images.length - 1} onClick={() => onIndex(index + 1)} className="w-12 h-12 grid place-items-center rounded-full bg-white/10 text-white" aria-label="بعدی">
            <Icon name="chevLeft" />
          </button>
        </div>
      )}
    </div>
  );
}
