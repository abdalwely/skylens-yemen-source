import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Plus, Trash2, RotateCcw } from "lucide-react";
import { adminApi } from "@/shared/lib/api";
import {
  formatApiError,
  useAuth,
} from "@/features/authentication/context/AuthContext";
import { useSettings } from "@/app/providers/SettingsContext";
import {
  AdminInput,
  AdminTextarea,
  AdminSelect,
  AdminSwitch,
  AdminImageField,
  btnPrimary,
  btnGhost,
  inputCls,
  Badge,
} from "../AdminUI";

const utf8ByteLength = (value) => new TextEncoder().encode(String(value || "")).length;

const TABS = [
  ["site", "الموقع"],
  ["colors", "الألوان"],
  ["animation", "الأنيميشن"],
  ["language", "اللغات"],
  ["contact", "التواصل"],
  ["account", "حساب الأدمن"],
];

const COLOR_FIELDS = [
  ["background", "خلفية الموقع"],
  ["surface", "الأسطح"],
  ["card", "البطاقات"],
  ["primary", "اللون الأساسي"],
  ["secondary", "لون التمييز (سيان)"],
  ["heading", "العناوين"],
  ["text", "النصوص"],
  ["muted", "النصوص الخافتة"],
  ["button", "الأزرار"],
  ["link", "الروابط"],
  ["border", "الحدود"],
  ["footer", "التذييل"],
];

const DEFAULT_COLORS = {
  background: "#08090C",
  surface: "#0E1117",
  card: "#141822",
  primary: "#E5A93C",
  secondary: "#00E5FF",
  heading: "#F4F4F5",
  text: "#A1A1AA",
  muted: "#71717A",
  border: "rgba(255,255,255,0.08)",
  button: "#E5A93C",
  link: "#00E5FF",
  footer: "#050608",
};

const ANIM_SWITCHES = [
  ["enabled", "تفعيل الأنيميشن بالكامل"],
  ["parallax", "تأثيرات Parallax"],
  ["page_transitions", "انتقالات الصفحات"],
  ["hero_motion", "حركة القسم الرئيسي"],
  ["cursor_fx", "تأثيرات مؤشر الماوس"],
  ["respect_reduced_motion", "احترام تقليل الحركة للأجهزة التي تطلب ذلك"],
];

