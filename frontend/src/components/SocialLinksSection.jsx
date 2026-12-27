import {
  Instagram,
  Youtube,
  Twitter,
  Globe,
  ArrowUpRight,
} from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { Reveal, Stagger, Item } from "@/components/Reveal";

const SOCIAL_ICONS = {
  instagram: Instagram,
  youtube: Youtube,
  x: Twitter,
  behance: Globe,
};

export default function SocialLinksSection({
  socials,
  className = "",
  testIdPrefix = "social",
}) {
  const { t, L } = useLang();
  const items = Array.isArray(socials)
    ? socials.filter((social) => social?.url?.trim())
    : [];

  if (!items.length) return null;

  return (
    <section
      data-testid="social-links-section"
      className={`px-5 py-16 md:px-10 ${className}`.trim()}
    >
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[0.2em] text-primary">
                {t("contact.socials_eyebrow")}
              </p>
              <h2 className="mt-3 text-2xl font-extrabold text-ink md:text-3xl">
                {t("contact.socials")}
              </h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-ink2">
              {t("contact.socials_desc")}
            </p>
          </div>
        </Reveal>

        <Stagger className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((social, index) => {
            const platform = (social.platform || "").toLowerCase();
            const Icon = SOCIAL_ICONS[platform] || Globe;
            const label =
              L(social.label_ar, social.label_en) ||
              platform ||
              `social-${index + 1}`;

            return (
              <Item key={`${platform}-${social.url}-${index}`}>
                <a
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid={`${testIdPrefix}-${platform || index}-link`}
                  aria-label={label}
                  className="group flex h-full items-center gap-4 rounded-2xl border border-line bg-card p-5 transition-all hover:-translate-y-1 hover:border-primary/60"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-ink">{label}</span>
                    <span
                      dir="ltr"
                      className="mt-1 block truncate text-xs text-ink3"
                    >
                      {social.url.replace(/^https?:\/\//, "")}
                    </span>
                  </span>
                  <ArrowUpRight className="ms-auto h-4 w-4 shrink-0 text-ink3 group-hover:text-primary" />
                </a>
              </Item>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}
