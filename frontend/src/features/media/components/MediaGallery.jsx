import { useMemo, useState } from "react";
import { useLang } from "@/app/providers/LanguageContext";
import MediaItem from "./MediaItem";
import { isSupabaseMediaUrl } from "./mediaUtils";

export default function MediaGallery({
  media,
  images,
  videos,
  title = "",
  resource = "portfolio",
  slug = "",
}) {
  const { t } = useLang();
  const [active, setActive] = useState("all");
  const items = useMemo(() => {
    if (Array.isArray(media))
      return media
        .filter(
          (m) =>
            m &&
            m.visible !== false &&
            isSupabaseMediaUrl(m.url, m.storage_bucket || "skylens-media"),
        )
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const legacy = [
      ...(Array.isArray(images)
        ? images.map((url) => ({ url, kind: "image" }))
        : []),
      ...(Array.isArray(videos)
        ? videos.map((url) => ({ url, kind: "video" }))
        : []),
    ];
    return legacy
      .filter((m) => isSupabaseMediaUrl(m.url))
      .map((m, i) => ({
        ...m,
        id: `legacy-${i}`,
        visible: true,
        sort_order: i,
        storage_bucket: "skylens-media",
      }));
  }, [media, images, videos]);
  if (!items.length) return null;
  const visible =
    active === "all"
      ? items
      : items.filter(
          (m) => m.kind === (active === "images" ? "image" : "video"),
        );
  const tabs = [
    { id: "all", label: t("media.all") || "الكل" },
    { id: "images", label: t("media.images") || "الصور" },
    { id: "videos", label: t("media.videos") || "الفيديوهات" },
  ];
  return (
    <section className="mt-14" aria-label={t("detail.gallery")}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary">
          {t("detail.gallery")}
        </h3>
        <div
          className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-card p-1"
          role="tablist"
          aria-label={t("detail.gallery")}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active === tab.id}
              onClick={() => setActive(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${active === tab.id ? "bg-primary text-void" : "text-ink2 hover:text-primary"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      {visible.length ? (
        <div className="mt-6 grid items-start gap-5 sm:grid-cols-2">
          {visible.map((item) => (
            <div key={item.id} className="min-w-0">
              <MediaItem
                item={item}
                alt={item.alt || `${title}`}
                resource={resource}
                slug={slug}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-6 text-sm text-ink3">لا توجد وسائط في هذا التصنيف.</p>
      )}
    </section>
  );
}
