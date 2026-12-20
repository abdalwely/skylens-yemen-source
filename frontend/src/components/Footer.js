import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Instagram,
  Youtube,
  Twitter,
  Globe,
  Mail,
  MessageCircle,
} from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useSettings } from "@/app/providers/SettingsContext";
import { Logo } from "./HUD";

const SOCIAL_ICONS = {
  instagram: Instagram,
  youtube: Youtube,
  x: Twitter,
  behance: Globe,
};

function getWhatsAppHref(value) {
  const raw = (value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const number = raw.replace(/[^0-9]/g, "");
  return number ? `https://wa.me/${number}` : "";
}

export default function Footer() {
  const { t, L, lang } = useLang();
  const { settings } = useSettings() || {};
  const contact = settings?.contact || {};
  const email = (contact.email || "").trim();
  const whatsappHref = getWhatsAppHref(contact.whatsapp);
  const socials = Array.isArray(contact.socials)
    ? Array.from(new Map(
        contact.socials
          .filter((social) => typeof social?.url === "string" && social.url.trim())
          .map((social) => [`${String(social.platform || "").toLowerCase()}:${social.url.trim()}`, social]),
      ).values())
    : [];
  const year = new Date().getFullYear();
  const quickLinks = [
    { to: "/", key: "nav.home" },
    { to: "/about", key: "nav.about" },
    { to: "/portfolio", key: "nav.portfolio" },
    { to: "/locations", key: "nav.locations" },
    { to: "/cities", key: "nav.cities" },
  ];

  return (
    <footer
      data-testid="site-footer"
      className="relative overflow-hidden border-t border-line bg-[var(--c-footer)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 end-[-5rem] h-72 w-72 rounded-full bg-primary/5 blur-3xl"
      />
      <div className="relative mx-auto max-w-7xl px-5 pb-7 pt-14 md:px-10 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Logo />
            <p className="mt-5 max-w-md text-sm leading-8 text-ink2">
              {t("hero.badge")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="footer-whatsapp-link"
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-void transition-transform hover:-translate-y-0.5"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t("contact.whatsapp_cta")}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}

            </div>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold tracking-[0.22em] text-ink3">
              {t("footer.quick")}
            </h3>
            <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4">
              {quickLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    data-testid={`footer-${link.key}-link`}
                    className="text-sm text-ink2 transition-colors hover:text-primary"
                  >
                    {t(link.key)}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/contact"
                  className="text-sm text-ink2 transition-colors hover:text-primary"
                >
                  {t("nav.contact")}
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-4">
            <h3 className="text-xs font-bold tracking-[0.22em] text-ink3">
              {t("footer.contact")}
            </h3>
            <div className="mt-6 space-y-4" dir={lang === "ar" ? "rtl" : "ltr"}>
              {email && (
                <a
                  href={`mailto:${email}`}
                  data-testid="footer-email-link"
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  className="flex min-h-10 flex-row items-center justify-start gap-3 text-start text-sm text-ink2 transition-colors hover:text-primary"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line">
                    <Mail className="h-4 w-4" />
                  </span>
                  <span dir="ltr" className="min-w-0 text-start">
                    {email}
                  </span>
                </a>
              )}

            </div>
            {socials.length > 0 && (
              <div className="mt-7 flex flex-wrap gap-2">
                {socials.map((social, index) => {
                  const platform = (social.platform || "").toLowerCase();
                  const Icon = SOCIAL_ICONS[platform] || Globe;
                  const label =
                    L(social.label_ar, social.label_en) ||
                    platform ||
                    `social-${index + 1}`;
                  return (
                    <a
                      key={`${platform}-${social.url}-${index}`}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`footer-social-${platform || index}-link`}
                      aria-label={label}
                      title={label}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink2 transition-all hover:border-primary hover:bg-primary/10 hover:text-primary"
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-line pt-6 text-xs text-ink3 sm:flex-row sm:items-center sm:justify-between">
          <p data-testid="footer-copyright">
            {L(settings?.copyright_ar, settings?.copyright_en) ||
              `© ${year} Skylens-Yemen — ${t("footer.rights")}`}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span dir="ltr" className="font-mono tracking-[0.12em]">
              Aerial Cinema · 4K / 8K
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
