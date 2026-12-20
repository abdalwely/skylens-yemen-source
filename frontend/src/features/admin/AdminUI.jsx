import { useEffect, useState, useRef } from "react";
import { X, AlertTriangle, Upload } from "lucide-react";
import { toast } from "sonner";
import { uploadImageAsset } from "./mediaUpload";
import { formatApiError } from "@/features/authentication/context/AuthContext";

export const inputCls =
  "w-full rounded-lg border border-line bg-void px-3.5 py-2.5 text-sm text-ink placeholder:text-ink3 focus:border-primary focus:outline-none transition-colors";

export function AdminLabel({ children }) {
  return <label className="mb-1.5 block text-xs font-bold text-ink3">{children}</label>;
}

export function AdminInput({ label, mono, ...props }) {
  return (
    <div>
      {label && <AdminLabel>{label}</AdminLabel>}
      <input {...props} className={`${inputCls} ${mono ? "font-mono" : ""}`} dir={mono ? "ltr" : undefined} />
    </div>
  );
}

export function AdminTextarea({ label, rows = 4, ...props }) {
  return (
    <div>
      {label && <AdminLabel>{label}</AdminLabel>}
      <textarea rows={rows} {...props} className={`${inputCls} resize-y`} />
    </div>
  );
}

export function AdminSelect({ label, children, ...props }) {
  return (
    <div>
      {label && <AdminLabel>{label}</AdminLabel>}
      <select {...props} className={inputCls}>{children}</select>
    </div>
  );
}

export function AdminSwitch({ label, checked, onChange, testid }) {
  return (
    <button
      type="button"
      data-testid={testid}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-lg border border-line bg-void px-3.5 py-2.5 text-sm"
    >
      <span className="text-ink2">{label}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-primary" : "bg-line"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? "start-[22px]" : "start-0.5"}`} />
      </span>
    </button>
  );
}

export function AdminImageField({ label, value, onChange, onBusyChange = () => {} }) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const isSupabaseFile = (() => {
    if (!value) return false;
    try {
      const url = new URL(value);
      return url.pathname.includes("/storage/v1/object/public/");
    } catch {
      return false;
    }
  })();
  const doUpload = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("اختر ملف صورة صالحاً");
      e.target.value = "";
      return;
    }
    setUploading(true);
    onBusyChange(true);
    try {
      const data = await uploadImageAsset(f);
      onChange(data.url);
      toast.success("تم رفع الملف مرة واحدة إلى مكتبة الوسائط — احفظ التغييرات لتثبيتها");
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail));
    } finally {
      setUploading(false);
      onBusyChange(false);
      e.target.value = "";
    }
  };
  return (
    <div>
      {label && <AdminLabel>{label}</AdminLabel>}
      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          <img src={value} alt="" className="h-16 w-24 shrink-0 rounded-lg border border-line object-cover" />
        ) : (
          <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg border border-dashed border-line font-mono text-[9px] text-ink3">NO IMG</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink">{value ? (isSupabaseFile ? "الصورة محفوظة في التخزين السحابي" : "صورة قديمة — ليست محفوظة في مخزن الوسائط الحالي") : "لم يتم اختيار صورة"}</p>
          <p className="mt-1 text-[11px] leading-5 text-ink3">ارفع الصورة من جهازك ليحفظها النظام في Supabase. لا يمكن إدخال روابط صور خارجية.</p>
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          data-testid={`upload-button-${label}`}
          title="رفع أو استبدال الصورة من جهازك"
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-line px-3 text-xs font-bold text-ink2 transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
        >
          <Upload className="h-4 w-4" /> {uploading ? "جارٍ الرفع..." : value ? "استبدال الصورة" : "رفع صورة"}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={doUpload} data-testid={`upload-input-${label}`} />
      </div>
    </div>
  );
}

