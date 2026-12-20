import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  DatabaseBackup,
  Download,
  RotateCcw,
  Trash2,
  Plus,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { adminApi } from "@/shared/lib/api";
import { useAuth } from "@/features/authentication/context/AuthContext";
import {
  ConfirmModal,
  btnPrimary,
  btnGhost,
  Badge,
} from "../AdminUI";

function backupErrorMessage(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const messages = detail.map((item) => item?.msg).filter(Boolean);
    if (messages.length) return messages.join(" — ");
  }
  const status = error?.response?.status;
  if (status) return `فشلت العملية (HTTP ${status}). ${error?.message || "راجع سجل الخادم لمعرفة السبب."}`;
  return error?.message || "تعذر الاتصال بالخادم. تحقق من تشغيل Backend ثم أعد المحاولة.";
}

function fmtSize(bytes) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export default function BackupsPage() {
  const { user } = useAuth();
  const canManageBackups = user?.role === "admin";
  const [backups, setBackups] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeJob, setActiveJob] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const createLockRef = useRef(false);
  const [checkingName, setCheckingName] = useState(null);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [restoreUploadedTarget, setRestoreUploadedTarget] = useState(false);
  const uploadInputRef = useRef(null);

  const load = useCallback(() =>
    adminApi
      .get("/admin/backups")
      .then((r) => {
        setBackups(r.data);
        setLoadError("");
      })
      .catch((e) => {
        const message = backupErrorMessage(e);
        setBackups([]);
        setLoadError(message);
        toast.error(message);
      }),
    [],
  );
  useEffect(() => {
    if (!canManageBackups) return;
    load();
    adminApi.get("/admin/backups/jobs/recent").then(({ data }) => setRecentJobs(data?.jobs || [])).catch(() => {});
    adminApi.get("/admin/backups/jobs/active").then(({ data }) => {
      if (data?.job) {
        setActiveJob(data.job);
        if (data.job.kind === "validate") setCheckingName(data.job.file || null);
        setBusy(true);
      }
    }).catch(() => {});
  }, [canManageBackups, load]);

  useEffect(() => {
    if (!activeJob?.job_id) return undefined;
    let alive = true;
    const timer = window.setInterval(async () => {
      try {
        const { data } = await adminApi.get(`/admin/backups/jobs/${activeJob.job_id}`, { timeout: 12000 });
        if (!alive) return;
        setActiveJob(data);
        if (data.status === "completed") {
          const result = data.result || {};
          const counts = Object.entries(result.collections || result.report || {}).map(([k, v]) => `${k}: ${v}`).join(" · ");
          if (data.kind === "backup") {
            if (result.storage === "local") toast.warning("اكتمل إنشاء النسخة محلياً فقط", { description: result.warning || result.file, duration: 10000 });
            else toast.success("اكتمل إنشاء النسخة الاحتياطية في Supabase", { description: `${result.file || ""} — ${result.media_files ?? 0} ملف معاينة`, duration: 9000 });
          } else if (data.kind === "validate") {
            const media = result.format === "zip" ? ` — ملفات المعاينة: ${result.media_files}` : " — نسخة JSON قديمة";
            toast.success("اجتازت النسخة فحص السلامة؛ لم يتم تغيير أي بيانات", {
              description: `${result.file || activeJob?.file || "النسخة المحددة"} — المصدر: ${result.storage === "local" ? "محلي" : "Supabase"}${media}`,
              duration: 11000,
            });
          } else {
            toast.success("اكتملت استعادة النسخة مع الحفاظ على حسابات الإدارة الحالية", { description: `${counts} — نسخة الأمان ${result.safety_backup_storage === "local" ? "محلية" : "سحابية"}`, duration: 12000 });
          }
          setActiveJob(null);
          setBusy(false);
          setCheckingName(null);
          adminApi.get("/admin/backups/jobs/recent").then(({ data: recent }) => setRecentJobs(recent?.jobs || [])).catch(() => {});
          load();
        } else if (data.status === "failed" || data.status === "interrupted" || data.status === "recovery_required") {
          if (data.status === "interrupted" || data.status === "recovery_required") toast.warning(data.status === "recovery_required" ? "تحتاج الاستعادة إلى تدخل يدوي" : "توقفت العملية بسبب انقطاع الخادم", { description: data.error || data.message || "لم تتم إعادة تشغيل العملية تلقائيًا. افحص البيانات قبل أي استعادة جديدة.", duration: 14000 });
          else toast.error(data.error || data.message || "فشلت العملية؛ راجع سجل الخادم.", { duration: 12000 });
          setActiveJob(null);
          setBusy(false);
          setCheckingName(null);
          adminApi.get("/admin/backups/jobs/recent").then(({ data: recent }) => setRecentJobs(recent?.jobs || [])).catch(() => {});
          load();
        }
      } catch (error) {
        if (error?.response?.status === 404 && alive) {
          setActiveJob(null);
          setBusy(false);
          setCheckingName(null);
          toast.warning("تعذر العثور على سجل المهمة", { description: "قد يكون الخادم قد أُعيد تشغيله أثناء العملية. لا تبدأ الاستعادة مجدداً قبل فحص قائمة النسخ وسجل الخادم.", duration: 14000 });
        }
        // Temporary network failures do not cancel the server-side task.
      }
    }, 1200);
    return () => { alive = false; window.clearInterval(timer); };
 }, [activeJob?.job_id, activeJob?.file, load]);

  const acknowledgeInterruptedRestore = async (job) => {
    const confirmed = window.confirm("هل راجعت حالة قاعدة البيانات وملفات المعاينة بعد انقطاع الاستعادة، وتأكدت من عدم وجود عملية استعادة جارية؟ لن يستأنف النظام الاستعادة تلقائيًا.");
    if (!confirmed) return;
    try {
      await adminApi.post(`/admin/backups/jobs/${encodeURIComponent(job.job_id)}/acknowledge-recovery`);
      toast.success("تم تسجيل مراجعة حالة الاستعادة المقاطعة");
      const { data } = await adminApi.get("/admin/backups/jobs/recent");
      setRecentJobs(data?.jobs || []);
    } catch (error) {
      toast.error(backupErrorMessage(error));
    }
  };

  const create = async () => {
    if (createLockRef.current || busy) return;
    createLockRef.current = true;
    setBusy(true);
    try {
      const { data } = await adminApi.post("/admin/backups/jobs/create", null, { timeout: 20000 });
      setActiveJob({ ...data, kind: "backup", kind_label: "إنشاء نسخة احتياطية", progress: 0, stage: "queued" });
    } catch (error) {
      setBusy(false);
      toast.error(backupErrorMessage(error), { duration: 10000 });
    } finally {
      createLockRef.current = false;
    }
  };

  const validateBackup = async (name) => {
    if (busy) return;
    setCheckingName(name);
    setBusy(true);
    try {
      const { data } = await adminApi.post(`/admin/backups/jobs/${encodeURIComponent(name)}/validate`, null, { timeout: 20000 });
      setActiveJob({ ...data, kind: "validate", kind_label: "التحقق من سلامة النسخة", file: name, progress: 0, stage: "queued" });
    } catch (error) {
      setBusy(false);
      setCheckingName(null);
      toast.error(backupErrorMessage(error), { duration: 10000 });
    }
  };

  const restore = async () => {
    const name = restoreTarget;
    setRestoreTarget(null);
    if (!name || busy) return;
    setBusy(true);
    try {
      const { data } = await adminApi.post(`/admin/backups/jobs/${encodeURIComponent(name)}/restore`, null, { timeout: 20000 });
      setActiveJob({ ...data, kind: "restore", kind_label: "استعادة نسخة احتياطية", progress: 0, stage: "queued" });
    } catch (error) {
      setBusy(false);
      toast.error(backupErrorMessage(error), { duration: 10000 });
    }
  };

  const restoreUploaded = async () => {
    if (!uploadedFile || busy) return;
    setRestoreUploadedTarget(false);
    setBusy(true);
    setUploadProgress(0);
    try {
      const form = new FormData();
      form.append("file", uploadedFile);
      const { data } = await adminApi.post("/admin/backups/jobs/restore-upload", form, {
        timeout: 30 * 60 * 1000,
        onUploadProgress: (event) => {
          if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      setUploadProgress(null);
      setActiveJob({ ...data, kind: "restore", kind_label: "استعادة نسخة احتياطية", progress: 0, stage: "queued" });
      setUploadedFile(null);
    } catch (error) {
      setBusy(false);
      setUploadProgress(null);
      toast.error(backupErrorMessage(error), { duration: 12000 });
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
  };

  const remove = async () => {
    const name = deleteTarget;
    setDeleteTarget(null);
    try {
      const { data } = await adminApi.delete(`/admin/backups/${name}`);
      if (data.warning) toast.warning("حُذفت النسخة المحلية فقط", { description: data.warning, duration: 9000 });
      else toast.success("تم حذف النسخة الاحتياطية");
      load();
    } catch (e) {
      toast.error(backupErrorMessage(e));
    }
  };

  if (!canManageBackups) {
    return (
      <div data-testid="admin-backups-page" className="rounded-2xl border border-line bg-card p-8 text-center">
        <DatabaseBackup className="mx-auto mb-3 h-8 w-8 text-ink3" />
        <h1 className="text-lg font-bold text-ink">صلاحية المدير العام مطلوبة</h1>
        <p className="mt-2 text-sm text-ink3">إدارة النسخ الاحتياطية وتنزيلها واستعادتها متاحة للمدير العام فقط.</p>
      </div>
    );
  }

  return (
    <div data-testid="admin-backups-page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">
            النسخ الاحتياطي الكامل للموقع
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink3">
            تنشئ النسخة الجديدة ملف ZIP يضم بيانات المحتوى والإعدادات وملفات المعاينة من
            skylens-media مع Manifest وبصمات SHA-256. تُحفظ ملفات النسخ في مخزن Supabase الخاص{" "}
            <span className="font-mono" dir="ltr">skylens-backups</span>. النسخ JSON القديمة تظل قابلة للاستعادة، لكنها لا تتضمن ملفات المعاينة بالضرورة. لا تستبدل الاستعادة حسابات الإدارة الحالية.
          </p>
        </div>
        <input
          ref={uploadInputRef}
          type="file"
          accept=".zip,.json,application/zip,application/json"
          className="hidden"
          data-testid="backup-upload-input"
          onChange={(event) => {
            const file = event.target.files?.[0] || null;
            if (!file) return;
            const ext = file.name.split(".").pop()?.toLowerCase();
            if (!["zip", "json"].includes(ext)) {
              toast.error("اختر ملف ZIP أو JSON احتياطياً");
              event.target.value = "";
              return;
            }
            if (file.size > 1024 * 1024 * 1024) {
              toast.error("حجم الملف يتجاوز الحد المسموح (1GB)");
              event.target.value = "";
              return;
            }
            setUploadedFile(file);
            setRestoreUploadedTarget(true);
          }}
        />
        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          disabled={busy}
          data-testid="backup-restore-from-device"
          className={btnGhost}
        >
          <Upload className="h-4 w-4" /> استعادة من الجهاز
        </button>
        <button
          type="button"
          onClick={create}
          disabled={busy}
          data-testid="backup-create-button"
          className={btnPrimary}
        >
          <Plus className="h-4 w-4" />{" "}
          {busy ? "جارٍ العمل..." : "إنشاء نسخة احتياطية الآن"}
        </button>
      </div>

      {(activeJob || uploadProgress !== null) && (
        <section className="mb-6 rounded-2xl border border-primary/25 bg-card p-5 shadow-sm" data-testid="backup-job-progress" aria-live="polite">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-ink">{uploadProgress !== null ? "رفع ملف النسخة من جهازك" : activeJob?.kind_label || "عملية النسخ الاحتياطي"}</h2>
              <p className="mt-1 text-sm text-ink2">{uploadProgress !== null ? "يتم إرسال الملف إلى الخادم بأمان، وبعد اكتمال الرفع تبدأ مرحلة الفحص والاستعادة." : activeJob?.message || "يجري تجهيز العملية..."}</p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-bold tabular-nums text-primary">{uploadProgress !== null ? `${uploadProgress}%` : `${activeJob?.progress ?? 0}%`}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress !== null ? uploadProgress : (activeJob?.progress ?? 0)}>
            <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${uploadProgress !== null ? uploadProgress : (activeJob?.progress ?? 0)}%` }} />
          </div>
          {uploadProgress === null && activeJob && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink3">
              <span>المرحلة: {({ queued: "في قائمة الانتظار", starting: "بدء العملية", loading_backup: "تحميل ملف النسخة", database_snapshot: "جمع بيانات قاعدة البيانات", media_inventory: "حصر ملفات المعاينة", downloading_media: "تنزيل وتجهيز الوسائط", archive_ready: "تجهيز ملف ZIP", cloud_upload: "الرفع إلى Supabase", local_fallback: "الحفظ المحلي الاحتياطي", validating_archive: "فحص النسخة", validation_download: "تحميل النسخة للتحقق", validation_archive: "فحص بنية ZIP", validation_checksums: "التحقق من بصمات SHA-256", validation_media: "فحص ملفات المعاينة", validation_database: "فحص بيانات قاعدة البيانات", validation_final: "إنهاء التحقق", safety_backup: "إنشاء نسخة الأمان", safety_verified: "التحقق من نسخة الأمان", restoring_media: "استعادة ملفات المعاينة", restoring_database: "استعادة قاعدة البيانات", rolling_back: "التراجع إلى الحالة السابقة", verifying_restore: "التحقق النهائي", finalizing: "إنهاء العملية" })[activeJob.stage] || activeJob.stage}</span>
              {activeJob.total ? <span>{activeJob.completed || 0} من {activeJob.total}</span> : <span>قد تستغرق هذه الخطوة بعض الوقت؛ لا تغلق الخادم.</span>}
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-ink3">يمكنك التنقل داخل الموقع؛ تستمر العملية في الخادم وتُحدّث هذه اللوحة حالما تصل معلومات التقدم. لا تبدأ عملية أخرى حتى تظهر النتيجة النهائية.</p>
        </section>
      )}

      {recentJobs.length > 0 && (
        <section className="mb-6 rounded-2xl border border-line bg-card p-5" data-testid="backup-job-history">
          <h2 className="mb-3 font-bold text-ink">سجل عمليات النسخ والاستعادة</h2>
          <div className="space-y-2">
            {recentJobs.slice(0, 10).map((job) => (
              <div key={job.job_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface/60 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{job.kind_label || job.kind}</p>
                  <p className="mt-1 text-xs text-ink3">{job.file || job.job_id} · {fmtDate(job.created_at)}</p>
                  {(job.status === "interrupted" || job.status === "recovery_required") && <p className="mt-1 text-xs text-amber-600">{job.status === "recovery_required" ? "تعذر تأكيد اكتمال التراجع؛ أوقف عمليات النسخ والاستعادة حتى تتم مراجعة البيانات." : "انقطعت المهمة؛ لم تتم إعادتها تلقائيًا."}</p>}
                  {job.status === "failed" && <p className="mt-1 text-xs text-rec">{job.error || "فشلت العملية"}</p>}
                  {(job.status === "interrupted" || job.status === "recovery_required") && job.kind === "restore" && !job.recovery_acknowledged && <button type="button" onClick={() => acknowledgeInterruptedRestore(job)} className="mt-2 rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-700">راجعت حالة البيانات — السماح بعمليات جديدة</button>}
                </div>
                <Badge tone={job.status === "completed" ? "green" : job.status === "failed" ? "red" : job.status === "interrupted" || job.status === "recovery_required" ? "amber" : "line"}>
                  {({ completed: "مكتملة", failed: "فاشلة", interrupted: "مقاطعة", recovery_required: "تحتاج تدخلاً يدويًا", running: "قيد التنفيذ", queued: "بانتظار التنفيذ", rolling_back: "جارٍ التراجع" })[job.status] || job.status}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      )}

      {backups?.some((backup) => backup.warning) && (
        <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-ink2">
          {backups.find((backup) => backup.warning)?.warning}
        </div>
      )}

      {!backups ? (
        <div className="flex min-h-[300px] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
        </div>
      ) : loadError ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-card p-8 text-center">
          <p className="max-w-xl text-sm text-ink2">{loadError}</p>
          <button type="button" onClick={load} className={btnGhost}>إعادة المحاولة</button>
        </div>
      ) : backups.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line text-ink3">
          <DatabaseBackup className="h-8 w-8" />
          <p className="text-sm">
            لا توجد نسخ احتياطية بعد — أنشئ أول نسخة الآن.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-card/60">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  الملف
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  النوع
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  التاريخ
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  الحجم
                </th>
                <th className="p-4 text-start font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  مكان الحفظ
                </th>
                <th className="p-4 text-end font-mono text-[10px] uppercase tracking-[0.2em] text-ink3">
                  إجراءات
                </th>
              </tr>
            </thead>
            <tbody>
              {backups.map((b) => (
                <tr
                  key={b.name}
                  data-testid={`backup-row-${b.name}`}
                  className="border-b border-line/60 last:border-0 transition-colors hover:bg-surface/60"
                >
                  <td className="p-4">
                    <span className="font-mono text-xs text-ink" dir="ltr">
                      {b.name}
                    </span>
                    <span className="mt-1 block text-[10px] uppercase text-ink3">{(b.format || b.name.split(".").pop()).toUpperCase()}</span>
                  </td>
                  <td className="p-4">
                    <Badge tone={b.backup_type === "safety" ? "amber" : "line"}>
                      {b.backup_type === "safety" ? "نسخة أمان" : "نسخة عادية"}
                    </Badge>
                  </td>
                  <td className="p-4 text-ink2">{fmtDate(b.created_at)}</td>
                  <td className="p-4">
                    <Badge>{fmtSize(b.size)}</Badge>
                  </td>
                  <td className="p-4 text-xs text-ink2">
                    {b.storage === "local" ? "محلي" : "Supabase"}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={`${adminApi.defaults.baseURL}/admin/backups/${b.name}/download`}
                        data-testid={`backup-download-${b.name}`}
                        title="تنزيل"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink2 transition-colors hover:border-primary hover:text-primary"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                      {canManageBackups && <button
                        type="button"
                        title="فحص سلامة النسخة دون استعادتها"
                        aria-label={`فحص النسخة ${b.name}`}
                        disabled={checkingName === b.name || busy}
                        onClick={() => validateBackup(b.name)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink2 transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                      >
                        <ShieldCheck className="h-4 w-4" />
                      </button>}
                      {canManageBackups && <button
                        type="button"
                        title="استعادة"
                        data-testid={`backup-restore-${b.name}`}
                        onClick={() => setRestoreTarget(b.name)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink2 transition-colors hover:border-primary hover:text-primary"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>}
                      {canManageBackups && <button
                        type="button"
                        title="حذف"
                        data-testid={`backup-delete-${b.name}`}
                        onClick={() => setDeleteTarget(b.name)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink2 transition-colors hover:border-rec hover:text-rec"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canManageBackups && (
        <>
          <ConfirmModal
            open={!!restoreTarget}
            onClose={() => setRestoreTarget(null)}
            onConfirm={restore}
            title="استعادة نسخة احتياطية"
            body="تحذير: ستستبدل الاستعادة بيانات المحتوى والإعدادات بالنسخة المختارة. لن تستبدل حسابات الإدارة الحالية، وسيتم تنظيف محاولات الدخول الفاشلة. ZIP يعيد ملفات المعاينة؛ أما JSON القديم فلا يحتوي عليها بالضرورة. تُنشأ نسخة أمان قبل البدء. اكتب «استعادة» للتأكيد."
            requireText="استعادة"
            testid="backup-restore-confirm"
          />
          <ConfirmModal
            open={restoreUploadedTarget && !!uploadedFile}
            onClose={() => {
              setRestoreUploadedTarget(false);
              setUploadedFile(null);
              if (uploadInputRef.current) uploadInputRef.current.value = "";
            }}
            onConfirm={restoreUploaded}
            title="استعادة نسخة من الجهاز"
            body={`سيتم فحص الملف "${uploadedFile?.name || ""}" أولاً، ثم إنشاء نسخة أمان سحابية من الحالة الحالية قبل استبدال البيانات. تأكد من أنك اخترت النسخة الصحيحة. ملفات ZIP الكاملة تعيد ملفات المعاينة، أما JSON القديمة فلا تتضمنها بالضرورة. اكتب «استعادة» للتأكيد.`}
            requireText="استعادة"
            testid="backup-restore-upload-confirm"
          />
          <ConfirmModal
            open={!!deleteTarget}
            onClose={() => setDeleteTarget(null)}
            onConfirm={remove}
            title="حذف النسخة الاحتياطية"
            body={backups?.find((item) => item.name === deleteTarget)?.backup_type === "safety"
              ? "تنبيه: هذه نسخة أمان أُنشئت قبل عملية استعادة. حذفها يزيل نقطة الرجوع هذه نهائياً من مخزن النسخ الاحتياطية. قاعدة البيانات الحالية لن تتأثر."
              : "سيتم حذف ملف النسخة الاحتياطية من الخادم نهائياً. قاعدة البيانات الحالية لن تتأثر."}
            testid="backup-delete-confirm"
          />
        </>
      )}
    </div>
  );
}
