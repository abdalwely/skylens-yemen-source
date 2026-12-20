import { IMAGE_FALLBACK, handleImageFallback } from "@/shared/lib/imageFallback";
import PageSeo from "@/components/PageSeo";
import { Link, useParams } from "react-router-dom";
import ImageLightboxButton from "@/components/ImageLightboxButton";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import PageTransition from "@/components/PageTransition";
import { Reveal, SectionHeading, Stagger, Item } from "@/components/Reveal";
import PortfolioCard from "@/components/PortfolioCard";
import { HudFrame, Loader } from "@/components/HUD";

export default function CityDetail() {
  return (
    <PageTransition testid="city-detail-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { slug } = useParams();
  const { t, L, lang } = useLang();
  const { data: city, loading } = useFetch(`/cities/${slug}`);

  if (loading) return <Loader />;
  if (!city) {
    return (
      <section className="flex min-h-[70vh] flex-col items-center justify-center gap-5 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-rec">
          404 · City Not Found
        </p>
        <Link to="/cities" className="btn-ghost">
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" /> {t("nav.cities")}
        </Link>
      </section>
    );
  }

  return (
    <>
      <PageSeo title={city ? `${L(city.name_ar, city.name_en)} | Skylens-Yemen` : "المدن | Skylens-Yemen"} description={city ? L(city.desc_ar, city.desc_en) : "اكتشف المدن وأعمالها الجوية."} image={city?.cover_image} lang={lang} />
      <section className="relative h-[54vh] min-h-[400px] overflow-hidden">
        <img
          src={city.cover_image || IMAGE_FALLBACK}
          alt={L(city.name_ar, city.name_en)}
          onError={handleImageFallback}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-void via-black/30 to-black/60" />
        <HudFrame />
        <ImageLightboxButton
          src={city.cover_image || IMAGE_FALLBACK}
          alt={L(city.name_ar || city.title_ar, city.name_en || city.title_en)}
        />
        <div className="absolute inset-x-0 bottom-0 z-10 p-6 md:p-12">
          <div className="mx-auto max-w-7xl">
            <Link
              to="/cities"
              data-testid="city-back-link"
              className="mb-5 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.25em] text-white/70 transition-colors hover:text-primary"
            >
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />{" "}
              {t("nav.cities")}
            </Link>
            <h1
              data-testid="city-detail-title"
              className="text-4xl font-black text-white sm:text-5xl"
            >
              {L(city.name_ar, city.name_en)}
            </h1>
            <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-white/70">
              {L(city.country_name_ar, city.country_name_en)} ·{" "}
              {(city.works || []).length} {t("locations.works")}
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 md:px-10">
        <Reveal>
          <p className="max-w-3xl text-lg leading-relaxed text-ink2">
            {L(city.desc_ar, city.desc_en)}
          </p>
        </Reveal>

        {city.works?.length > 0 ? (
          <div className="mt-16">
            <SectionHeading
              eyebrow={t("nav.portfolio")}
              title={t("city.works")}
              testid="city-works-heading"
            />
            <Stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {city.works.map((w) => (
                <Item key={w.slug}>
                  <PortfolioCard
                    item={w}
                    cityLabel={L(city.name_ar, city.name_en)}
                    aspect="aspect-[4/5]"
                  />
                </Item>
              ))}
            </Stagger>
          </div>
        ) : (
          <div className="mt-16 flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed border-line text-ink2">
            {t("filter.empty")}
          </div>
        )}
      </section>
    </>
  );
}
