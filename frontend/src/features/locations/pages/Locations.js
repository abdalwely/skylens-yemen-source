import PageSeo from "@/components/PageSeo";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import PageTransition from "@/components/PageTransition";
import PageHeader, { Stagger, Item, Reveal } from "@/components/Reveal";
import { HudFrame, Loader, LoadError } from "@/components/HUD";

export default function Locations() {
  return (
    <PageTransition testid="locations-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { t, L, lang } = useLang();
  const { data: countries, loading, error } = useFetch("/countries");
  const { data: cities } = useFetch("/cities");

  return (
    <>
      <PageSeo title={lang === "ar" ? "مواقع التغطية | سكاي لينس اليمن" : "Coverage Locations | Skylens-Yemen"} description={lang === "ar" ? "تعرّف على الدول والمدن التي يعرضها معرض سكاي لينس اليمن للأعمال الجوية." : "Explore the countries and cities featured in the Skylens-Yemen aerial portfolio."} lang={lang} />
      <PageHeader
        eyebrow={t("nav.locations")}
        title={t("locations.title")}
        desc={t("locations.desc")}
        testid="locations-page-title"
      />
      <section className="px-5 pb-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          {loading ? (
            <Loader />
          ) : error ? (
            <LoadError />
          ) : (
            <Stagger
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              step={0.1}
            >
              {(countries || []).map((c) => (
                <Item key={c.slug}>
                  <Link
                    to={`/locations/country/${c.slug}`}
                    data-testid={`country-card-${c.slug}`}
                    className="group relative block h-[360px] overflow-hidden rounded-2xl border border-line bg-card"
                  >
                    <img
                      src={c.cover_image}
                      alt={L(c.name_ar, c.name_en)}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                    {c.is_demo && (
                      <span
                        data-testid="demo-badge"
                        className="absolute start-4 top-4 rounded-full border border-[color-mix(in_srgb,var(--c-primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--c-primary)_16%,transparent)] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-primary backdrop-blur-sm"
                      >
                        {t("common.demo")}
                      </span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-6">
                      <h2 className="text-2xl font-extrabold text-white">
                        {L(c.name_ar, c.name_en)}
                      </h2>
                      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/70">
                        {c.cities_count ?? 0} {t("locations.cities")} ·{" "}
                        {c.works_count ?? 0} {t("locations.works")}
                      </p>
                      <p className="mt-3 flex flex-wrap gap-2">
                        {(cities || [])
                          .filter((ci) => ci.country_slug === c.slug)
                          .slice(0, 4)
                          .map((ci) => (
                            <span
                              key={ci.slug}
                              className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-white/85 backdrop-blur-sm"
                            >
                              {L(ci.name_ar, ci.name_en)}
                            </span>
                          ))}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.25em] text-primary">
                        {t("common.explore")}{" "}
                        <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
                      </span>
                    </div>
                    <HudFrame className="opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  </Link>
                </Item>
              ))}
            </Stagger>
          )}
        </div>
      </section>
    </>
  );
}
