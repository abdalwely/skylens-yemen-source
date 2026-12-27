import PageSeo from "@/components/PageSeo";
import { IMAGE_FALLBACK, handleImageFallback } from "@/shared/lib/imageFallback";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight, ArrowDown } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useSettings } from "@/app/providers/SettingsContext";
import { useFetch } from "@/shared/lib/api";
import { EASE } from "@/shared/lib/motion";
import { SERVICE_ICONS } from "@/shared/lib/icons";
import PageTransition from "@/components/PageTransition";
import {
  Reveal,
  Stagger,
  Item,
  SectionHeading,
  Eyebrow,
} from "@/components/Reveal";
import PortfolioCard from "@/components/PortfolioCard";
import SocialLinksSection from "@/components/SocialLinksSection";
import Marquee from "@/components/Marquee";
import { HudFrame, RecBadge, TelemetryBar, Loader } from "@/components/HUD";

const BENTO_CLASSES = [
  "lg:col-span-8 lg:row-span-2",
  "lg:col-span-4",
  "lg:col-span-4",
  "lg:col-span-6",
  "lg:col-span-6",
];

function Hero({ heroImage, stats }) {
  const { t } = useLang();
  const { parallax, motionEnabled } = useSettings();
  const [booted, setBooted] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => setBooted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const lines = (heroImage?.titleLines || []).filter(Boolean);

  return (
    <section
      ref={ref}
      data-testid="hero-section"
      className="relative flex min-h-[100svh] items-end overflow-hidden"
    >
      <motion.div
        className="absolute inset-0"
        style={parallax && motionEnabled ? { y: bgY } : undefined}
      >
        <motion.img
          src={heroImage?.src || IMAGE_FALLBACK}
          onError={handleImageFallback}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          alt=""
          className="h-full w-full object-cover"
          initial={{
            scale: 1.18,
            opacity: 0.55,
            clipPath: "circle(12% at 50% 55%)",
          }}
          animate={
            booted
              ? { scale: 1.03, opacity: 1, clipPath: "circle(125% at 50% 55%)" }
              : {}
          }
          transition={{ duration: 1.9, ease: EASE }}
        />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-void via-black/30 to-void/70" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(8,9,12,0.55)_100%)]" />
      <HudFrame />
      <span
        aria-hidden="true"
        className="scan-line absolute left-0 h-px w-full bg-gradient-to-r from-transparent via-secondary/40 to-transparent"
      />

      <motion.div
        style={motionEnabled ? { opacity: fade } : undefined}
        className="relative z-10 w-full px-5 pb-32 pt-40 md:px-10"
      >
        <div className="mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={booted ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.45, ease: EASE }}
            className="mb-6 flex flex-wrap items-center gap-3"
          >
            <RecBadge />
            <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-white/80">
              {t("hero.badge")}
            </span>
          </motion.div>

          <h1 className="max-w-4xl text-4xl font-black leading-[1.08] text-white sm:text-6xl lg:text-7xl">
            {lines.map((line, i) => (
              <span key={i} className="mask-line">
                <motion.span
                  initial={{ y: "112%" }}
                  animate={booted ? { y: "0%" } : {}}
                  transition={{
                    duration: 0.9,
                    delay: 0.5 + i * 0.15,
                    ease: EASE,
                  }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={booted ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 1.0, ease: EASE }}
            className="mt-6 max-w-xl text-base leading-relaxed text-zinc-300 md:text-lg"
          >
            {heroImage?.sub}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={booted ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 1.15, ease: EASE }}
            className="mt-8 flex flex-wrap gap-4"
          >
            <Link
              to="/portfolio"
              data-testid="hero-explore-cta"
              className="btn-primary"
            >
              {t("hero.cta1")}{" "}
              <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
            </Link>
            <Link
              to="/contact"
              data-testid="hero-book-cta"
              className="btn-ghost"
            >
              {t("hero.cta2")}
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={booted ? { opacity: 1 } : {}}
            transition={{ duration: 0.9, delay: 1.35 }}
            className="mt-12 flex flex-wrap gap-x-12 gap-y-6"
          >
            {[
              { v: stats?.works ?? "—", k: "stats.works" },
              { v: stats?.countries ?? "—", k: "stats.countries" },
              { v: stats?.cities ?? "—", k: "stats.cities" },
            ].map((s) => (
              <div key={s.k} data-testid={`hero-stat-${s.k}`}>
                <p className="font-display text-4xl font-bold text-white md:text-5xl">
                  {s.v}
                </p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-white/60">
                  {t(s.k)}
                </p>
              </div>
            ))}
          </motion.div>
        </div>
      </motion.div>

      <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-5 md:px-10">
        <div className="mx-auto flex max-w-7xl items-end justify-between gap-4">
          <TelemetryBar />
          <span className="hidden shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-white/50 md:flex">
            {t("hero.scroll")}{" "}
            <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
          </span>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <PageTransition testid="home-page">
      <HomeInner />
    </PageTransition>
  );
}

function HomeInner() {
  const { t, L, pick, lang } = useLang();
  const { data: settings, loading: sLoading } = useFetch("/settings");
  const { data: works } = useFetch("/portfolio");
  const { data: stats } = useFetch("/stats");
  const { data: countries } = useFetch("/countries");
  const { data: cities } = useFetch("/cities");
  const { data: services } = useFetch("/services");
  const { data: projects } = useFetch("/projects");
  const { data: intro } = useFetch("/pages/home_intro");

  if (sLoading) return <Loader />;

  const heroTitle =
    L(settings?.hero_title_ar, settings?.hero_title_en) ||
    "نصوّر اليمن|من حيث تبدأ السماء";
  const allWorkItems = [
    ...(works || []).map((item) => ({ ...item, entry_kind: "work" })),
    ...(projects || []).map((item) => ({
      ...item,
      entry_kind: "project",
      type: "project",
    })),
  ];
  const featured = allWorkItems.filter((item) => item.featured).slice(0, 5);
  const fallbackWorks = featured.length ? featured : allWorkItems.slice(0, 5);
  const cityMap = Object.fromEntries(
    (cities || []).map((c) => [c.slug, L(c.name_ar, c.name_en)]),
  );
  const descentItem =
    (works || []).find((w) => w.slug === "dar-alhajar") || (works || [])[0];
  const ctaImage = (works || [])[2]?.cover_image || settings?.hero_image;

  return (
    <>
      <PageSeo title={lang === "ar" ? "سكاي لينس اليمن | التصوير الجوي والإنتاج البصري" : "Skylens-Yemen | Aerial Photography & Visual Production"} description={lang === "ar" ? "أستوديو يمني متخصص في التصوير الجوي والسينما بالدرون وإنتاج القصص البصرية من اليمن." : "A Yemeni aerial photography and drone cinema studio creating visual stories across Yemen."} image={settings?.hero_image} lang={lang} />
      <Hero
        heroImage={{
          src: settings?.hero_image,
          sub: L(settings?.hero_sub_ar, settings?.hero_sub_en),
          titleLines: heroTitle.split("|"),
        }}
        stats={stats}
      />

      {/* Intro */}
      <section data-testid="intro-section" className="px-5 py-24 md:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <Eyebrow>{t("intro.eyebrow")}</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
              {L(intro?.title_ar, intro?.title_en)}
            </h2>
            <p className="mt-6 whitespace-pre-line text-base leading-relaxed text-ink2 md:text-lg">
              {L(intro?.body_ar, intro?.body_en)}
            </p>
            <Link
              to="/about"
              data-testid="intro-about-link"
              className="mt-8 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.25em] text-primary transition-all hover:gap-4"
            >
              {t("intro.more")}{" "}
              <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
            </Link>
          </Reveal>
          <Stagger className="grid grid-cols-2 gap-5">
            {fallbackWorks.slice(0, 2).map((w, i) => (
              <Item key={w.slug} className={i === 0 ? "col-span-2" : ""}>
                <PortfolioCard
                  item={w}
                  cityLabel={cityMap[w.city_slug]}
                  aspect={i === 0 ? "aspect-[16/9]" : "aspect-[4/3]"}
                  priority={i === 0}
                />
              </Item>
            ))}
          </Stagger>
        </div>
      </section>

      <Marquee />

      {/* Featured bento */}
      <section data-testid="featured-section" className="px-5 py-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow={t("featured.eyebrow")}
            title={t("featured.title")}
            desc={t("featured.desc")}
            action={
              <Link
                to="/portfolio"
                data-testid="featured-view-all"
                className="btn-ghost"
              >
                {t("common.view_all")}{" "}
                <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
              </Link>
            }
            testid="featured-heading"
          />
          <div className="mt-12 grid auto-rows-[230px] grid-cols-1 gap-5 md:auto-rows-[300px] lg:grid-cols-12">
            {fallbackWorks.map((w, i) => (
              <Item
                key={w.slug}
                className={BENTO_CLASSES[i] || "lg:col-span-6"}
              >
                <PortfolioCard
                  item={w}
                  cityLabel={cityMap[w.city_slug]}
                  aspect="h-full"
                  className="h-full"
                  priority={i === 0}
                />
              </Item>
            ))}
          </div>
        </div>
      </section>

      {/* Camera descent */}
      <Descent image={descentItem?.cover_image} />

      {/* Locations */}
      <section data-testid="locations-section" className="px-5 py-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow={t("locations.eyebrow")}
            title={t("locations.title")}
            desc={t("locations.desc")}
            action={
              <Link
                to="/locations"
                data-testid="locations-view-all"
                className="btn-ghost"
              >
                {t("common.view_all")}{" "}
                <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
              </Link>
            }
            testid="locations-heading"
          />
          <Stagger
            className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            step={0.1}
          >
            {(countries || []).map((c) => {
              const countryCities = (cities || []).filter(
                (ci) => ci.country_slug === c.slug,
              );
              return (
                <Item key={c.slug}>
                  <Link
                    to={`/locations/country/${c.slug}`}
                    data-testid={`home-country-card-${c.slug}`}
                    className="group relative block h-[320px] overflow-hidden rounded-2xl border border-line bg-card"
                  >
                    <img
                      src={c.cover_image || IMAGE_FALLBACK}
                      onError={handleImageFallback}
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
                      <h3 className="text-2xl font-extrabold text-white">
                        {L(c.name_ar, c.name_en)}
                      </h3>
                      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/70">
                        {c.cities_count ?? 0} {t("locations.cities")} ·{" "}
                        {c.works_count ?? 0} {t("locations.works")}
                      </p>
                      <p className="mt-3 flex flex-wrap gap-2">
                        {countryCities.slice(0, 4).map((ci) => (
                          <span
                            key={ci.slug}
                            className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-white/85 backdrop-blur-sm"
                          >
                            {L(ci.name_ar, ci.name_en)}
                          </span>
                        ))}
                      </p>
                    </div>
                    <HudFrame className="opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  </Link>
                </Item>
              );
            })}
          </Stagger>
        </div>
      </section>

      {/* Services */}
      <section
        data-testid="services-section"
        className="border-y border-line bg-surface/50 px-5 py-24 md:px-10"
      >
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow={t("services.eyebrow")}
            title={t("services.title")}
            desc={t("services.desc")}
            action={
              <Link
                to="/services"
                data-testid="services-view-all"
                className="btn-ghost"
              >
                {t("common.view_all")}{" "}
                <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
              </Link>
            }
            testid="services-heading"
          />
          <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(services || []).map((s) => {
              const Icon = SERVICE_ICONS[s.icon] || SERVICE_ICONS.camera;
              return (
                <Item key={s.slug}>
                  <Link
                    to="/services"
                    data-testid={`home-service-card-${s.slug}`}
                    className="group flex h-full flex-col gap-4 rounded-2xl border border-line bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[color-mix(in_srgb,var(--c-primary)_60%,transparent)]"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--c-primary)_32%,transparent)] bg-[color-mix(in_srgb,var(--c-primary)_10%,transparent)] text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="text-xl font-bold text-ink">
                      {L(s.title_ar, s.title_en)}
                    </h3>
                    <p className="line-clamp-3 text-sm leading-relaxed text-ink2">
                      {L(s.desc_ar, s.desc_en)}
                    </p>
                    <span className="mt-auto inline-flex items-center gap-2 pt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-primary opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      {t("common.details")}{" "}
                      <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                    </span>
                  </Link>
                </Item>
              );
            })}
          </Stagger>
        </div>
      </section>

      {/* Social media links */}
      <SocialLinksSection
        socials={settings?.contact?.socials}
        testIdPrefix="home-social"
      />

      {/* CTA */}
      <section data-testid="home-cta-section" className="px-5 pb-24 md:px-10">
        <Reveal>
          <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-line">
            <img
              src={ctaImage || IMAGE_FALLBACK}
              onError={handleImageFallback}
              alt=""
              loading="lazy"
              className="h-[440px] w-full object-cover"
            />
            <div className="absolute inset-0 bg-black/65" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-8 text-center">
              <h2 className="max-w-2xl text-3xl font-black leading-tight text-white md:text-5xl">
                {t("cta.title")}
              </h2>
              <p className="max-w-xl text-ink2 md:text-lg">{t("cta.body")}</p>
              <Link
                to="/contact"
                data-testid="home-cta-contact"
                className="btn-primary mt-2"
              >
                {t("cta.button")}{" "}
                <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
              </Link>
            </div>
            <HudFrame />
          </div>
        </Reveal>
      </section>
    </>
  );
}

