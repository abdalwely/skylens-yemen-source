import PageSeo from "@/components/PageSeo";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Search, ChevronDown } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import { EASE } from "@/shared/lib/motion";
import PageTransition from "@/components/PageTransition";
import PageHeader, { Reveal } from "@/components/Reveal";
import PortfolioCard from "@/components/PortfolioCard";
import { Loader, LoadError } from "@/components/HUD";

const TYPES = [
  "all",
  "aerial",
  "heritage",
  "nature",
  "urban",
  "fpv",
  "project",
];

export default function Portfolio() {
  return (
    <PageTransition testid="portfolio-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { t, L, lang } = useLang();
  const {
    data: works,
    loading: worksLoading,
    error: worksError,
  } = useFetch("/portfolio");
  const {
    data: projects,
    loading: projectsLoading,
    error: projectsError,
  } = useFetch("/projects");
  const { data: cities } = useFetch("/cities");
  const { data: countries } = useFetch("/countries");

  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get("type") === "project" ? "project" : "all";
  const [type, setType] = useState(initialType);
  const [country, setCountry] = useState("all");
  const [city, setCity] = useState("all");
  const [q, setQ] = useState("");

  const loading = worksLoading || projectsLoading;
  const error = worksError || projectsError;
  const allEntries = useMemo(
    () => [
      ...(works || []).map((item) => ({ ...item, entry_kind: "work" })),
      ...(projects || []).map((item) => ({
        ...item,
        entry_kind: "project",
        type: "project",
      })),
    ],
    [works, projects],
  );

  const cityMap = useMemo(
    () =>
      Object.fromEntries(
        (cities || []).map((c) => [c.slug, L(c.name_ar, c.name_en)]),
      ),
    [cities, L],
  );

  const cityOptions = useMemo(() => {
    if (!cities) return [];
    return country === "all"
      ? cities
      : cities.filter((c) => c.country_slug === country);
  }, [cities, country]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return allEntries.filter((w) => {
      if (type !== "all" && w.type !== type) return false;
      if (country !== "all" && w.country_slug !== country) return false;
      if (city !== "all" && w.city_slug !== city) return false;
      if (needle) {
        const hay =
          `${w.title_ar} ${w.title_en} ${w.desc_ar} ${w.desc_en}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [allEntries, type, country, city, q]);

  return (
    <>
      <PageSeo title={lang === "ar" ? "أعمالنا | سكاي لينس اليمن" : "Our Work | Skylens-Yemen"} description={lang === "ar" ? "استكشف مختارات التصوير الجوي والأعمال البصرية في اليمن، مع إمكانية التصفية حسب الموقع والنوع." : "Explore aerial photography and visual work from Yemen, filterable by location and category."} lang={lang} />
      <PageHeader
        eyebrow={t("filter.type.aerial")}
        title={lang === "ar" ? "أعمالنا" : "Our Work"}
        desc={t("portfolio.desc")}
        testid="portfolio-page-title"
      />
      <section className="px-5 pb-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          {/* Filters */}
          <Reveal className="rounded-2xl border border-line bg-card/70 p-4 md:p-5">
            <div
              data-testid="portfolio-filters"
              className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex flex-wrap gap-2">
                {TYPES.map((ty) => (
                  <button
                    key={ty}
                    type="button"
                    data-testid={`portfolio-filter-${ty}`}
                    onClick={() => {
                      setType(ty);
                      const next = new URLSearchParams(searchParams);
                      if (ty === "project") next.set("type", "project");
                      else next.delete("type");
                      setSearchParams(next, { replace: true });
                    }}
                    className={`rounded-full border px-4 py-2 text-xs font-bold transition-all duration-300 ${
                      type === ty
                        ? "border-primary bg-primary text-void"
                        : "border-line text-ink2 hover:border-[color-mix(in_srgb,var(--c-primary)_60%,transparent)] hover:text-primary"
                    }`}
                  >
                    {ty === "project"
                      ? t("nav.projects") || "المشاريع"
                      : t(`filter.type.${ty}`)}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <label dir={L("ltr", "ltr")} className="relative">
                  <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink3" />
                  <input
                    data-testid="portfolio-search-input"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={t("portfolio.search")}
                    className="w-full rounded-full border border-line bg-void py-2.5 pe-4 ps-10 text-sm text-ink placeholder:text-ink3 focus:border-primary focus:outline-none sm:w-56"
                  />
                </label>
                <div className="relative">
                  <select
                    data-testid="portfolio-filter-country"
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value);
                      setCity("all");
                    }}
                    className="w-full appearance-none rounded-full border border-line bg-void px-4 py-2.5 pe-9 text-sm text-ink focus:border-primary focus:outline-none sm:w-auto"
                  >
                    <option value="all">
                      {t("filter.country")}: {t("filter.all")}
                    </option>
                    {(countries || []).map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {L(c.name_ar, c.name_en)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink3" />
                </div>
                <div className="relative">
                  <select
                    data-testid="portfolio-filter-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full appearance-none rounded-full border border-line bg-void px-4 py-2.5 pe-9 text-sm text-ink focus:border-primary focus:outline-none sm:w-auto"
                  >
                    <option value="all">
                      {t("filter.city")}: {t("filter.all")}
                    </option>
                    {cityOptions.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {L(c.name_ar, c.name_en)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink3" />
                </div>
              </div>
            </div>
          </Reveal>

          <p
            data-testid="portfolio-results-count"
            className="mt-6 font-mono text-[11px] uppercase tracking-[0.25em] text-ink3"
          >
            {filtered.length} {t("common.results")}
          </p>

          {loading ? (
            <Loader />
          ) : error ? (
            <LoadError />
          ) : filtered.length === 0 ? (
            <div
              data-testid="portfolio-empty-state"
              className="flex min-h-[300px] items-center justify-center rounded-2xl border border-dashed border-line text-ink2"
            >
              {t("filter.empty")}
            </div>
          ) : (
            <motion.div
              layout
              className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              <AnimatePresence mode="popLayout">
                {filtered.map((w) => (
                  <motion.div
                    key={w.slug}
                    layout
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <PortfolioCard
                      item={w}
                      cityLabel={cityMap[w.city_slug]}
                      aspect="aspect-[4/5]"
                      to={
                        w.entry_kind === "project"
                          ? `/projects/${w.slug}`
                          : `/portfolio/${w.slug}`
                      }
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </section>
    </>
  );
}
