import PageSeo from "@/components/PageSeo";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import PageTransition from "@/components/PageTransition";
import PageHeader, { Reveal } from "@/components/Reveal";
import { Loader, LoadError } from "@/components/HUD";

export default function Projects() {
  return (
    <PageTransition testid="projects-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { t, L, lang } = useLang();
  const { data: projects, loading, error } = useFetch("/projects");

  return (
    <>
      <PageSeo title={lang === "ar" ? "المشاريع | سكاي لينس اليمن" : "Projects | Skylens-Yemen"} description={lang === "ar" ? "شاهد المشاريع والأعمال البصرية التي يقدمها أستوديو سكاي لينس اليمن." : "Discover visual production projects by Skylens-Yemen."} lang={lang} />
      <PageHeader
        eyebrow={t("projects.eyebrow")}
        title={t("projects.page_title")}
        desc={t("projects.page_desc")}
        testid="projects-page-title"
      />
      <section className="px-5 pb-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          {loading ? (
            <Loader />
          ) : error ? (
            <LoadError />
          ) : (
            (projects || []).map((pr, i) => (
              <Reveal key={pr.slug} testid={`project-row-${pr.slug}`}>
                <article className="grid items-center gap-10 border-t border-line py-12 lg:grid-cols-12">
                  <Link
                    to={`/projects/${pr.slug}`}
                    aria-label={`${t("common.details")}: ${L(pr.title_ar, pr.title_en)}`}
                    className={`group block overflow-hidden rounded-2xl border border-line lg:col-span-7 ${i % 2 ? "lg:order-2" : ""}`}
                  >
                    <img
                      src={pr.cover_image}
                      alt={L(pr.title_ar, pr.title_en)}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                    />
                  </Link>
                  <div className="lg:col-span-5">
                    <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em]">
                      <span className="text-primary">
                        {L(pr.category_ar, pr.category_en)}
                      </span>
                      <span className="text-ink3">· {pr.year}</span>
                    </p>
                    <h2 className="mt-3 text-2xl font-extrabold text-ink sm:text-3xl">
                      <Link
                        to={`/projects/${pr.slug}`}
                        className="transition-colors hover:text-primary"
                      >
                        {L(pr.title_ar, pr.title_en)}
                      </Link>
                    </h2>
                    {pr.city_name_ar && (
                      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-ink3">
                        {L(pr.city_name_ar, pr.city_name_en)}
                      </p>
                    )}
                    <p className="mt-5 leading-relaxed text-ink2">
                      {L(pr.desc_ar, pr.desc_en)}
                    </p>
                    <Link
                      to={`/projects/${pr.slug}`}
                      className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                    >
                      {t("common.details")} <ArrowUpRight className="h-4 w-4" />
                    </Link>
                    {pr.is_demo && (
                      <span
                        data-testid="demo-badge"
                        className="mt-5 inline-block rounded-full border border-[color-mix(in_srgb,var(--c-primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--c-primary)_16%,transparent)] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-primary"
                      >
                        {t("common.demo")}
                      </span>
                    )}
                  </div>
                </article>
              </Reveal>
            ))
          )}
        </div>
      </section>
    </>
  );
}
