import PageSeo from "@/components/PageSeo";
import { IMAGE_FALLBACK, handleImageFallback } from "@/shared/lib/imageFallback";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import PageTransition from "@/components/PageTransition";
import PageHeader, {
  Reveal,
  Stagger,
  Item,
  SectionHeading,
} from "@/components/Reveal";

const VALUES_AR = [
  ["الطيران الآمن أولاً", "فحص كامل للموقع والطقس والتصاريح قبل كل إقلاع."],
  ["لقطة واحدة تستحق البقاء", "لا نسلّم مشاهد حشو — كل لقطة تخدم القصة."],
  ["معايير بث عالمية", "تلوين سينمائي وتسليم ProRes جاهز للشاشات."],
  ["معرفة محلية عميقة", "نطير فوق تضاريس نعرفها كفّاً لكفّ."],
];
const VALUES_EN = [
  [
    "Safety Before Every Frame",
    "Full site, weather and permit checks before each takeoff.",
  ],
  [
    "One Frame Worth Keeping",
    "No filler shots — every frame serves the story.",
  ],
  [
    "Broadcast Standards",
    "Cinematic grading and ProRes masters, screen-ready.",
  ],
  ["Deep Local Knowledge", "We fly over terrain we know inside out."],
];

export default function About() {
  return (
    <PageTransition testid="about-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { t, L, lang } = useLang();
  const { data: page } = useFetch("/pages/about");
  const { data: services } = useFetch("/services");
  const { data: works } = useFetch("/portfolio");
  const { data: stats } = useFetch("/stats");

  const images = [
    (works || []).find((w) => w.slug === "ops-over-mountains")?.cover_image,
    (services || [])[0]?.cover_image,
    (services || [])[1]?.cover_image,
  ].filter(Boolean);
  const introImage = (typeof page?.intro_image === "string" ? page.intro_image : page?.intro_image?.url || page?.intro_image?.src) || images[0] || IMAGE_FALLBACK;
  const galleryImages = (Array.isArray(page?.gallery_images) ? page.gallery_images : [])
    .map((entry) => ({
      src: typeof entry === "string" ? entry : entry?.url || entry?.src || entry?.image_url || "",
      alt: typeof entry === "object" && entry ? entry.alt || "" : "",
    }))
    .filter((entry) => entry.src);

  const values = lang === "ar" ? VALUES_AR : VALUES_EN;

  return (
    <>
      <PageSeo title={lang === "ar" ? "من نحن | سكاي لينس اليمن" : "About Skylens-Yemen"} description={L(page?.body_ar, page?.body_en) || t("about.desc")} image={introImage} lang={lang} />
      <PageHeader
        eyebrow={t("intro.eyebrow")}
        title={t("about.title")}
        desc={t("about.desc")}
        testid="about-page-title"
      />

      <section className="px-5 pb-20 md:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2">
          <Reveal>
            <p className="text-lg leading-loose text-ink2 md:text-xl">
              {L(page?.body_ar, page?.body_en)}
            </p>
            <div className="mt-10 flex flex-wrap gap-x-12 gap-y-6">
              {[
                { v: stats?.works ?? "—", k: "stats.works" },
                { v: stats?.cities ?? "—", k: "stats.cities" },
                { v: stats?.projects ?? "—", k: "nav.projects" },
              ].map((s) => (
                <div key={s.k} data-testid={`about-stat-${s.k}`}>
                  <p className="font-display text-4xl font-bold text-ink">
                    {s.v}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-ink3">
                    {t(s.k)}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
          <Stagger className="grid grid-cols-2 gap-5">
            <Item className="col-span-2">
                <img
                  src={introImage}
                  alt={
                    lang === "ar"
                      ? "صورة تعريفية عن سكاي لينس"
                      : "About Skylens"
                  }
                  loading="lazy"
                  onError={handleImageFallback}
                  className="aspect-[16/11] w-full rounded-2xl border border-line object-cover"
                />
              </Item>
            {galleryImages.map((entry, i) => (
              <Item key={`${entry.src}-${i}`}>
                <img
                  src={entry.src}
                  alt={entry.alt}
                  loading="lazy"
                  onError={handleImageFallback}
                  className="aspect-[4/3] w-full rounded-2xl border border-line object-cover"
                />
              </Item>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="border-y border-line bg-surface/50 px-5 py-20 md:px-10">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow={t("about.values")}
            title={t("about.values")}
            testid="about-values-heading"
          />
          <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <Item key={i}>
                <div className="h-full rounded-2xl border border-line bg-card p-6">
                  <p className="font-mono text-sm tracking-[0.3em] text-primary">
                    0{i + 1}
                  </p>
                  <h3 className="mt-4 text-lg font-bold text-ink">{v[0]}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink2">
                    {v[1]}
                  </p>
                </div>
              </Item>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="px-5 py-20 md:px-10">
        <Reveal className="mx-auto max-w-7xl text-center">
          <h2 className="text-3xl font-black text-ink md:text-4xl">
            {t("cta.title")}
          </h2>
          <Link
            to="/contact"
            data-testid="about-contact-cta"
            className="btn-primary mt-8"
          >
            {t("cta.button")}{" "}
            <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
          </Link>
        </Reveal>
      </section>
    </>
  );
}
