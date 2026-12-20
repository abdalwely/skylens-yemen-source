import PageSeo from "@/components/PageSeo";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { Toaster, toast } from "sonner";
import {
  LayoutDashboard, Globe, MapPin, Camera, Layers, FolderKanban,
  FileText, Images, FlaskConical, Settings, LogOut, Menu, X, ExternalLink, DatabaseBackup, Users,
} from "lucide-react";
import { useAuth } from "@/features/authentication/context/AuthContext";
import { Logo } from "@/components/HUD";

const NAV = [
  { to: "/admin", end: true, label: "لوحة القيادة", icon: LayoutDashboard, testid: "admin-nav-dashboard" },
  { to: "/admin/countries", label: "الدول", icon: Globe, testid: "admin-nav-countries" },
  { to: "/admin/cities", label: "المدن", icon: MapPin, testid: "admin-nav-cities" },
  { to: "/admin/portfolio", label: "الأعمال", icon: Camera, testid: "admin-nav-portfolio" },
  { to: "/admin/services", label: "الخدمات", icon: Layers, testid: "admin-nav-services" },
  { to: "/admin/projects", label: "المشاريع", icon: FolderKanban, testid: "admin-nav-projects" },
  { to: "/admin/pages", label: "محتوى الصفحات", icon: FileText, testid: "admin-nav-pages" },
  { to: "/admin/media", label: "الصور", icon: Images, testid: "admin-nav-media" },
  { to: "/admin/backups", label: "النسخ الاحتياطي", icon: DatabaseBackup, testid: "admin-nav-backups" },
  { to: "/admin/demo", label: "المحتوى التجريبي", icon: FlaskConical, testid: "admin-nav-demo" },
  { to: "/admin/settings", label: "الإعدادات", icon: Settings, testid: "admin-nav-settings" },
  { to: "/admin/users", label: "إدارة المستخدمين", icon: Users, testid: "admin-nav-users", adminOnly: true },
];

function SideLinks({ onNavigate, user }) {
  return (
    <nav className="flex flex-col gap-1 p-3">
      {NAV.filter((n) => !n.adminOnly || user?.role === "admin").map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          onClick={onNavigate}
          data-testid={n.testid}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
              isActive ? "bg-[color-mix(in_srgb,var(--c-primary)_12%,transparent)] text-primary" : "text-ink2 hover:bg-card hover:text-ink"
            }`
          }
        >
          <n.icon className="h-4.5 w-4.5 shrink-0" style={{ width: 18, height: 18 }} />
          {n.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const sidebarScrollRef = useRef(null);
  const mobileScrollRef = useRef(null);
  const desktopSidebarRef = useRef(null);
  const mobileMenuRef = useRef(null);

  // Use a native, explicitly non-passive wheel listener. React's delegated
  // wheel listener may be passive, in which case preventDefault is ignored.
  useEffect(() => {
    const attachWheelRouting = (container, areaRef) => {
      if (!container) return undefined;
      const onWheel = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const area = areaRef.current;
        if (!area || !event.deltaY || area.scrollHeight <= area.clientHeight) return;
        const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? area.clientHeight : 1;
        area.scrollTop += event.deltaY * multiplier;
      };
      container.addEventListener("wheel", onWheel, { passive: false });
      return () => container.removeEventListener("wheel", onWheel);
    };

    const cleanups = [
      attachWheelRouting(desktopSidebarRef.current, sidebarScrollRef),
      attachWheelRouting(mobileMenuRef.current, mobileScrollRef),
    ].filter(Boolean);
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [open]);

  const doLogout = async () => {
    await logout();
    toast.success("تم تسجيل الخروج");
    navigate("/admin/login");
  };

  return (
    <>
      <PageSeo title="Skylens-Yemen Admin" description="لوحة إدارة محتوى SkyLens Yemen." noindex />
      <div dir="rtl" className="min-h-screen bg-void" data-testid="admin-layout">
      {/* Sidebar */}
      <aside ref={desktopSidebarRef} className="admin-sidebar fixed inset-y-0 start-0 z-40 hidden h-dvh max-h-dvh min-h-0 w-64 flex-col border-e border-line bg-surface/70 backdrop-blur-xl lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-line px-5">
          <Logo />
        </div>
        <div ref={sidebarScrollRef} className="admin-sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain py-4" tabIndex={0} aria-label="قائمة أقسام لوحة التحكم">
          <SideLinks user={user} />
        </div>
        <div className="shrink-0 border-t border-line p-4">
          <p className="mb-3 truncate font-mono text-[10px] text-ink3" dir="ltr" data-testid="admin-user-email">{user?.email}</p>
          <button type="button" onClick={doLogout} data-testid="admin-logout-button" className="flex w-full items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-ink2 transition-colors hover:border-rec/60 hover:text-rec">
            <LogOut className="h-4 w-4" /> تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Mobile topbar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-void/90 px-4 backdrop-blur-xl lg:hidden">
        <Logo />
        <button type="button" onClick={() => setOpen(true)} data-testid="admin-menu-toggle" aria-label="menu" className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink">
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {open && (
        <div ref={mobileMenuRef} className="fixed inset-0 z-[80] flex h-dvh min-h-0 flex-col overflow-hidden bg-void/95 backdrop-blur-xl lg:hidden" data-testid="admin-mobile-menu">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
            <Logo />
            <button type="button" onClick={() => setOpen(false)} aria-label="close" className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div ref={mobileScrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain" tabIndex={0} aria-label="قائمة أقسام لوحة التحكم">
            <SideLinks user={user} onNavigate={() => setOpen(false)} />
          </div>
          <div className="shrink-0 border-t border-line p-4">
            <button type="button" onClick={doLogout} className="flex w-full items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-rec">
              <LogOut className="h-4 w-4" /> تسجيل الخروج
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      <main className="min-w-0 px-4 py-6 md:px-8 lg:ms-64 lg:py-8">
        <div className="mb-6 flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink3">Skylens-Yemen / Admin</p>
          <Link to="/" target="_blank" data-testid="admin-view-site-link" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink2 transition-colors hover:text-primary">
            عرض الموقع <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
        <Outlet />
      </main>
      <Toaster theme="dark" position="bottom-left" richColors toastOptions={{ style: { direction: "rtl" } }} />
    </div>
    </>
  );
}
