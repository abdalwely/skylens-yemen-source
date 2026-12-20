import { useEffect, useState } from "react";
import { Expand, ExternalLink, ImageOff, X } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { isSupabaseMediaUrl, isSupportedOriginalPostUrl } from "./mediaUtils";

export default function MediaItem({
  item,
  alt = "",
}) {
  const [failed, setFailed] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [videoError, setVideoError] = useState("");
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const isVideo = item.kind === "video";
  const isManagedFile = isSupabaseMediaUrl(
    item.url,
    item.storage_bucket || "skylens-media",
  );
  const link = isSupportedOriginalPostUrl(item.original_url)
    ? item.original_url
    : "";
  const openLabel = isArabic ? "مشاهدة المنشور الأصلي" : "View original post";

  useEffect(() => {
    if (!viewerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setViewerOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [viewerOpen]);

  const openViewer = () => {
    setVideoError("");
    setViewerOpen(true);
  };

  if (!isManagedFile || failed)
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-xl border border-line bg-card p-5 text-center text-ink3">
        <ImageOff className="h-8 w-8" />
        <span className="text-sm">
          {isArabic
            ? "تعذر عرض ملف الوسيط من التخزين السحابي"
            : "The cloud media file could not be displayed"}
        </span>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs text-primary hover:border-primary"
          >
            {openLabel} <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    );

  return (
    <>
      {isVideo ? (
        <div className="media-item-shell overflow-visible rounded-xl bg-transparent">
          <button
            type="button"
            onClick={openViewer}
            aria-label={isArabic ? "تشغيل الفيديو" : "Play video"}
            className="group relative block w-full overflow-hidden rounded-xl border border-line bg-black disabled:opacity-70"
          >
            <video
              src={item.url}
              poster={item.poster_url || item.poster || undefined}
              muted
              playsInline
              preload="metadata"
              className="aspect-video w-full object-cover"
              aria-label={alt}
              onError={() => setVideoError(isArabic ? "تعذر تحميل معاينة الفيديو." : "Unable to load the video preview.")}
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/35">
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/70 bg-black/65 text-white backdrop-blur">
                <span className="ms-1 border-y-[12px] border-y-transparent border-s-[18px] border-s-white" />
              </span>
            </span>
          </button>
          {videoError && (
            <p className="px-2 pt-2 text-xs text-rec">{videoError}</p>
          )}
          {link && (
            <div className="media-original-link-bar flex justify-end px-1 py-2">
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-transparent text-xs text-white/80 hover:text-primary"
              >
                {openLabel} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      ) : (
        <div className="media-item-shell overflow-visible rounded-xl bg-transparent">
          <button
            type="button"
            onClick={openViewer}
            aria-label={isArabic ? "عرض الصورة بحجم كبير" : "View image large"}
            className="group relative block w-full cursor-zoom-in overflow-hidden rounded-xl border border-line bg-black"
          >
            <img
              src={item.url}
              alt={alt}
              loading="lazy"
              className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              onError={() => setFailed(true)}
            />
            <span className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <Expand className="h-4 w-4" />
            </span>
          </button>
          {link && (
            <div className="media-original-link-bar flex justify-end px-1 py-2">
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-transparent text-xs text-ink2 hover:text-primary"
              >
                {openLabel} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      )}

      {viewerOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-3 backdrop-blur-sm sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={alt || (isArabic ? "عارض الوسائط" : "Media viewer")}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewerOpen(false);
          }}
        >
          <button
            type="button"
            onClick={() => setViewerOpen(false)}
            aria-label={isArabic ? "إغلاق" : "Close"}
            className="absolute end-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
          {isVideo ? (
            <video
              key={item.url}
              src={item.url}
              poster={item.poster_url || item.poster || undefined}
              controls
              autoPlay
              playsInline
              preload="metadata"
              onError={() => setVideoError(isArabic ? "تعذر تشغيل الفيديو. تحقق من صيغة الملف أو أعد رفع معاينة متوافقة." : "Video playback failed. Check the file format or upload a compatible preview.")}
              className="max-h-[88dvh] max-w-full rounded-lg bg-black"
            />
          ) : (
            <img
              src={item.url}
              alt={alt}
              className="max-h-[90dvh] max-w-full rounded-lg object-contain"
              onError={() => setFailed(true)}
            />
          )}
          {videoError && isVideo && (
            <p role="status" className="absolute bottom-16 left-1/2 w-[min(90%,32rem)] -translate-x-1/2 rounded-lg bg-black/85 px-4 py-3 text-center text-sm text-red-300">{videoError}</p>
          )}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-5 start-1/2 -translate-x-1/2 inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/70 px-4 py-2 text-xs text-white hover:border-primary"
            >
              {openLabel} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}
    </>
  );
}
