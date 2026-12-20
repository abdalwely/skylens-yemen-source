import { IMAGE_FALLBACK, handleImageFallback } from "@/shared/lib/imageFallback";
import PageSeo from "@/components/PageSeo";
import ImageLightboxButton from "@/components/ImageLightboxButton";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import { EASE } from "@/shared/lib/motion";
import PageTransition from "@/components/PageTransition";
import { Reveal, SectionHeading } from "@/components/Reveal";
import PortfolioCard from "@/components/PortfolioCard";
import { HudFrame, Loader } from "@/components/HUD";
import MediaGallery from "@/features/media/components/MediaGallery";

export default function PortfolioDetail() {
  return (
    <PageTransition testid="portfolio-detail-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { slug } = useParams();
  const { t, L, lang } = useLang();
  const { data: item, loading, error } = useFetch(`/portfolio/${slug}`);
  const { data: cities } = useFetch("/cities");

  const seoTitle = item ? `${L(item.title_ar, item.title_en)} | Skylens-Yemen` : "معرض الأعمال | Skylens-Yemen";
  const seoDescription = item ? L(item.desc_ar, item.desc_en) : "اكتشف الأعمال الجوية لسكاي لينس اليمن.";
  const pageSeo = <PageSeo title={seoTitle} description={seoDescription} image={item?.cover_image} lang={lang} />;

  if (loading) return <Loader />;

  if (error || !item) {
    return (
      <section className="flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-rec">
          404 · Work Not Found
        </p>

        <Link
          to="/portfolio"
          data-testid="portfolio-detail-back"
          className="btn-ghost"
        >
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
          {t("common.back_portfolio")}
        </Link>
      </section>
    );
  }

  const cityMap = Object.fromEntries(
    (cities || []).map((c) => [c.slug, L(c.name_ar, c.name_en)]),
  );

  const specs = [
    { k: "detail.type", v: t(`filter.type.${item.type}`) },
    {
      k: "filter.city",
      v: L(item.city_name_ar, item.city_name_en),
      to: `/cities/${item.city_slug}`,
    },
    {
      k: "filter.country",
      v: L(item.country_name_ar, item.country_name_en),
      to: `/locations/country/${item.country_slug}`,
    },
    { k: "detail.drone", v: item.specs?.drone },
    { k: "detail.lens", v: item.specs?.lens },
    { k: "detail.alt", v: item.specs?.altitude_m },
    { k: "detail.fps", v: item.specs?.fps },
  ];

  return (
    <>
      {pageSeo}
      {/* Cinematic cover */}
      <section className="relative h-[62vh] min-h-[440px] overflow-hidden">
        <motion.img
          src={item.cover_image || IMAGE_FALLBACK}
          alt={L(item.title_ar, item.title_en)}
          onError={handleImageFallback}
          initial={{ scale: 1.14 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.6, ease: EASE }}
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-void via-black/25 to-black/60" />

        <HudFrame />
        <ImageLightboxButton
          src={item.cover_image || IMAGE_FALLBACK}
          alt={L(item.name_ar || item.title_ar, item.name_en || item.title_en)}
        />

        <div className="absolute inset-x-0 bottom-0 z-10 p-6 md:p-12">
          <div className="mx-auto max-w-7xl">
            <Link
              to="/portfolio"
              data-testid="portfolio-detail-back"
              className="mb-6 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.25em] text-white/70 transition-colors hover:text-primary"
            >
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
              {t("common.back_portfolio")}
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-white/90 backdrop-blur-sm">
                {t(`filter.type.${item.type}`)}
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

            <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight text-white sm:text-5xl">
              {L(item.title_ar, item.title_en)}
            </h1>

            <p
              dir="ltr"
              className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-white/60"
            >
              {L(item.city_name_ar, item.city_name_en)}
            </p>
          </div>
        </div>
      </section>

      {/* Body */}
      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:px-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Reveal y={20}>
            <p className="text-lg leading-relaxed text-ink md:text-xl">
              {L(item.desc_ar, item.desc_en)}
            </p>
          </Reveal>

          <MediaGallery
            media={item.media}
            images={item.gallery}
            videos={item.videos}
            title={L(item.title_ar, item.title_en)}
            resource="portfolio"
            slug={slug}
          />
        </div>

        <aside className="lg:col-span-5">
          <Reveal delay={0.1} y={20}>
            <div
              data-testid="mission-specs"
              className="rounded-2xl border border-line bg-card p-6 md:p-8 lg:sticky lg:top-28"
            >
              <h3 className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary">
                {t("detail.specs")}
              </h3>

              <dl className="mt-6 space-y-4">
                {specs.map((s) => (
                  <div
                    key={s.k}
                    className="flex items-center justify-between gap-4 border-b border-line pb-3 last:border-0"
                  >
                    <dt className="shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                      {t(s.k)}
                    </dt>

                    <dd
                      dir="ltr"
                      className="text-end text-sm font-bold text-ink"
                    >
                      {s.to ? (
                        <Link
                          to={s.to}
                          className="text-link transition-opacity hover:opacity-75"
                        >
                          {s.v}
                        </Link>
                      ) : (
                        s.v
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Reveal>
        </aside>
      </section>

      {/* Related */}
      {item.related?.length > 0 && (
        <section className="px-5 pb-24 md:px-10">
          <div className="mx-auto max-w-7xl">
            <SectionHeading
              eyebrow={t("detail.related")}
              title={t("featured.title")}
              testid="related-heading"
            />

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {item.related.map((r) => (
                <Reveal key={r.slug}>
                  <PortfolioCard
                    item={r}
                    cityLabel={cityMap[r.city_slug]}
                    aspect="aspect-[4/5]"
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
