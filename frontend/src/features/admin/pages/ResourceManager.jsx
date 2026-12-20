import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Eye, EyeOff, Plus, Search } from "lucide-react";
import { adminApi } from "@/shared/lib/api";
import { formatApiError } from "@/features/authentication/context/AuthContext";
import { RESOURCES } from "../resources";
import MediaManager from "./MediaManager";
import {
  Modal,
  ConfirmModal,
  AdminInput,
  AdminTextarea,
  AdminSelect,
  AdminSwitch,
  AdminImageField,
  AdminImageGalleryField,
  btnPrimary,
  btnGhost,
  Badge,
} from "../AdminUI";

const getPath = (o, p) =>
  p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
const setPath = (o, p, v) => {
  const ks = p.split(".");
  const last = ks.pop();
  const t = ks.reduce((a, k) => (a[k] ??= {}), o);
  t[last] = v;
};



const PAGE_CONTENT_GUIDE = [
  {
    title: "الرئيسية",
    path: "/",
    slug: "home_intro",
    status: "إدارة جزئية",
    source: "محتوى الصفحات",
    fields: ["title_ar", "title_en", "body_ar", "body_en"],
    note: "عنوان المقدمة ونصها فقط. قسم Hero من الإعدادات، والأعمال والمواقع والخدمات من مديري الموارد، والإحصائيات محسوبة تلقائياً.",
  },
  {
    title: "من نحن",
    path: "/about",
    slug: "about",
    status: "إدارة جزئية",
    source: "محتوى الصفحات",
    fields: ["body_ar", "body_en", "intro_image", "gallery_images"],
    note: "النص التعريفي والصورة الرئيسية ومعرض الصور. القيم المؤسسية والعناوين وزر التواصل ثابتة في الكود/الترجمة.",
  },
];

const OTHER_PAGE_SOURCES = [
  ["الرئيسية — القسم الرئيسي Hero", "/", "الإعدادات ← الموقع", "hero_image، hero_title_ar، hero_title_en، hero_sub_ar، hero_sub_en."],
  ["الرئيسية — الأعمال المميزة", "/", "إدارة الأعمال والمشاريع", "من portfolio وprojects: title_ar/title_en، cover_image، featured، sort_order، published، مع fallback لأول خمسة عناصر عند عدم وجود عناصر مميزة."],
  ["الرئيسية — المواقع", "/", "إدارة الدول والمدن", "countries: name_ar/name_en، cover_image، sort_order، published. المدن المرتبطة تُحسب وتُعرض تلقائياً."],
  ["الرئيسية — الخدمات", "/", "إدارة الخدمات", "title_ar/title_en، desc_ar/desc_en، icon، cover_image، features_ar/features_en، sort_order، published."],
  ["معرض الأعمال وتفاصيل العمل", "/portfolio", "إدارة الأعمال والمشاريع", "portfolio: title_ar/title_en، slug، type، country_slug، city_slug، desc_ar/desc_en، cover_image، specs.drone/lens/altitude_m/fps، featured، media، sort_order، published. المشاريع تظهر في المعرض بنوع project."],
  ["الدول وتفاصيل الدولة", "/locations", "/locations/country/:slug", "إدارة الدول: name_ar/name_en، slug، desc_ar/desc_en، cover_image، sort_order، is_primary، published. تفاصيل الدولة تجمع المدن والأعمال والمشاريع المرتبطة تلقائياً."],
  ["المدن وتفاصيل المدينة", "/cities", "/cities/:slug", "إدارة المدن: name_ar/name_en، slug، country_slug، desc_ar/desc_en، cover_image، sort_order، published. تفاصيل المدينة تجمع الأعمال والمشاريع المرتبطة."],
  ["الخدمات", "/services", "إدارة الخدمات", "title_ar/title_en، slug، icon، desc_ar/desc_en، features_ar/features_en، cover_image، sort_order، published، is_demo."],
  ["المشاريع وتفاصيل المشروع", "/projects", "/projects/:slug", "إدارة المشاريع: title_ar/title_en، slug، category_ar/category_en، year، country_slug، city_slug، desc_ar/desc_en، cover_image، media، sort_order، published، is_demo. /projects يحوّل إلى معرض الأعمال مع مرشح المشاريع."],
  ["تواصل معنا", "/contact", "الإعدادات ← التواصل", "contact.email، contact.whatsapp، contact.whatsapp_label، contact.socials[].platform/url/label_ar/label_en. العناوين والوصف وموقع صنعاء ثابتة."],
  ["التذييل Footer", "مشترك أسفل الصفحات", "الإعدادات + ملفات الترجمة", "logo_image، copyright_ar، copyright_en، contact.email، contact.whatsapp، contact.socials. روابط التذييل ووصفه وإحداثيات صنعاء ثابتة."],
  ["الشريط العلوي Navbar", "مشترك أعلى الصفحات", "ملفات الترجمة والكود", "روابط القائمة وتسمياتها ثابتة. صورة الشعار فقط من settings.logo_image؛ اسم الشعار النصي ثابت."],
];

