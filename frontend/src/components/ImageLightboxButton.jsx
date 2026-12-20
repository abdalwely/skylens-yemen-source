import { useEffect, useState } from "react";
import { Expand, X } from "lucide-react";
import { IMAGE_FALLBACK, handleImageFallback } from "@/shared/lib/imageFallback";

export default function ImageLightboxButton({ src, alt = "", className = "" }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => { if (event.key === "Escape") setOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKeyDown); };
  }, [open]);
  if (!src) return null;
  return <>
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="عرض صورة الغلاف بالحجم الكامل"
      title="عرض الصورة"
      className={`absolute inset-0 z-10 flex cursor-zoom-in items-start justify-end p-4 bg-transparent text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${className}`}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-black/65 backdrop-blur transition hover:border-primary hover:text-primary">
        <Expand className="h-4 w-4" />
      </span>
    </button>
    {open && <div role="dialog" aria-modal="true" aria-label={alt || "عارض الصورة"} onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }} className="fixed inset-0 z-[130] flex items-center justify-center bg-black/95 p-3 backdrop-blur-sm sm:p-8">
      <button type="button" onClick={() => setOpen(false)} aria-label="إغلاق" className="absolute end-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/70 text-white hover:bg-white/15"><X className="h-5 w-5" /></button>
      <img src={src || IMAGE_FALLBACK} alt={alt} onError={handleImageFallback} className="max-h-[90dvh] max-w-full rounded-lg object-contain" />
    </div>}
  </>;
}
