import PageSeo from "@/components/PageSeo";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import { SERVICE_ICONS } from "@/shared/lib/icons";
import PageTransition from "@/components/PageTransition";
import PageHeader, { Reveal } from "@/components/Reveal";
import { Loader, LoadError } from "@/components/HUD";

export default function Services() {
  return (
    <PageTransition testid="services-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { t, L, lang } = useLang();
  const { data: services, loading, error } = useFetch("/services");

  return (
    <>
      <PageSeo title={lang === "ar" ? "خدمات التصوير الجوي | سكاي لينس اليمن" : "Aerial Production Services | Skylens-Yemen"} description={lang === "ar" ? "خدمات التصوير الجوي والإنتاج السينمائي والمسح البصري من أستوديو سكاي لينس اليمن." : "Aerial photography, drone cinema and visual production services by Skylens-Yemen."} lang={lang} />
      <PageHeader
        eyebrow={t("services.eyebrow")}
        title={t("services.page_title")}
        desc={t("services.page_desc")}
        testid="services-page-title"
      />
      <section className="px-5 pb-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          {loading ? (
            <Loader />
          ) : error ? (
            <LoadError />
          ) : (
            (services || []).map((s, i) => {
              const Icon = SERVICE_ICONS[s.icon] || SERVICE_ICONS.camera;
              return (
                <Reveal key={s.slug} testid={`service-row-${s.slug}`}>
                  <article className="grid items-center gap-10 border-t border-line py-14 first:border-t-0 lg:grid-cols-2">
                    <div className={i % 2 ? "lg:order-2" : ""}>
                      <p className="font-mono text-sm tracking-[0.3em] text-primary">
                        0{i + 1}
                      </p>
                      <div className="mt-4 flex items-center gap-4">
                        <span className="flex h-14 w-14 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--c-primary)_32%,transparent)] bg-[color-mix(in_srgb,var(--c-primary)_10%,transparent)] text-primary">
                          <Icon className="h-6 w-6" />
                        </span>
                        <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">
                          {L(s.title_ar, s.title_en)}
                        </h2>
                      </div>
                      <p className="mt-5 leading-relaxed text-ink2 md:text-lg">
                        {L(s.desc_ar, s.desc_en)}
                      </p>
                      <ul className="mt-6 space-y-2.5">
                        {(featuresOf(s, L) || []).map((f, fi) => (
                          <li
                            key={fi}
                            className="flex items-center gap-3 text-sm text-ink2"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" />{" "}
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div
                      className={`group overflow-hidden rounded-2xl border border-line ${i % 2 ? "lg:order-1" : ""}`}
                    >
                      <img
                        src={s.cover_image}
                        alt={L(s.title_ar, s.title_en)}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                      />
                    </div>
                  </article>
                </Reveal>
              );
            })
          )}
        </div>
      </section>
    </>
  );
}

function featuresOf(s, L) {
  const list = L(s.features_ar || [], s.features_en || []);
  return Array.isArray(list) ? list : [];
}
