import { useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { EASE } from "@/shared/lib/motion";
import { Logo, RecBadge, TelemetryBar } from "./HUD";

const LINKS = [
  { to: "/", key: "nav.home", testid: "nav-home-link" },
  { to: "/about", key: "nav.about", testid: "nav-about-link" },
  { to: "/portfolio", key: "nav.portfolio", testid: "nav-portfolio-link" },
  { to: "/locations", key: "nav.locations", testid: "nav-locations-link" },
  { to: "/cities", key: "nav.cities", testid: "nav-cities-link" },
  { to: "/services", key: "nav.services", testid: "nav-services-link" },
  { to: "/contact", key: "nav.contact", testid: "nav-contact-link" },
];

export default function Navbar() {
  const { t, lang, toggle } = useLang();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header
        data-testid="site-navbar"
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
          scrolled
            ? "border-b border-line bg-black/85 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:h-20 md:px-10">
          <Link
            to="/"
            data-testid="nav-logo-link"
            aria-label="Skylens-Yemen home"
          >
            <Logo />
          </Link>
          <nav className="hidden items-center gap-4 lg:flex xl:gap-7">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === "/"}
                data-testid={l.testid}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors duration-300 hover:text-primary ${
                    isActive ? "text-primary" : "text-ink2"
                  }`
                }
              >
                {t(l.key)}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex">
              <RecBadge />
            </span>
            <button
              type="button"
              data-testid="language-toggle-btn"
              onClick={toggle}
              aria-label={t("a11y.lang")}
              className="rounded-full border border-line px-3.5 py-1.5 font-mono text-xs tracking-widest text-ink transition-colors duration-300 hover:border-primary hover:text-primary"
            >
              {lang === "ar" ? "EN" : "عربي"}
            </button>
            <button
              type="button"
              data-testid="nav-menu-toggle"
              onClick={() => setOpen(true)}
              aria-label={t("nav.menu")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink transition-colors hover:border-primary hover:text-primary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            data-testid="mobile-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[80] flex flex-col bg-black/95 backdrop-blur-2xl lg:hidden"
          >
            <div className="flex h-16 items-center justify-between px-5">
              <Logo />
              <button
                type="button"
                data-testid="mobile-menu-close"
                onClick={() => setOpen(false)}
                aria-label={t("nav.close")}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex flex-1 flex-col justify-center gap-1 px-8">
              {LINKS.map((l, i) => (
                <motion.div
                  key={l.to}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.06 * i, ease: EASE }}
                >
                  <NavLink
                    to={l.to}
                    end={l.to === "/"}
                    data-testid={`mobile-${l.testid}`}
                    className={({ isActive }) =>
                      `border-b border-line py-4 font-display text-3xl font-bold tracking-wide transition-colors ${
                        isActive ? "text-primary" : "text-ink"
                      }`
                    }
                  >
                    {t(l.key)}
                  </NavLink>
                </motion.div>
              ))}
            </nav>
            <div className="px-8 pb-8">
              <TelemetryBar />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