export default function SettingsPage() {
  const [tab, setTab] = useState("site");
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const { reload } = useSettings() || {};
  const { user, logout } = useAuth() || {};
  const navigate = useNavigate();
  const [pw, setPw] = useState({ current_password: "", new_password: "" });

  useEffect(() => {
    adminApi
      .get("/settings")
      .then((r) => setDraft(JSON.parse(JSON.stringify(r.data))))
      .catch((e) => toast.error(formatApiError(e.response?.data?.detail)));
  }, []);

  if (!draft) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
      </div>
    );
  }

  draft.colors ||= {};
  draft.animations ||= {};
  draft.contact ||= {};
  draft.contact.socials ||= [];

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const setColor = (k, v) =>
    setDraft((d) => ({ ...d, colors: { ...d.colors, [k]: v } }));
  const setAnim = (k, v) =>
    setDraft((d) => ({ ...d, animations: { ...d.animations, [k]: v } }));
  const setContact = (k, v) =>
    setDraft((d) => ({ ...d, contact: { ...d.contact, [k]: v } }));
  const setSocial = (i, k, v) =>
    setDraft((d) => {
      const socials = [...d.contact.socials];
      socials[i] = { ...socials[i], [k]: v };
      return { ...d, contact: { ...d.contact, socials } };
    });

  const save = async () => {
    setSaving(true);
    try {
      await adminApi.put("/admin/settings", draft);
      toast.success("تم حفظ الإعدادات — تُطبق فوراً على الموقع");
      reload?.();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    try {
      const newPasswordBytes = utf8ByteLength(pw.new_password);
      if (newPasswordBytes < 12 || newPasswordBytes > 72) {
        toast.error("كلمة المرور يجب أن تكون بين 12 و72 بايتاً بصيغة UTF-8");
        return;
      }
      await adminApi.post("/auth/change-password", pw);
      toast.success("تم تغيير كلمة المرور. سجّل الدخول مجدداً.");
      setPw({ current_password: "", new_password: "" });
      await logout?.();
      navigate("/admin/login", { replace: true });
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  const isHex = (v) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

  return (
    <div data-testid="admin-settings-page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">الإعدادات</h1>
          <p className="mt-1 text-sm text-ink3">
            هوية الموقع، الألوان، الحركة، اللغات، وقنوات التواصل.
          </p>
        </div>
        {tab !== "account" && (
          <button
            type="button"
            onClick={save}
            disabled={saving || imageBusy}
            data-testid="settings-save-button"
            className={btnPrimary}
          >
            {imageBusy
              ? "جارٍ رفع الصورة..."
              : saving
                ? "جارٍ الحفظ..."
                : "حفظ الإعدادات"}
          </button>
        )}
      </div>

      <div className="mb-8 flex flex-wrap gap-2" data-testid="settings-tabs">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            data-testid={`settings-tab-${k}`}
            onClick={() => setTab(k)}
            className={`rounded-full border px-4 py-2 text-sm font-bold transition-all ${
              tab === k
                ? "border-primary bg-primary text-void"
                : "border-line text-ink2 hover:border-primary hover:text-primary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="max-w-3xl">
        {tab === "site" && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminInput
                label="اسم العلامة (عربي)"
                value={draft.brand_ar || ""}
                onChange={(e) => set("brand_ar", e.target.value)}
              />
              <AdminInput
                label="اسم العلامة (إنجليزي)"
                mono
                value={draft.brand_en || ""}
                onChange={(e) => set("brand_en", e.target.value)}
              />
              <AdminInput
                label="الوصف المختصر (عربي)"
                value={draft.tagline_ar || ""}
                onChange={(e) => set("tagline_ar", e.target.value)}
              />
              <AdminInput
                label="الوصف المختصر (إنجليزي)"
                mono
                value={draft.tagline_en || ""}
                onChange={(e) => set("tagline_en", e.target.value)}
              />
            </div>
            <AdminImageField
              label="شعار الموقع (ارفع ملف الشعار إلى التخزين السحابي)"
              value={draft.logo_image}
              onChange={(v) => set("logo_image", v)}
              onBusyChange={setImageBusy}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminInput
                label="نص حقوق الملكية (عربي)"
                value={draft.copyright_ar || ""}
                onChange={(e) => set("copyright_ar", e.target.value)}
              />
              <AdminInput
                label="نص حقوق الملكية (إنجليزي)"
                mono
                value={draft.copyright_en || ""}
                onChange={(e) => set("copyright_en", e.target.value)}
              />
            </div>
            <AdminImageField
              label="صورة القسم الرئيسي (Hero)"
              value={draft.hero_image}
              onChange={(v) => set("hero_image", v)}
              onBusyChange={setImageBusy}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminInput
                label="عنوان الهيرو (عربي — سطران يفصل بينهما |)"
                value={draft.hero_title_ar || ""}
                onChange={(e) => set("hero_title_ar", e.target.value)}
              />
              <AdminInput
                label="عنوان الهيرو (إنجليزي)"
                mono
                value={draft.hero_title_en || ""}
                onChange={(e) => set("hero_title_en", e.target.value)}
              />
            </div>
            <AdminTextarea
              label="النص الفرعي للهيرو (عربي)"
              value={draft.hero_sub_ar || ""}
              onChange={(e) => set("hero_sub_ar", e.target.value)}
            />
            <AdminTextarea
              label="النص الفرعي للهيرو (إنجليزي)"
              mono
              value={draft.hero_sub_en || ""}
              onChange={(e) => set("hero_sub_en", e.target.value)}
            />
          </div>
        )}

        {tab === "colors" && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {COLOR_FIELDS.map(([key, label]) => (
                <div
                  key={key}
                  className="rounded-xl border border-line bg-card p-4"
                >
                  <label className="mb-2 block text-xs font-bold text-ink3">
                    {label}
                  </label>
                  <div className="flex items-center gap-3">
                    <span
                      className="h-10 w-10 shrink-0 rounded-lg border border-line"
                      style={{ background: draft.colors[key] }}
                    />
                    {isHex(draft.colors[key]) && (
                      <input
                        type="color"
                        value={draft.colors[key]}
                        onChange={(e) => setColor(key, e.target.value)}
                        data-testid={`color-picker-${key}`}
                        className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-transparent"
                      />
                    )}
                    <input
                      value={draft.colors[key] || ""}
                      onChange={(e) => setColor(key, e.target.value)}
                      data-testid={`color-input-${key}`}
                      className={inputCls + " font-mono text-xs"}
                      dir="ltr"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-line bg-card p-5">
              <p className="mb-3 text-xs font-bold text-ink3">معاينة مباشرة</p>
              <div
                className="rounded-xl p-6"
                style={{
                  background: draft.colors.background,
                  border: `1px solid ${draft.colors.border}`,
                }}
              >
                <p
                  className="text-lg font-extrabold"
                  style={{ color: draft.colors.heading }}
                >
                  عنوان تجريبي
                </p>
                <p
                  className="mt-1 text-sm"
                  style={{ color: draft.colors.text }}
                >
                  نص تجريبي لمعاينة الألوان قبل الحفظ.
                </p>
                <div className="mt-4 flex gap-3">
                  <span
                    className="rounded-full px-5 py-2 text-sm font-bold"
                    style={{
                      background: draft.colors.button,
                      color: draft.colors.background,
                    }}
                  >
                    زر أساسي
                  </span>
                  <span
                    className="text-sm font-bold underline"
                    style={{ color: draft.colors.link }}
                  >
                    رابط تجريبي
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="colors-reset-button"
              onClick={() =>
                setDraft((d) => ({ ...d, colors: { ...DEFAULT_COLORS } }))
              }
              className={btnGhost}
            >
              <RotateCcw className="h-4 w-4" /> استعادة الألوان الافتراضية
            </button>
          </div>
        )}

        {tab === "animation" && (
          <div className="space-y-4">
            <AdminSelect
              label="مستوى الحركة"
              value={draft.animations.level || "high"}
              onChange={(e) => setAnim("level", e.target.value)}
            >
              <option value="low">منخفض</option>
              <option value="medium">متوسط</option>
              <option value="high">مرتفع</option>
            </AdminSelect>
            {ANIM_SWITCHES.map(([k, label]) => (
              <AdminSwitch
                key={k}
                testid={`anim-switch-${k}`}
                label={label}
                checked={draft.animations[k] !== false}
                onChange={(v) => setAnim(k, v)}
              />
            ))}
            <p className="text-xs leading-relaxed text-ink3">
              تُطبق هذه الإعدادات على الموقع العام فور الحفظ. الأجهزة التي تطلب
              تقليل الحركة تحصل دائماً على نسخة هادئة عند تفعيل خيار الاحترام.
            </p>
          </div>
        )}

        {tab === "language" && (
          <div className="space-y-4">
            <AdminSelect
              label="اللغة الافتراضية للزوار الجدد"
              value={draft.default_lang || "ar"}
              onChange={(e) => set("default_lang", e.target.value)}
            >
              <option value="ar">العربية (RTL)</option>
              <option value="en">English (LTR)</option>
            </AdminSelect>
            <p className="text-xs leading-relaxed text-ink3">
              اختيار الزائر اليدوي يُحفظ في متصفحه ويغلب على هذا الإعداد.
              المحتوى ثنائي اللغة دائماً (حقول عربية وإنجليزية في كل عنصر).
            </p>
          </div>
        )}

        {tab === "contact" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm leading-7 text-ink2">
              <p className="font-bold text-primary">
                إعدادات صفحة «تواصل معنا» والتذييل
              </p>
              <p className="mt-1">
                تُعرض هذه البيانات في صفحة التواصل وأسفل الموقع. زر واتساب يفتح
                محادثة مباشرة على المنصة، ولا يتم حفظ رسائل الزوار أو إنشاء
                طلبات داخل الموقع.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminInput
                label="البريد الإلكتروني"
                mono
                value={draft.contact.email || ""}
                onChange={(e) => setContact("email", e.target.value)}
              />
              <AdminInput
                label="رقم واتساب الظاهر للزوار"
                mono
                value={draft.contact.whatsapp_label || ""}
                onChange={(e) => setContact("whatsapp_label", e.target.value)}
              />
            </div>
            <AdminInput
              label="رابط واتساب أو الرقم الدولي"
              mono
              value={draft.contact.whatsapp || ""}
              onChange={(e) => setContact("whatsapp", e.target.value)}
            />
            <p className="-mt-2 text-xs leading-6 text-ink3">
              يمكن إدخال رابط wa.me أو رابط api.whatsapp.com، أو رقم دولي يتضمن
              مفتاح الدولة دون الحاجة إلى علامة +.
            </p>
            <div>
              <div className="mb-3 flex items-center justify-between">
                <label className="text-xs font-bold text-ink3">
                  حسابات التواصل الاجتماعي
                </label>
                <button
                  type="button"
                  data-testid="social-add-button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      contact: {
                        ...d.contact,
                        socials: [
                          ...d.contact.socials,
                          {
                            platform: "instagram",
                            url: "",
                            label_ar: "",
                            label_en: "",
                          },
                        ],
                      },
                    }))
                  }
                  className={btnGhost + " !px-3 !py-1.5 text-xs"}
                >
                  <Plus className="h-3.5 w-3.5" /> إضافة حساب
                </button>
              </div>
              <div className="space-y-3">
                {draft.contact.socials.map((s, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl border border-line bg-card p-3"
                  >
                    <select
                      value={s.platform}
                      onChange={(e) => setSocial(i, "platform", e.target.value)}
                      className={inputCls + " col-span-3 !px-2"}
                    >
                      <option value="instagram">إنستغرام</option>
                      <option value="youtube">يوتيوب</option>
                      <option value="x">إكس</option>
                      <option value="behance">بيهانس</option>
                    </select>
                    <input
                      value={s.url}
                      onChange={(e) => setSocial(i, "url", e.target.value)}
                      placeholder="https://..."
                      dir="ltr"
                      className={inputCls + " col-span-4 font-mono text-xs"}
                    />
                    <input
                      value={s.label_ar}
                      onChange={(e) => setSocial(i, "label_ar", e.target.value)}
                      placeholder="التسمية (عربي)"
                      className={inputCls + " col-span-4"}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          contact: {
                            ...d.contact,
                            socials: d.contact.socials.filter(
                              (_, j) => j !== i,
                            ),
                          },
                        }))
                      }
                      aria-label="remove"
                      className="col-span-1 flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink3 hover:border-rec hover:text-rec"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "account" && (
          <div className="space-y-4 rounded-2xl border border-line bg-card p-6">
            <p className="text-sm text-ink2">
              الحساب الحالي:{" "}
              <span className="font-mono text-primary" dir="ltr">
                {user?.email}
              </span>
            </p>
            <AdminInput
              label="كلمة المرور الحالية"
              type="password"
              mono
              value={pw.current_password}
              onChange={(e) =>
                setPw((p) => ({ ...p, current_password: e.target.value }))
              }
            />
            <AdminInput
              label="كلمة المرور الجديدة (12–72 بايت UTF-8)"
              type="password"
              mono
              value={pw.new_password}
              onChange={(e) =>
                setPw((p) => ({ ...p, new_password: e.target.value }))
              }
            />
            <button
              type="button"
              data-testid="change-password-button"
              onClick={changePassword}
              disabled={!pw.current_password || utf8ByteLength(pw.new_password) < 12 || utf8ByteLength(pw.new_password) > 72}
              className={btnPrimary}
            >
              تغيير كلمة المرور
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
