import PageSeo from "@/components/PageSeo";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import PageTransition from "@/components/PageTransition";
import PageHeader, { Reveal, Stagger, Item } from "@/components/Reveal";
import { Loader, LoadError } from "@/components/HUD";

export default function Cities() {
  return (
    <PageTransition testid="cities-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { t, L, lang } = useLang();
  const { data: cities, loading, error } = useFetch("/cities");
  const { data: countries } = useFetch("/countries");

  const groups = useMemo(() => {
    const byCountry = {};
    (cities || []).forEach((c) => {
      (byCountry[c.country_slug] ||= []).push(c);
    });
    return (countries || [])
      .filter((co) => byCountry[co.slug])
      .map((co) => ({ country: co, cities: byCountry[co.slug] }));
  }, [cities, countries]);

  return (
    <>
      <PageSeo title={lang === "ar" ? "المدن | سكاي لينس اليمن" : "Cities | Skylens-Yemen"} description={lang === "ar" ? "تصفح المدن اليمنية والمدن التجريبية وأعمال التصوير الجوي المرتبطة بكل مدينة." : "Browse cities and discover the aerial work associated with each location."} lang={lang} />
      <PageHeader
        eyebrow={t("nav.cities")}
        title={t("cities.title")}
        desc={t("cities.desc")}
        testid="cities-page-title"
      />
      <section className="px-5 pb-24 md:px-10">
        <div className="mx-auto max-w-7xl space-y-16">
          {loading ? (
            <Loader />
          ) : error ? (
            <LoadError />
          ) : (
            groups.map(({ country, cities: cs }) => (
              <div
                key={country.slug}
                data-testid={`cities-group-${country.slug}`}
              >
                <Reveal>
                  <Link
                    to={`/locations/country/${country.slug}`}
                    data-testid={`cities-country-link-${country.slug}`}
                    className="group inline-flex items-center gap-3"
                  >
                    <h2 className="text-2xl font-extrabold text-ink transition-colors group-hover:text-primary sm:text-3xl">
                      {L(country.name_ar, country.name_en)}
                    </h2>
                    {country.is_demo && (
                      <span className="rounded-full border border-[color-mix(in_srgb,var(--c-primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--c-primary)_16%,transparent)] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                        {t("common.demo")}
                      </span>
                    )}
                  </Link>
                </Reveal>
                <Stagger className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {cs.map((c) => (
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
                        <div className="p-4">
                          <h3 className="font-bold text-ink">
                            {L(c.name_ar, c.name_en)}
                          </h3>
                          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                            {c.works_count ?? 0} {t("locations.works")}
                          </p>
                        </div>
                      </Link>
                    </Item>
                  ))}
                </Stagger>
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}