export function AdminImageGalleryField({ label, value, onChange, onBusyChange = () => {} }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const images = Array.isArray(value) ? value : [];
  const addFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    setUploading(true);
    onBusyChange(true);
    try {
      const added = [];
      const failed = [];
      for (const file of files) {
        if (!file.type.startsWith("image/")) { failed.push(file.name); continue; }
        try {
          const uploaded = await uploadImageAsset(file);
          added.push({ url: uploaded.url, storage_path: uploaded.storage_path, storage_bucket: uploaded.storage_bucket, alt: file.name });
        } catch (_) { failed.push(file.name); }
      }
      if (added.length) {
        onChange([...images, ...added]);
        toast.success(`تم رفع ${added.length} صورة تعريفية`);
      }
      if (failed.length) toast.error(`تعذر رفع ${failed.length} ملف؛ لم تُحفظ الملفات الفاشلة.`);
    } finally {
      setUploading(false);
      onBusyChange(false);
    }
  };
  return <div className="space-y-3">
    {label && <AdminLabel>{label}</AdminLabel>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {images.filter(Boolean).map((image, index) => <div key={`${typeof image === "string" ? image : image.url}-${index}`} className="relative overflow-hidden rounded-lg border border-line">
        <img src={typeof image === "string" ? image : image.url} alt={typeof image === "string" ? "" : image.alt || ""} className="aspect-[4/3] w-full object-cover" />
        <button type="button" onClick={() => onChange(images.filter((_, i) => i !== index))} className="absolute end-2 top-2 rounded-full bg-black/75 p-2 text-white" aria-label="حذف الصورة"><X className="h-4 w-4" /></button>
      </div>)}
    </div>
    <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-xs font-bold text-ink2 hover:border-primary disabled:opacity-50"><Upload className="h-4 w-4" />{uploading ? "جارٍ رفع الصور..." : "إضافة صور تعريفية"}</button>
    <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={addFiles} />
    <p className="text-[11px] leading-5 text-ink3">تُرفع كل صورة مرة واحدة إلى مخزن الوسائط العام، وتُعرض من الرابط نفسه دون نسخة مخزنة إضافية.</p>
  </div>;
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-void transition-all hover:bg-[#f0b84f] disabled:opacity-50";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-line px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:border-primary hover:text-primary";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-rec/15 border border-rec/40 px-5 py-2.5 text-sm font-bold text-rec transition-colors hover:bg-rec/25";

function useAdminBackgroundScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    const body = document.body;
    const root = document.documentElement;
    const previous = {
      bodyOverflow: body.style.overflow,
      bodyOverscroll: body.style.overscrollBehavior,
      rootOverflow: root.style.overflow,
      rootOverscroll: root.style.overscrollBehavior,
    };
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    return () => {
      body.style.overflow = previous.bodyOverflow;
      body.style.overscrollBehavior = previous.bodyOverscroll;
      root.style.overflow = previous.rootOverflow;
      root.style.overscrollBehavior = previous.rootOverscroll;
    };
  }, [active]);
}

export function Modal({ open, onClose, title, children, testid }) {
  const modalScrollRef = useRef(null);
  const modalOverlayRef = useRef(null);
  useAdminBackgroundScrollLock(open);

  useEffect(() => {
    if (!open || !modalOverlayRef.current) return undefined;
    const overlay = modalOverlayRef.current;
    const onWheel = (event) => {
      // Explicitly non-passive so the background page cannot scroll through
      // the modal, without triggering React's passive-listener warning.
      event.preventDefault();
      event.stopPropagation();
      const area = modalScrollRef.current;
      if (!area || !event.deltaY || area.scrollHeight <= area.clientHeight) return;
      const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? area.clientHeight : 1;
      area.scrollTop += event.deltaY * multiplier;
    };
    overlay.addEventListener("wheel", onWheel, { passive: false });
    return () => overlay.removeEventListener("wheel", onWheel);
  }, [open]);

  if (!open) return null;
  return (
    <div ref={modalOverlayRef} className="admin-modal-overlay fixed inset-0 z-[90] flex items-center justify-center overflow-hidden overscroll-none p-2 sm:p-4" data-testid={testid}>
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div className="admin-modal-panel relative z-10 flex h-[92dvh] min-h-0 w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line bg-surface p-3 shadow-2xl sm:p-6">
        <div className="mb-3 flex shrink-0 items-center justify-between gap-4 sm:mb-5">
          <h3 className="text-lg font-bold text-ink">{title}</h3>
          <button type="button" onClick={onClose} aria-label="close" className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink2 transition-colors hover:border-primary hover:text-primary">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div ref={modalScrollRef} className="admin-modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain pe-1" data-testid="admin-modal-scroll-area" tabIndex={0}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function ConfirmModal({ open, onClose, onConfirm, title, body, danger = true, requireText = "", testid }) {
  const [typed, setTyped] = useState("");
  useAdminBackgroundScrollLock(open);
  const ready = !requireText || typed === requireText;
  if (!open) return null;
  return (
    <div className="admin-modal-overlay fixed inset-0 z-[95] flex items-center justify-center overflow-hidden overscroll-none p-4" data-testid={testid}>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          {danger && (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rec/15 text-rec">
              <AlertTriangle className="h-5 w-5" />
            </span>
          )}
          <h3 className="text-lg font-bold text-ink">{title}</h3>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-ink2">{body}</p>
        {requireText && (
          <input
            data-testid="confirm-typed-input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requireText}
            className={`${inputCls} mt-4 text-center font-bold`}
          />
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>إلغاء</button>
          <button
            type="button"
            data-testid="confirm-action-button"
            disabled={!ready}
            onClick={async () => { setTyped(""); await onConfirm(); }}
            className={danger ? btnDanger : btnPrimary}
          >
            تأكيد
          </button>
        </div>
      </div>
    </div>
  );
}

export function Badge({ children, tone = "line" }) {
  const tones = {
    line: "border-line text-ink3",
    amber: "border-[color-mix(in_srgb,var(--c-primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--c-primary)_12%,transparent)] text-primary",
    green: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
    red: "border-rec/40 bg-rec/10 text-rec",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${tones[tone]}`}>
      {children}
    </span>
  );
}
