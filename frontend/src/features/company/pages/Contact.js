import PageSeo from "@/components/PageSeo";
import {
  Mail,
  MessageCircle,
  ArrowUpRight,
  MapPin,
} from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import PageTransition from "@/components/PageTransition";
import PageHeader, { Reveal } from "@/components/Reveal";
import SocialLinksSection from "@/components/SocialLinksSection";
import { Loader } from "@/components/HUD";

function getWhatsAppHref(value) {
  const raw = (value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const number = raw.replace(/[^0-9]/g, "");
  return number ? `https://wa.me/${number}` : "";
}

export default function Contact() {
  return (
    <PageTransition testid="contact-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { t, L, lang } = useLang();
  const { data: settings, loading } = useFetch("/settings");
  const contact = settings?.contact || {};
  const email = (contact.email || "").trim();
  const whatsappHref = getWhatsAppHref(contact.whatsapp);
  const whatsappLabel = (contact.whatsapp_label || "").trim();


  if (loading) return <Loader />;

  return (
    <>
      <PageSeo title={lang === "ar" ? "تواصل معنا | سكاي لينس اليمن" : "Contact Skylens-Yemen"} description={t("contact.desc")} lang={lang} />
      <PageHeader
        eyebrow={t("nav.contact")}
        title={t("contact.title")}
        desc={t("contact.desc")}
        testid="contact-page-title"
      />
      <section className="px-5 pb-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl border border-[color-mix(in_srgb,var(--c-primary)_35%,transparent)] bg-card p-7 md:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -end-16 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
              />
              <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
                <div>
                  <span className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-primary">
                    <MessageCircle className="h-4 w-4" />
                    {t("contact.direct_title")}
                  </span>
                  <h2 className="mt-4 max-w-2xl text-2xl font-extrabold leading-relaxed text-ink md:text-3xl">
                    {t("contact.direct_heading")}
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm leading-8 text-ink2">
                    {t("contact.direct_desc")}
                  </p>
                  {whatsappLabel && (
                    <p
                      dir="ltr"
                      className="mt-4 text-sm font-semibold text-ink2"
                    >
                      {whatsappLabel}
                    </p>
                  )}
                </div>
                {whatsappHref ? (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="contact-whatsapp-link"
                    className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-primary px-7 py-4 text-sm font-extrabold text-void transition-transform hover:-translate-y-1"
                  >
                    <MessageCircle className="h-5 w-5" />
                    {t("contact.whatsapp_cta")}
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                ) : (
                  <p className="rounded-xl border border-line px-5 py-4 text-sm text-ink3">
                    {t("contact.whatsapp_unavailable")}
                  </p>
                )}
              </div>
            </div>
          </Reveal>

          <div className="mt-7 grid gap-5 md:grid-cols-2">
            {email && (
              <Reveal>
                <a
                  href={`mailto:${email}`}
                  data-testid="contact-email-link"
                  className="group flex h-full items-center gap-5 rounded-2xl border border-line bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 md:p-8"
                >
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                    <Mail className="h-6 w-6" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs tracking-[0.2em] text-ink3">
                      {t("contact.email")}
                    </span>
                    <span
                      dir="ltr"
                      className="mt-2 block break-all text-lg font-bold text-ink"
                    >
                      {email}
                    </span>
                  </span>
                  <ArrowUpRight className="ms-auto h-5 w-5 shrink-0 text-primary transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
                </a>
              </Reveal>
            )}
            <Reveal delay={0.08}>
              <div className="flex h-full items-center gap-5 rounded-2xl border border-line bg-card p-6 md:p-8">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <MapPin className="h-6 w-6" />
                </span>
                <span>
                  <span className="block text-xs tracking-[0.2em] text-ink3">
                    {t("contact.location_label")}
                  </span>
                  <span className="mt-2 block text-lg font-bold text-ink">
                    {t("contact.location_value")}
                  </span>
                </span>
              </div>
            </Reveal>
          </div>

          <SocialLinksSection
            socials={contact.socials}
            className="mt-8"
            testIdPrefix="contact-social"
          />

          <Reveal delay={0.18}>
            <p
              dir="ltr"
              className="mt-16 text-center font-mono text-[10px] uppercase tracking-[0.3em] text-ink3"
            >
              Skylens-Yemen · Sana'a · Yemen · UTC+3
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
