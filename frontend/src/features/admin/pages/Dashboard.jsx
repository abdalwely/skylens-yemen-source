import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { adminApi } from "@/shared/lib/api";
import { Badge } from "../AdminUI";

const CARDS = [
  ["portfolio", "الأعمال", "/admin/portfolio"],
  ["countries", "الدول", "/admin/countries"],
  ["cities", "المدن", "/admin/cities"],
  ["services", "الخدمات", "/admin/services"],
  ["projects", "المشاريع", "/admin/projects"],
  ["pages", "محتوى الصفحات", "/admin/pages"],
];

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    adminApi
      .get("/admin/stats")
      .then((r) => setStats(r.data))
      .catch((e) => toast.error("تعذر تحميل الإحصائيات"));
  }, []);

  if (!stats) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
      </div>
    );
  }

  return (
    <div data-testid="admin-dashboard-page">
      <h1 className="text-2xl font-extrabold text-ink">لوحة القيادة</h1>
      <p className="mt-1 text-sm text-ink3">
        نظرة عامة على محتوى الموقع بالكامل.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map(([key, label, to]) => {
          const c = stats.collections[key] || {};
          return (
            <Link
              key={key}
              to={to}
              data-testid={`admin-stat-${key}`}
              className="group rounded-2xl border border-line bg-card p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--c-primary)_60%,transparent)]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink2">{label}</h2>
                <span className="font-display text-3xl font-bold text-primary">
                  {c.total ?? 0}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                <Badge tone="green">منشور {c.published ?? 0}</Badge>
                <Badge tone="amber">تجريبي {c.demo ?? 0}</Badge>
                {c.hidden > 0 && <Badge tone="red">مخفي {c.hidden}</Badge>}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-10 rounded-2xl border border-line bg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-ink">أحدث الأعمال</h2>
          <Link
            to="/admin/portfolio"
            className="text-xs font-bold text-primary hover:underline"
          >
            عرض الكل
          </Link>
        </div>
        <div className="divide-y divide-line">
          {stats.latest_works.map((w) => (
            <div key={w.id} className="flex items-center gap-4 py-3">
              <img
                src={w.cover_image}
                alt=""
                className="h-10 w-16 rounded-lg border border-line object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{w.title_ar}</p>
                <p className="font-mono text-[11px] text-ink3" dir="ltr">
                  {w.slug}
                </p>
              </div>
              {w.is_demo && <Badge tone="amber">تجريبي</Badge>}
              {w.featured && <Badge tone="green">مميز</Badge>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