const FIXED_PAGE_CONTENT = [
  "عناوين الأقسام والأزرار والعبارات العامة في الرئيسية ومعرض الأعمال والمواقع والخدمات.",
  "قسم انحدار الكاميرا في الرئيسية: النصوص ثابتة، والصورة تُختار تلقائياً من العمل dar-alhajar أو أول عمل متاح.",
  "صورة خلفية دعوة التواصل في الرئيسية تُختار تلقائياً من غلاف ثالث عمل أو صورة Hero.",
  "قيم صفحة من نحن الأربع: نصوص ثابتة داخل About.js، وإحصائياتها تُحسب من بيانات الأعمال والمدن والمشاريع.",
  "النصوص التحريرية وموقع صنعاء في صفحة التواصل، وإحداثيات التذييل، ثابتة في ملفات الواجهة والترجمة.",
  "عناوين القائمة والتنقل ورسائل الحالات والتسميات العامة: من ملفات الترجمة.",
  "حقلا brand_ar/brand_en وtagline_ar/tagline_en يظهران في الإعدادات، لكن لا توجد مراجع استخدام لهما في الواجهة العامة الحالية.",
  "صفحة NotFound ونصوصها ثابتة في الكود والترجمة.",
];

const PAGE_FIELD_PRESETS = {
  home_intro: new Set(["slug", "title_ar", "title_en", "body_ar", "body_en", "sort_order", "published", "is_demo"]),
  about: new Set(["slug", "body_ar", "body_en", "intro_image", "gallery_images", "sort_order", "published", "is_demo"]),
};

