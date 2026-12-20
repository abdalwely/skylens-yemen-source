import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  EyeOff,
  Eye,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Search,
} from "lucide-react";
import { adminApi } from "@/shared/lib/api";
import { formatApiError } from "@/features/authentication/context/AuthContext";
import { ConfirmModal, Badge, btnGhost, btnDanger, inputCls } from "../AdminUI";

const COLL_LABELS = {
  countries: "الدول",
  cities: "المدن",
  portfolio: "الأعمال",
  services: "الخدمات",
  projects: "المشاريع",
  pages: "الصفحات",
};

export default function DemoManager() {
  const [items, setItems] = useState(null);
  const [sel, setSel] = useState(new Set());
  const [collection, setCollection] = useState("all");
  const [status, setStatus] = useState("all");
  const [country, setCountry] = useState("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null); // {title, body, action, requireText}

  const load = () => {
    adminApi
      .get("/admin/demo/items")
      .then((r) => setItems(r.data))
      .catch((e) => toast.error(formatApiError(e.response?.data?.detail)));
  };
  useEffect(load, []);

  const countries = useMemo(
    () => [
      ...new Map(
        (items || [])
          .filter((i) => i.collection === "countries")
          .map((i) => [i.slug, i.name_ar || i.slug]),
      ).entries(),
    ],
    [items],
  );

  const filtered = (items || []).filter((it) => {
    if (collection !== "all" && it.collection !== collection) return false;
    if (status === "visible" && it.is_hidden) return false;
    if (status === "hidden" && !it.is_hidden) return false;
    if (country !== "all" && it.country_slug !== country && it.slug !== country)
      return false;
    const needle = q.trim().toLowerCase();
    if (
      needle &&
      !`${it.title} ${it.title_en || ""} ${it.slug}`
        .toLowerCase()
        .includes(needle)
    )
      return false;
    return true;
  });

  const totalDemo = (items || []).length;
  const hiddenDemo = (items || []).filter((i) => i.is_hidden).length;

  const toggleSel = (id) =>
    setSel((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const toggleAll = () =>
    setSel((s) =>
      s.size === filtered.length
        ? new Set()
        : new Set(filtered.map((i) => i.id)),
    );

  const reportText = (report) =>
    Object.entries(report || {})
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${COLL_LABELS[k]}: ${v}`)
      .join(" · ") || "لا تغييرات";

  const runBulk = async (action, ids) => {
    setBusy(true);
    try {
      const byColl = {};
      ids.forEach((id) => {
        const it = items.find((x) => x.id === id);
        if (it) (byColl[it.collection] ||= []).push(id);
      });
      const results = await Promise.all(
        Object.entries(byColl).map(([coll, list]) =>
          adminApi.post(`/admin/${coll}/bulk`, { action, ids: list }),
        ),
      );
      const affected = results.reduce((a, r) => a + (r.data.affected || 0), 0);
      toast.success(`تم تنفيذ العملية على ${affected} عنصر`);
      setSel(new Set());
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    } finally {
      setBusy(false);
    }
  };

  const runEndpoint = async (path, successLabel) => {
    setBusy(true);
    try {
      const { data } = await adminApi.post(path);
      toast.success(successLabel, { description: reportText(data.report) });
      setSel(new Set());
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    } finally {
      setBusy(false);
    }
  };

  const selectedIds = [...sel];

  return (
    <div data-testid="admin-demo-page">
      <div className="mb-2 flex items-center gap-3">
        <h1 className="text-2xl font-extrabold text-ink">
          إدارة المحتوى التجريبي
        </h1>
        <Badge tone="amber">{totalDemo} عنصر تجريبي</Badge>
        {hiddenDemo > 0 && <Badge tone="red">{hiddenDemo} مخفي</Badge>}
      </div>
      <p className="mb-6 text-sm leading-relaxed text-ink3">
        تحكم كامل في المحتوى التجريبي: إخفاء مؤقت (يبقى محفوظاً) أو حذف نهائي.
        المحتوى الحقيقي والإعدادات وحساب المدير لا تتأثر أبداً.
      </p>

      {/* Global actions */}
      <div className="mb-6 flex flex-wrap gap-3 rounded-2xl border border-line bg-card p-4">
        <button
          type="button"
          disabled={busy || !selectedIds.length}
          data-testid="demo-hide-selected"
          onClick={() =>
            setConfirm({
              title: "إخفاء العناصر المحددة",
              body: `سيتم إخفاء ${selectedIds.length} عنصراً عن الموقع العام مع بقائها محفوظة في قاعدة البيانات.`,
              action: () => runBulk("hide", selectedIds),
            })
          }
          className={btnGhost}
        >
          <EyeOff className="h-4 w-4" /> إخفاء المحدد ({selectedIds.length})
        </button>
        <button
          type="button"
          disabled={busy || !selectedIds.length}
          data-testid="demo-show-selected"
          onClick={() => runBulk("show", selectedIds)}
          className={btnGhost}
        >
          <Eye className="h-4 w-4" /> إظهار المحدد
        </button>
        <button
          type="button"
          disabled={busy || !selectedIds.length}
          data-testid="demo-delete-selected"
          onClick={() =>
            setConfirm({
              title: "حذف العناصر المحددة نهائياً",
              body: `سيتم حذف ${selectedIds.length} عنصراً تجريبياً نهائياً من قاعدة البيانات. هذه العملية لا رجوع فيها.`,
              action: () => runBulk("delete", selectedIds),
            })
          }
          className={btnDanger}
        >
          <Trash2 className="h-4 w-4" /> حذف المحدد
        </button>
        <span className="mx-1 hidden w-px bg-line sm:block" />
        <button
          type="button"
          disabled={busy}
          data-testid="demo-hide-all"
          onClick={() =>
            setConfirm({
              title: "إخفاء كل المحتوى التجريبي",
              body: "سيختفي كل المحتوى التجريبي من الموقع العام فوراً، مع بقائه محفوظاً وقابلاً للإظهار مجدداً.",
              action: () =>
                runEndpoint(
                  "/admin/demo/hide-all",
                  "تم إخفاء كل المحتوى التجريبي",
                ),
            })
          }
          className={btnGhost}
        >
          <EyeOff className="h-4 w-4" /> إخفاء الكل
        </button>
        <button
          type="button"
          disabled={busy || hiddenDemo === 0}
          data-testid="demo-show-all"
          onClick={() =>
            runEndpoint(
              "/admin/demo/show-all",
              "تم إظهار المحتوى التجريبي المخفي",
            )
          }
          className={btnGhost}
        >
          <Eye className="h-4 w-4" /> إظهار المخفي
        </button>
        <button
          type="button"
          disabled={busy}
          data-testid="demo-restore"
          onClick={() =>
            setConfirm({
              title: "استعادة البيانات التجريبية الافتراضية",
              body: "سيتم إعادة إدخال العناصر التجريبية الافتراضية الناقصة فقط (الموجود حالياً لن يتأثر).",
              action: () => runEndpoint("/admin/demo/restore", "تمت الاستعادة"),
            })
          }
          className={btnGhost}
        >
          <RotateCcw className="h-4 w-4" /> استعادة الافتراضي
        </button>
        <button
          type="button"
          disabled={busy || totalDemo === 0}
          data-testid="demo-cleanup-all"
          onClick={() =>
            setConfirm({
              title: "حذف جميع البيانات التجريبية نهائياً",
              body: "تحذير: سيتم حذف كل المحتوى التجريبي نهائياً من قاعدة البيانات (دول ومدن وأعمال وخدمات ومشاريع وصفحات). المحتوى الحقيقي والإعدادات وحساب المدير لن تتأثر. اكتب «حذف» للتأكيد.",
              action: () =>
                runEndpoint("/admin/demo/cleanup", "تم تنظيف المحتوى التجريبي"),
              requireText: "حذف",
            })
          }
          className={btnDanger}
        >
          <AlertTriangle className="h-4 w-4" /> حذف جميع البيانات التجريبية
        </button>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink3" />
          <input
            data-testid="demo-search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث في المحتوى التجريبي..."
            className="rounded-full border border-line bg-card py-2 pe-4 ps-10 text-sm text-ink focus:border-primary focus:outline-none"
          />
        </div>
        <select
          data-testid="demo-filter-collection"
          value={collection}
          onChange={(e) => setCollection(e.target.value)}
          className={inputCls + " w-auto"}
        >
          <option value="all">كل الأنواع</option>
          {Object.entries(COLL_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          data-testid="demo-filter-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={inputCls + " w-auto"}
        >
          <option value="all">كل الحالات</option>
          <option value="visible">ظاهر</option>
          <option value="hidden">مخفي</option>
        </select>
        <select
          data-testid="demo-filter-country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className={inputCls + " w-auto"}
        >
          <option value="all">كل الدول</option>
          {countries.map(([slug, name]) => (
            <option key={slug} value={slug}>
              {name}
            </option>
          ))}
        </select>
        <p
          className="font-mono text-[11px] text-ink3"
          data-testid="demo-results-count"
        >
          {filtered.length} عنصر
        </p>
      </div>

      {!items ? (
        <div className="flex min-h-[300px] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-card/60">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="p-4">
                  <input
                    type="checkbox"
                    data-testid="demo-select-all"
                    checked={
                      filtered.length > 0 && sel.size === filtered.length
                    }
                    onChange={toggleAll}
                    className="h-4 w-4 accent-amber-500"
                  />
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  العنصر
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  النوع
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  الموقع
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  الحالة
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((it) => (
                <tr
                  key={`${it.collection}-${it.id}`}
                  data-testid={`demo-row-${it.slug}`}
                  className="border-b border-line/60 last:border-0 hover:bg-surface/60 transition-colors"
                >
                  <td className="p-4">
                    <input
                      type="checkbox"
                      checked={sel.has(it.id)}
                      onChange={() => toggleSel(it.id)}
                      className="h-4 w-4 accent-amber-500"
                    />
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      {it.image ? (
                        <img
                          src={it.image}
                          alt=""
                          className="h-10 w-16 rounded-lg border border-line object-cover"
                        />
                      ) : (
                        <span className="font-mono text-[10px] text-ink3">
                          —
                        </span>
                      )}
                      <div>
                        <p className="font-bold text-ink">{it.title}</p>
                        <p
                          className="font-mono text-[11px] text-ink3"
                          dir="ltr"
                        >
                          {it.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <Badge>{COLL_LABELS[it.collection]}</Badge>
                  </td>
                  <td className="p-4 font-mono text-xs text-ink3" dir="ltr">
                    {it.country_slug || "—"}
                    {it.city_slug ? ` / ${it.city_slug}` : ""}
                  </td>
                  <td className="p-4">
                    {it.is_hidden ? (
                      <Badge tone="red">مخفي</Badge>
                    ) : (
                      <Badge tone="green">ظاهر</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="p-10 text-center text-sm text-ink3">
              لا يوجد محتوى تجريبي مطابق.
            </p>
          )}
        </div>
      )}

      <ConfirmModal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const a = confirm.action;
          setConfirm(null);
          await a();
        }}
        title={confirm?.title}
        body={confirm?.body}
        requireText={confirm?.requireText || ""}
        testid="demo-confirm-modal"
      />
    </div>
  );
}
