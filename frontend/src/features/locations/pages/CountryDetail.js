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

export default function CountryDetail() {
  return (
    <PageTransition testid="country-detail-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { slug } = useParams();
  const { t, L, lang } = useLang();
  const { data: country, loading } = useFetch(`/countries/${slug}`);

  if (loading) return <Loader />;
  if (!country) {
    return (
      <section className="flex min-h-[70vh] flex-col items-center justify-center gap-5 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-rec">
          404 · Country Not Found
        </p>
        <Link to="/locations" className="btn-ghost">
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />{" "}
          {t("nav.locations")}
        </Link>
      </section>
    );
  }

  const cityMap = Object.fromEntries(
    (country.cities || []).map((c) => [c.slug, L(c.name_ar, c.name_en)]),
  );

  return (
    <>
      <PageSeo title={country ? `${L(country.name_ar, country.name_en)} | Skylens-Yemen` : "مواقع التغطية | Skylens-Yemen"} description={country ? L(country.desc_ar, country.desc_en) : "اكتشف مواقع سكاي لينس اليمن."} image={country?.cover_image} lang={lang} />
      <section className="relative h-[54vh] min-h-[400px] overflow-hidden">
        <img
          src={country.cover_image || IMAGE_FALLBACK}
          alt={L(country.name_ar, country.name_en)}
          onError={handleImageFallback}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-void via-black/30 to-black/60" />
        <HudFrame />
        <ImageLightboxButton
          src={country.cover_image || IMAGE_FALLBACK}
          alt={L(
            country.name_ar || country.title_ar,
            country.name_en || country.title_en,
          )}
        />
        <div className="absolute inset-x-0 bottom-0 z-10 p-6 md:p-12">
          <div className="mx-auto max-w-7xl">
            <Link
              to="/locations"
              data-testid="country-back-link"
              className="mb-5 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.25em] text-white/70 transition-colors hover:text-primary"
            >
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />{" "}
              {t("nav.locations")}
            </Link>
            <h1
              data-testid="country-detail-title"
              className="text-4xl font-black text-white sm:text-5xl"
            >
              {L(country.name_ar, country.name_en)}
            </h1>
            <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-white/70">
              {(country.cities || []).length} {t("locations.cities")} ·{" "}
              {(country.works || []).length} {t("locations.works")}
              {country.is_demo ? ` · ${t("common.demo")}` : ""}
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 md:px-10">
        <Reveal>
          <p className="max-w-3xl text-lg leading-relaxed text-ink2">
            {L(country.desc_ar, country.desc_en)}
          </p>
        </Reveal>

        {country.cities?.length > 0 && (
          <div className="mt-16">
            <SectionHeading
              eyebrow={t("nav.cities")}
              title={t("country.cities")}
              testid="country-cities-heading"
            />
            <Stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {country.cities.map((c) => (
                <Item key={c.slug}>
                  <Link
                    to={`/cities/${c.slug}`}
                    data-testid={`city-card-${c.slug}`}
                    className="group block overflow-hidden rounded-2xl border border-line bg-card"
                  >
                    <div className="overflow-hidden">
                      <img
                        src={c.cover_image}
                        alt={L(c.name_ar, c.name_en)}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-[1.07]"
                      />
                    </div>
                    <div className="flex items-center justify-between p-4">
                      <div>
                        <h3 className="font-bold text-ink">
                          {L(c.name_ar, c.name_en)}
                        </h3>
                        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                          {c.is_demo ? t("common.demo") : ""}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-primary">→</span>
                    </div>
                  </Link>
                </Item>
              ))}
            </Stagger>
          </div>
        )}

        {country.works?.length > 0 && (
          <div className="mt-20">
            <SectionHeading
              eyebrow={t("nav.portfolio")}
              title={t("country.works")}
              testid="country-works-heading"
            />
            <Stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {country.works.map((w) => (
                <Item key={w.slug}>
                  <PortfolioCard
                    item={w}
                    cityLabel={cityMap[w.city_slug]}
                    aspect="aspect-[4/5]"
                  />
                </Item>
              ))}
            </Stagger>
          </div>
        )}
      </section>
    </>
  );
}