function FieldEditor({
  field,
  value,
  onChange,
  lookups,
  onBusyChange,
}) {
  if (field.type === "textarea")
    return (
      <AdminTextarea
        label={field.label}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  if (field.type === "number")
    return (
      <AdminInput
        label={field.label}
        type="number"
        mono
        value={value ?? ""}
        onChange={(e) =>
          onChange(e.target.value === "" ? "" : Number(e.target.value))
        }
      />
    );
  if (field.type === "image")
    return (
      <AdminImageField
        label={field.label}
        value={value}
        onChange={onChange}
        onBusyChange={onBusyChange}
      />
    );
  if (field.type === "images")
    return (
      <AdminImageGalleryField
        label={field.label}
        value={value}
        onChange={onChange}
        onBusyChange={onBusyChange}
      />
    );
  if (field.type === "lines")
    return (
      <div className="space-y-2">
        <AdminTextarea
          label={field.label}
          rows={5}
          value={Array.isArray(value) ? value.join("\n") : ""}
          onChange={(e) => onChange(e.target.value.split("\n"))}
        />
        {field.help && (
          <p className="text-xs leading-6 text-ink3">{field.help}</p>
        )}
      </div>
    );
  if (field.type === "switch")
    return (
      <AdminSwitch
        label={field.label}
        checked={!!value}
        onChange={onChange}
        testid={`field-${field.key}`}
      />
    );
  if (field.type === "select") {
    const opts = field.lookup
      ? (lookups[field.lookup] || []).map((o) => ({
          value: o.slug,
          label: `${o.name_ar} / ${o.name_en}`,
        }))
      : field.options || [];
    return (
      <AdminSelect
        label={field.label}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">—</option>
        {opts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </AdminSelect>
    );
  }
  return (
    <AdminInput
      label={field.label}
      mono={field.mono}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function PageContentOverview() {
  return (
    <section className="mb-6 space-y-5" data-testid="page-content-overview">
      <div className="rounded-2xl border border-primary/25 bg-primary/5 p-5">
        <h2 className="text-lg font-extrabold text-ink">خريطة إدارة محتوى صفحات الموقع</h2>
        <p className="mt-2 text-sm leading-7 text-ink2">
          هذه الصفحة تعرض سجلات المحتوى التحريري فقط. بعض أقسام الموقع تُدار من الإعدادات أو مديري الموارد، وبعض النصوص ثابتة في الكود. لا يعني ظهور اسم الصفحة هنا أن جميع أقسامها قابلة للتحرير. يجب أن تكون حالة السجل «منشور» حتى يقرأه الموقع العام.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {PAGE_CONTENT_GUIDE.map((page) => (
          <article key={page.slug} className="rounded-2xl border border-line bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-ink">{page.title}</h3>
              <Badge tone="amber">{page.status}</Badge>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink3">
              <span dir="ltr" className="font-mono">{page.path}</span>
              <span>السجل: <code dir="ltr">{page.slug}</code></span>
              <span>المصدر: {page.source}</span>
            </div>
            <p className="mt-3 text-sm leading-6 text-ink2">{page.note}</p>
            <div className="mt-3">
              <p className="mb-2 text-xs font-bold text-ink3">الحقول المستخدمة فعلياً في الصفحة</p>
              <div className="flex flex-wrap gap-2">
                {page.fields.map((field) => (
                  <code key={field} dir="ltr" className="rounded-md border border-line bg-void px-2 py-1 text-[11px] text-primary">{field}</code>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="rounded-2xl border border-line bg-card p-5">
        <h3 className="font-extrabold text-ink">إعدادات عامة تؤثر في الموقع</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-line bg-void/50 p-3">
            <p className="text-sm font-bold text-ink">الموقع والهوية</p>
            <p className="mt-1 text-xs leading-6 text-ink2">logo_image يظهر في الشعار، hero_image وhero_title_ar/en وhero_sub_ar/en في Hero، وcopyright_ar/en في التذييل. brand_ar/en وtagline_ar/en قابلة للحفظ من الإعدادات لكنها غير مستخدمة حالياً في الواجهة العامة.</p>
          </div>
          <div className="rounded-xl border border-line bg-void/50 p-3">
            <p className="text-sm font-bold text-ink">الألوان والحركة واللغة</p>
            <p className="mt-1 text-xs leading-6 text-ink2">colors.* للألوان، animations.level وanimations.enabled/parallax/page_transitions/hero_motion/cursor_fx/respect_reduced_motion للحركة، وdefault_lang للغة الافتراضية.</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-card p-5">
        <h3 className="font-extrabold text-ink">صفحات وأقسام تُدار من أماكن أخرى</h3>
        <div className="mt-3 divide-y divide-line/70">
          {OTHER_PAGE_SOURCES.map(([title, path, source, details]) => (
            <div key={title} className="grid gap-1 py-3 md:grid-cols-[1fr_1fr_2fr] md:gap-4">
              <div>
                <p className="text-sm font-bold text-ink">{title}</p>
                <code dir="ltr" className="text-[10px] text-ink3">{path}</code>
              </div>
              <p className="text-xs font-semibold text-primary">{source}</p>
              <p className="text-xs leading-6 text-ink2">{details}</p>
            </div>
          ))}
        </div>
      </div>

      <details className="rounded-2xl border border-line bg-card p-5">
        <summary className="cursor-pointer text-sm font-bold text-ink">النصوص والأقسام غير القابلة للتحرير حالياً</summary>
        <ul className="mt-3 list-disc space-y-2 ps-5 text-xs leading-6 text-ink2">
          {FIXED_PAGE_CONTENT.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </details>
    </section>
  );
}

export default function ResourceManager({ resource }) {
  const cfg = RESOURCES[resource];
  const [items, setItems] = useState(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState({ total: 0, page: 1, page_size: 50, pages: 0 });
  const [loadError, setLoadError] = useState("");
  const requestId = useRef(0);
  const [draft, setDraft] = useState(null);
  const [delId, setDelId] = useState(null);
  const [lookups, setLookups] = useState({ countries: [], cities: [] });
  const [saving, setSaving] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [hasUncommittedMedia, setHasUncommittedMedia] = useState(false);
  const [hasUncommittedImage, setHasUncommittedImage] = useState(false);

  const needsLookups = cfg.fields.some((f) => f.lookup);
  const visibleFields = resource === "pages" && draft?.slug && PAGE_FIELD_PRESETS[draft.slug]
    ? cfg.fields.filter((field) => PAGE_FIELD_PRESETS[draft.slug].has(field.key))
    : cfg.fields;

  const load = useCallback(() => {
    const request = ++requestId.current;
    setItems(null);
    setLoadError("");
    const params = new URLSearchParams({ page: String(page), page_size: "50", q });
    adminApi
      .get(`/admin/${resource}?${params.toString()}`)
      .then((response) => {
        if (request !== requestId.current) return;
        const result = response.data || {};
        setItems(Array.isArray(result.items) ? result.items : []);
        setPageInfo({
          total: Number(result.total) || 0,
          page: Number(result.page) || 1,
          page_size: Number(result.page_size) || 50,
          pages: Number(result.pages) || 0,
        });
        setLoadError("");
        if (Number(result.page) && Number(result.page) !== page) setPage(Number(result.page));
      })
      .catch((error) => {
        if (request !== requestId.current) return;
        const message = formatApiError(error.response?.data?.detail);
        setItems([]);
        setLoadError(message);
        toast.error(message);
      });
  }, [resource, page, q]);

  useEffect(() => {
    load();
    return () => { requestId.current += 1; };
  }, [load]);

  useEffect(() => {
    if (!needsLookups) return undefined;
    let active = true;
    adminApi.get("/admin/countries").then((response) => {
      if (active) setLookups((current) => ({ ...current, countries: response.data }));
    }).catch(() => {});
    adminApi.get("/admin/cities").then((response) => {
      if (active) setLookups((current) => ({ ...current, cities: response.data }));
    }).catch(() => {});
    return () => { active = false; };
  }, [needsLookups]);

  const titleOf = (it) => {
    const [a, e] = cfg.titleKeys;
    return { ar: it[a] || "", en: it[e] || "" };
  };

  const filtered = items || [];

  const closeDraft = () => {
    if (mediaBusy) {
      toast.error("انتظر حتى يكتمل رفع الملفات قبل إغلاق النافذة.");
      return;
    }
    if (hasUncommittedMedia || hasUncommittedImage) {
      toast.error(
        "توجد ملفات مرفوعة لم تُثبت بعد. احفظ التغييرات أولاً حتى لا تبقى ملفات غير مرتبطة.",
      );
      return;
    }
    setDraft(null);
  };

  const save = async () => {
    if (!draft.slug?.trim()) return toast.error("المعرّف (slug) مطلوب");
    setSaving(true);
    try {
      const payload = { ...draft };
      // A missing/legacy published flag is treated as a draft, never as public content.
      if (resource === "pages") payload.published = draft.published === true;
      if (resource === "portfolio" || resource === "projects") {
        // gallery/videos and project-wide source links are legacy fields.
        // New media is managed only through uploaded Supabase media items.
        delete payload.gallery;
        delete payload.videos;
        delete payload.source_url;
        delete payload.source_platform;
      }
      if (draft.id)
        await adminApi.put(`/admin/${resource}/${draft.id}`, payload);
      else await adminApi.post(`/admin/${resource}`, payload);
      toast.success("تم الحفظ بنجاح");
      const wasCreate = !draft.id;
      setHasUncommittedMedia(false);
      setHasUncommittedImage(false);
      setDraft(null);
      if (wasCreate && page !== 1) setPage(1);
      else load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const toggleHidden = async (it) => {
    try {
      await adminApi.put(`/admin/${resource}/${it.id}`, {
        is_hidden: !it.is_hidden,
      });
      toast.success(it.is_hidden ? "تم الإظهار" : "تم الإخفاء عن الزوار");
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  const doDelete = async () => {
    try {
      await adminApi.delete(`/admin/${resource}/${delId}`);
      toast.success("تم الحذف");
      setDelId(null);
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  return (
    <div data-testid={`admin-${resource}-page`}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">{cfg.title}</h1>
          <p className="mt-1 text-sm text-ink3">{pageInfo.total} عنصر</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink3" />
            <input
              data-testid={`admin-${resource}-search`}
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="بحث..."
              className="rounded-full border border-line bg-card py-2 pe-4 ps-10 text-sm text-ink placeholder:text-ink3 focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            data-testid={`admin-${resource}-create`}
            onClick={() =>
              setDraft({
                // Page content must always start as a draft; publication is an explicit action.
                published: resource === "pages" ? false : true,
                is_demo: false,
                is_hidden: false,
                sort_order: pageInfo.total + 1,
                ...(resource === "portfolio" || resource === "projects"
                  ? { media: [] }
                  : {}),
              })
            }
            className={btnPrimary}
          >
            <Plus className="h-4 w-4" /> {cfg.createLabel}
          </button>
        </div>
      </div>

      {resource === "pages" && <PageContentOverview />}

      {!items ? (
        <div className="flex min-h-[300px] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
        </div>
      ) : loadError ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-card p-8 text-center">
          <p className="max-w-xl text-sm text-ink2">{loadError}</p>
          <button type="button" onClick={load} className={btnGhost}>إعادة المحاولة</button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-card/60">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line text-start">
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  الصورة
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  العنوان
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  المعرّف
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  الحالة
                </th>
                <th className="p-4 text-end font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  إجراءات
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((it) => {
                const t = titleOf(it);
                return (
                  <tr
                    key={it.id}
                    data-testid={`admin-row-${it.slug}`}
                    className="border-b border-line/60 last:border-0 hover:bg-surface/60 transition-colors"
                  >
                    <td className="p-4">
                      {cfg.imageKey && it[cfg.imageKey] ? (
                        <img
                          src={it[cfg.imageKey]}
                          alt=""
                          className="h-12 w-18 rounded-lg border border-line object-cover"
                          style={{ width: 72 }}
                        />
                      ) : (
                        <span className="font-mono text-[10px] text-ink3">
                          —
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <p className="font-bold text-ink">{t.ar || t.en}</p>
                      <p className="font-mono text-[11px] text-ink3" dir="ltr">
                        {t.en}
                      </p>
                    </td>
                    <td className="p-4">
                      <span className="font-mono text-xs text-ink2" dir="ltr">
                        {it.slug}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        {it.published ? (
                          <Badge tone="green">منشور</Badge>
                        ) : (
                          <Badge tone="red">مسودة</Badge>
                        )}
                        {it.is_hidden && <Badge tone="red">مخفي</Badge>}
                        {it.is_demo && <Badge tone="amber">تجريبي</Badge>}
                        {it.featured && <Badge tone="amber">مميز</Badge>}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          title="إخفاء/إظهار"
                          data-testid={`admin-toggle-${it.slug}`}
                          onClick={() => toggleHidden(it)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink2 transition-colors hover:border-primary hover:text-primary"
                        >
                          {it.is_hidden ? (
                            <Eye className="h-4 w-4" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="تعديل"
                          data-testid={`admin-edit-${it.slug}`}
                          onClick={() =>
                            setDraft(JSON.parse(JSON.stringify(it)))
                          }
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink2 transition-colors hover:border-primary hover:text-primary"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="حذف"
                          data-testid={`admin-delete-${it.slug}`}
                          onClick={() => setDelId(it.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink2 transition-colors hover:border-rec hover:text-rec"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="p-10 text-center text-sm text-ink3">
              لا توجد عناصر مطابقة.
            </p>
          )}
        </div>
      )}

      {!loadError && pageInfo.pages > 1 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3">
          <span className="text-xs text-ink3">صفحة {pageInfo.page} من {pageInfo.pages} — {pageInfo.total} عنصر</span>
          <div className="flex items-center gap-2">
            <button type="button" className={btnGhost} disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>السابق</button>
            <button type="button" className={btnGhost} disabled={page >= pageInfo.pages} onClick={() => setPage((value) => Math.min(pageInfo.pages, value + 1))}>التالي</button>
          </div>
        </div>
      )}

      <Modal
        open={!!draft}
        onClose={closeDraft}
        title={
          draft?.id
            ? `تعديل — ${titleOf(draft).ar || draft.slug}`
            : cfg.createLabel
        }
        testid="admin-edit-modal"
      >
        {draft && (
          <>
          {resource === "pages" && (
            <div className="mb-4 rounded-xl border border-line bg-surface/70 p-4 text-sm leading-7 text-ink2">
              <p className="font-bold text-ink">إدارة النشر الآمن</p>
              <p>يُحفظ محتوى الصفحات كمسودة افتراضيًا ولا يظهر للزوار. راجع النصوص والصور أولًا، ثم فعّل «حالة النشر» يدويًا عندما يصبح المحتوى جاهزًا. لن يؤدي تعديل المسودة أو حفظها إلى نشرها تلقائيًا.</p>
            </div>
          )}
          {resource === "pages" && draft.slug && !PAGE_FIELD_PRESETS[draft.slug] && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-6 text-ink2">
              لا يوجد في واجهة الموقع الحالية مسار عام يقرأ المعرّف <code dir="ltr">{draft.slug}</code>. سيُحفظ السجل في قاعدة البيانات، لكنه لن يظهر للزوار ما لم تربطه صفحة أو مكوّن في الواجهة.
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {visibleFields.map((f) => (
              <div
                key={f.key}
                className={
                  ["textarea", "image", "images", "lines"].includes(f.type)
                    ? "sm:col-span-2"
                    : ""
                }
              >
                <FieldEditor
                  field={f}
                  value={getPath(draft, f.key)}
                  lookups={lookups}
                  onBusyChange={setMediaBusy}
                  onChange={(v) => {
                    setDraft((d) => {
                      const nd = { ...d };
                      setPath(nd, f.key, v);
                      return nd;
                    });
                    if (["image", "images"].includes(f.type))
                      setHasUncommittedImage(true);
                  }}
                />
                {f.help && (
                  <p className="mt-1.5 text-xs leading-5 text-ink3">{f.help}</p>
                )}
              </div>
            ))}
            {(resource === "portfolio" || resource === "projects") && (
              <MediaManager
                resource={resource}
                draft={draft}
                onChange={(media) => setDraft((d) => ({ ...d, media }))}
                onBusyChange={setMediaBusy}
                onUncommittedUploadChange={setHasUncommittedMedia}
              />
            )}
          </div>
          </>
        )}
        <div className="sticky bottom-0 mt-6 flex justify-end gap-3 border-t border-line bg-surface/95 pt-4 pb-1 backdrop-blur">
          <button type="button" onClick={closeDraft} className={btnGhost}>
            إلغاء
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || mediaBusy}
            data-testid="admin-save-button"
            className={btnPrimary}
          >
            {mediaBusy
              ? "جارٍ رفع الوسائط..."
              : saving
                ? "جارٍ الحفظ..."
                : "حفظ"}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={!!delId}
        onClose={() => setDelId(null)}
        onConfirm={doDelete}
        title="تأكيد الحذف"
        body="سيتم حذف هذا العنصر نهائياً من قاعدة البيانات. الصور المشتركة مع عناصر أخرى لن تتأثر (الروابط تبقى صالحة). هل تريد المتابعة؟"
        testid="admin-delete-confirm"
      />
    </div>
  );
}