function Descent({ image }) {
  const { t } = useLang();
  const { parallax, motionEnabled } = useSettings();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [1.35, 1]);
  const textOpacity = useTransform(scrollYProgress, [0.3, 0.55], [0, 1]);
  const textY = useTransform(scrollYProgress, [0.3, 0.55], [40, 0]);

  if (!parallax || !motionEnabled) {
    return (
      <section
        data-testid="descent-section"
        className="relative flex h-[80vh] items-center justify-center overflow-hidden"
      >
        <img
          src={image || IMAGE_FALLBACK}
          onError={handleImageFallback}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/60" />
        <div className="relative z-10 max-w-2xl px-6 text-center">
          <h2 className="text-3xl font-black text-white md:text-4xl">
            {t("descent.title")}
          </h2>
        </div>
        <HudFrame />
      </section>
    );
  }

  return (
    <section
      ref={ref}
      data-testid="descent-section"
      className="relative h-[220vh]"
    >
      <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden">
        <motion.img
          src={image || IMAGE_FALLBACK}
          onError={handleImageFallback}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ scale }}
        />
        <div className="absolute inset-0 bg-black/55" />
        <motion.div
          style={{ opacity: textOpacity, y: textY }}
          className="relative z-10 max-w-2xl px-6 text-center"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary">
            {t("descent.eyebrow")}
          </p>
          <h2 className="mt-4 text-3xl font-black leading-tight text-white md:text-5xl">
            {t("descent.title")}
          </h2>
          <p className="mt-4 leading-relaxed text-zinc-300 md:text-lg">
            {t("descent.body")}
          </p>
        </motion.div>
        <HudFrame />
      </div>
    </section>
  );
}
