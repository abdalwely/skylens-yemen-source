import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { HudFrame } from "./HUD";
import { IMAGE_FALLBACK, handleImageFallback } from "@/shared/lib/imageFallback";

export default function PortfolioCard({
  item,
  cityLabel,
  className = "",
  aspect = "aspect-[4/5]",
  priority = false,
  to,
}) {
  const { pick, t, L } = useLang();
  if (!item) return null;
  return (
    <Link
      data-testid={`portfolio-card-${item.slug}`}
      to={
        to ||
        (item.entry_kind === "project"
          ? `/projects/${item.slug}`
          : `/portfolio/${item.slug}`)
      }
      className={`group relative block overflow-hidden rounded-2xl border border-line bg-card ${className}`}
    >
      <div className={`${aspect} w-full overflow-hidden`}>
        <img
          src={item.cover_image || IMAGE_FALLBACK}
          onError={handleImageFallback}
          alt={pick(item.title_ar ?? item.title_en)}
          loading={priority ? "eager" : "lazy"}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]"
        />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
      <div className="pointer-events-none absolute start-4 top-4 flex flex-wrap gap-2">
        <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-white/90 backdrop-blur-sm">
          {item.entry_kind === "project" || item.type === "project"
            ? t("common.project") || t("nav.projects") || "مشروع"
            : t(`filter.type.${item.type}`)}
        </span>
        {item.is_demo && (
          <span
            data-testid="demo-badge"
            className="rounded-full border border-[color-mix(in_srgb,var(--c-primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--c-primary)_16%,transparent)] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-primary backdrop-blur-sm"
          >
            {t("common.demo")}
          </span>
        )}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold leading-snug text-white sm:text-xl">
            {L(item.title_ar, item.title_en)}
          </h3>
          {cityLabel && (
            <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-white/60">
              {cityLabel}
            </p>
          )}
        </div>
        <span className="flex h-10 w-10 shrink-0 translate-y-2 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
        </span>
      </div>
      <HudFrame className="opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
    </Link>
  );
}
