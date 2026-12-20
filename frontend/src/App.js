import React, { useEffect } from "react";
import "@/App.css";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import Lenis from "lenis";
import { LanguageProvider } from "@/app/providers/LanguageContext";
import { SettingsProvider } from "@/app/providers/SettingsContext";
import { AuthProvider } from "@/features/authentication/context/AuthContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Home from "@/features/home/pages/Home";
import Portfolio from "@/features/portfolio/pages/Portfolio";
import PortfolioDetail from "@/features/portfolio/pages/PortfolioDetail";
import Locations from "@/features/locations/pages/Locations";
import CountryDetail from "@/features/locations/pages/CountryDetail";
import Cities from "@/features/locations/pages/Cities";
import CityDetail from "@/features/locations/pages/CityDetail";
import Services from "@/features/services/pages/Services";
import ProjectDetail from "@/features/projects/pages/ProjectDetail";
import About from "@/features/company/pages/About";
import Contact from "@/features/company/pages/Contact";
import NotFound from "@/features/home/pages/NotFound";
import AdminLogin from "@/features/admin/AdminLogin";
import AdminGuard from "@/features/admin/AdminGuard";
import AdminLayout from "@/features/admin/AdminLayout";
import Dashboard from "@/features/admin/pages/Dashboard";
import ResourceManager from "@/features/admin/pages/ResourceManager";
import DemoManager from "@/features/admin/pages/DemoManager";
import SettingsPage from "@/features/admin/pages/SettingsPage";
import MediaPage from "@/features/admin/pages/MediaPage";
import BackupsPage from "@/features/admin/pages/BackupsPage";
import AdminUsersPage from "@/features/admin/pages/AdminUsersPage";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { err: null };
  }
  static getDerivedStateFromError(err) {
    return { err };
  }
  render() {
    if (this.state.err) {
      return (
        <div
          data-testid="app-error-boundary"
          className="flex min-h-screen flex-col items-center justify-center gap-4 bg-void px-6 text-center text-ink"
        >
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">
            System Fault
          </p>
          <p className="text-2xl font-bold">
            حدث خطأ غير متوقع — Unexpected error
          </p>
          <button
            onClick={() => this.setState({ err: null })}
            className="rounded-full border border-line px-6 py-3 text-sm transition-colors hover:border-primary hover:text-primary"
          >
            إعادة التحميل / Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function ScrollManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    const lenis = window.__lenis;
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function useLenis() {
  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) return undefined;
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    window.__lenis = lenis;
    let raf;
    const loop = (t) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      window.__lenis = null;
    };
  }, []);
}

function Shell() {
  useLenis();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");
  return (
    <div className="min-h-screen bg-void">
      <ScrollManager />
      {!isAdmin && <Navbar />}
      <AnimatePresence mode="wait" initial={true}>
        <Routes location={location} key={location.pathname}>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <AdminGuard>
                <AdminLayout />
              </AdminGuard>
            }
          >
            <Route index element={<Dashboard />} />
            <Route
              path="countries"
              element={<ResourceManager resource="countries" />}
            />
            <Route
              path="cities"
              element={<ResourceManager resource="cities" />}
            />
            <Route
              path="portfolio"
              element={<ResourceManager resource="portfolio" />}
            />
            <Route
              path="services"
              element={<ResourceManager resource="services" />}
            />
            <Route
              path="projects"
              element={<ResourceManager resource="projects" />}
            />
            <Route
              path="pages"
              element={<ResourceManager resource="pages" />}
            />
            <Route path="demo" element={<DemoManager />} />
            <Route path="media" element={<MediaPage />} />
            <Route path="backups" element={<BackupsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
          </Route>
          <Route path="/" element={<Home />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/portfolio/:slug" element={<PortfolioDetail />} />
          <Route path="/locations" element={<Locations />} />
          <Route path="/locations/country/:slug" element={<CountryDetail />} />
          <Route path="/cities" element={<Cities />} />
          <Route path="/cities/:slug" element={<CityDetail />} />
          <Route path="/services" element={<Services />} />
          <Route path="/projects" element={<Navigate to="/portfolio?type=project" replace />} />
          <Route path="/projects/:slug" element={<ProjectDetail />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
      {!isAdmin && <Footer />}
      {!isAdmin && <div className="grain-overlay" aria-hidden="true" />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <SettingsProvider>
          <BrowserRouter>
            <AuthProvider>
              <MotionConfig reducedMotion="user">
                <Shell />
              </MotionConfig>
            </AuthProvider>
          </BrowserRouter>
        </SettingsProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
