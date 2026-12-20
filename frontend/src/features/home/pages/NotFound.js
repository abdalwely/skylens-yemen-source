import PageSeo from "@/components/PageSeo";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import PageTransition from "@/components/PageTransition";

export default function NotFound() {
  const { t } = useLang();
  return (
    <PageTransition testid="notfound-page">
      <PageSeo title="404 | Skylens-Yemen" description="الصفحة المطلوبة غير موجودة." noindex />
      <section className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="relative h-52 w-52" aria-hidden="true">
          <span className="absolute inset-0 rounded-full border border-line" />
          <span className="absolute inset-6 rounded-full border border-line" />
          <span className="absolute inset-12 rounded-full border border-line" />
          <span className="absolute start-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
          <div
            className="radar-sweep absolute inset-0 rounded-full"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(0,229,255,0.4), transparent 70deg)",
            }}
          />
        </div>
        <p className="text-stroke font-display text-7xl font-black tracking-widest">
          {t("notfound.code")}
        </p>
        <h1 className="text-3xl font-black text-ink">{t("notfound.title")}</h1>
        <p className="max-w-md leading-relaxed text-ink2">
          {t("notfound.body")}
        </p>
        <Link
          to="/"
          data-testid="notfound-home-button"
          className="btn-primary mt-2"
        >
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />{" "}
          {t("notfound.button")}
        </Link>
      </section>
    </PageTransition>
  );
}
