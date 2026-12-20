import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Trash2,
  Video,
  Upload,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/shared/lib/api";
import { uploadMediaAsset } from "../mediaUpload";
import { formatApiError } from "@/features/authentication/context/AuthContext";
import { AdminLabel, inputCls } from "../AdminUI";

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export default function MediaManager({
  resource,
  draft,
  onChange,
  onBusyChange = () => {},
  onUncommittedUploadChange = () => {},
}) {
  const fileRef = useRef(null);
  const [queue, setQueue] = useState([]);
  const [dragged, setDragged] = useState(null);
  const media = Array.isArray(draft.media)
    ? [...draft.media].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    : [];
  const update = (next) =>
    onChange(next.map((m, i) => ({ ...m, sort_order: i })));

  const selectFiles = (files) => {
    const next = Array.from(files || []).map((file) => ({
      id: makeId(),
      file,
      name: file.name,
      kind: file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("image/")
          ? "image"
          : "",
      preview: URL.createObjectURL(file),
      status: "pending",
      error: "",
    }));
    setQueue((old) => [...old, ...next]);
  };

  const uploadQueue = async (onlyIds = null) => {
    const work = queue.filter(
      (q) =>
        (!onlyIds || onlyIds.includes(q.id)) &&
        ["pending", "failed"].includes(q.status),
    );

    if (!work.length) {
      toast.error("لم يتم العثور على ملفات معلقة أو فاشلة للرفع.");
      return;
    }

    const completed = [];
    onBusyChange(true);

    try {
      for (const entry of work) {
        if (!entry.kind || !entry.file) {
          setQueue((old) =>
            old.map((q) =>
              q.id === entry.id
                ? {
                    ...q,
                    status: "failed",
                    error: "الملف غير صالح أو نوعه غير مدعوم",
                  }
                : q,
            ),
          );
          continue;
        }

        setQueue((old) =>
          old.map((q) =>
            q.id === entry.id ? { ...q, status: "uploading", error: "" } : q,
          ),
        );

        try {
          const uploaded = await uploadMediaAsset(entry.file, entry.kind);
          completed.push({ ...uploaded, id: makeId(), alt: entry.name });

          setQueue((old) =>
            old.map((q) =>
              q.id === entry.id ? { ...q, status: "success", error: "" } : q,
            ),
          );
        } catch (e) {
          setQueue((old) =>
            old.map((q) =>
              q.id === entry.id
                ? {
                    ...q,
                    status: "failed",
                    error:
                      e.response?.data?.detail ||
                      e.message ||
                      "حدث خطأ غير معروف",
                  }
                : q,
            ),
          );
        }
      }

      if (completed.length) {
        update([...completed, ...media]);
        onUncommittedUploadChange(true);
        toast.success(
          `اكتمل رفع ${completed.length} ملف. اضغط حفظ لتثبيت التغييرات.`,
        );
      }
    } finally {
      onBusyChange(false);
    }
  };

  const removeQueued = (id) =>
    setQueue((old) => {
      const item = old.find((q) => q.id === id);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return old.filter((q) => q.id !== id);
    });

  const replaceItem = async (item, file) => {
    if (!file) return;
    const kind = file.type.startsWith("video/")
      ? "video"
      : file.type.startsWith("image/")
        ? "image"
        : "";
    if (!kind) return toast.error("نوع الملف غير مدعوم");

    onBusyChange(true);
    try {
      const data = await uploadMediaAsset(file, kind);
      const replacement = {
        ...item,
        ...data,
        id: item.id,
        legacy: false,
        needs_upload: false,
        alt: item.alt || file.name,
        preview_only: false,
      };
      // A replacement is a new single public media object; discard obsolete legacy metadata only.
      delete replacement.original_storage_path;
      delete replacement.original_storage_bucket;

      if (draft.id && item._persisted && !item.legacy) {
        const result = await adminApi.post(
          `/admin/${resource}/${draft.id}/media/${encodeURIComponent(item.id)}/replace`,
          { media: replacement },
        );
        patch(item.id, { ...result.data.media, _persisted: true });
        if (result.data.warning) toast.warning(result.data.warning);
        else toast.success("تم استبدال الوسيط");
      } else {
        if (!item.legacy && item.storage_path && item.storage_bucket) {
          await adminApi.delete("/admin/storage/object", {
            data: { bucket: item.storage_bucket, path: item.storage_path },
          });
        }
        patch(item.id, replacement);
        onUncommittedUploadChange(true);
        toast.success("تم استبدال الملف؛ احفظ التغييرات لتثبيتها.");
      }
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    } finally {
      onBusyChange(false);
    }
  };

  const remove = async (item) => {
    if (
      !window.confirm(
        item.legacy
          ? "سيتم إزالة سجل الوسيط القديم من هذا العمل. هل تريد المتابعة؟"
          : "سيتم حذف الوسيط وملفه المرفوع من التخزين نهائياً. هل تريد المتابعة؟",
      )
    )
      return;

    try {
      if (draft.id && item._persisted && !item.legacy) {
        await adminApi.delete(
          `/admin/${resource}/${draft.id}/media/${encodeURIComponent(item.id)}`,
        );
      } else {
        if (!item.legacy && item.storage_path && item.storage_bucket) {
          await adminApi.delete("/admin/storage/object", {
            data: { bucket: item.storage_bucket, path: item.storage_path },
          });
        }
      }
      update(media.filter((m) => m.id !== item.id));
      if (item.legacy) onUncommittedUploadChange(true);
      toast.success(
        item.legacy
          ? "تمت إزالة الوسيط القديم من المسودة؛ احفظ التغييرات لتثبيت الحذف."
          : "تم حذف الوسيط والملف المرتبط به",
      );
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  const saveMediaChanges = async () => {
    if (!draft.id)
      return toast.error(
        "احفظ العمل أو المشروع أولاً، ثم يمكنك حفظ ترتيب الوسائط بشكل مستقل.",
      );
    try {
      await adminApi.put(`/admin/${resource}/${draft.id}`, { media });
      update(media.map((m) => ({ ...m, _persisted: true })));
      onUncommittedUploadChange(false);
      toast.success("تم حفظ ترتيب الوسائط وحالات الإظهار");
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  const move = (from, to) => {
    const next = [...media];
    if (to < 0 || to >= next.length) return;
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    update(next);
  };
  const patch = (id, values) =>
    update(media.map((m) => (m.id === id ? { ...m, ...values } : m)));
  const dragMove = (target) => {
    if (dragged !== null && dragged !== target) {
      move(dragged, target);
      setDragged(target);
    }
  };

  return (
    <section className="sm:col-span-2 rounded-xl border border-line bg-void/60 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-ink">معرض الوسائط الموحد</h3>
          <p className="mt-1 text-xs text-ink3">
            ارفع صور وفيديوهات العمل من جهازك إلى Supabase. رابط المنشور الأصلي
            اختياري. اسحب العناصر لترتيبها.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={saveMediaChanges}
            className="inline-flex items-center gap-2 rounded-lg border border-primary px-3 py-2 text-xs font-bold text-primary"
          >
            حفظ ترتيب الوسائط
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-bold text-ink hover:border-primary"
          >
            <ImagePlus className="h-4 w-4" /> اختيار ملفات
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => {
            selectFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {queue.length > 0 && (
        <div className="rounded-lg border border-line p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <AdminLabel>معاينة الملفات قبل الرفع ({queue.length})</AdminLabel>
            <button
              type="button"
              onClick={() => uploadQueue()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-void"
            >
              <Upload className="h-4 w-4" /> رفع الملفات المعلقة والفاشلة
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {queue.map((q) => (
              <div
                key={q.id}
                className="flex min-w-0 items-center gap-3 rounded-lg border border-line p-2"
              >
                {q.kind === "video" ? (
                  <video
                    src={q.preview}
                    className="h-14 w-20 rounded object-cover"
                    muted
                  />
                ) : (
                  <img
                    src={q.preview}
                    alt=""
                    className="h-14 w-20 rounded object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink">
                    {q.name}
                  </p>
                  <p
                    className={`mt-1 text-[11px] ${q.status === "failed" ? "text-red-400" : q.status === "success" ? "text-green-400" : "text-ink3"}`}
                  >
                    {q.status === "pending"
                      ? "بانتظار الرفع"
                      : q.status === "uploading"
                        ? "جارٍ الرفع…"
                        : q.status === "success"
                          ? "اكتمل الرفع"
                          : `فشل: ${q.error}`}
                  </p>
                </div>
                {q.status === "failed" && (
                  <button
                    type="button"
                    title="إعادة المحاولة"
                    onClick={() => uploadQueue([q.id])}
                    className="rounded p-2 text-primary"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                )}
                {q.status !== "uploading" && q.status !== "success" && (
                  <button
                    type="button"
                    title="إزالة"
                    onClick={() => removeQueued(q.id)}
                    className="rounded p-2 text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {media.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-ink3">
          لا توجد وسائط مضافة إلى المعرض بعد.
        </p>
      ) : (
        <div className="space-y-3">
          {media.map((item, index) => (
            <article
              key={item.id}
              draggable
              onDragStart={() => setDragged(index)}
              onDragOver={(e) => {
                e.preventDefault();
                dragMove(index);
              }}
              onDragEnd={() => setDragged(null)}
              className="grid gap-3 rounded-lg border border-line bg-card p-3 md:grid-cols-[112px_1fr_auto]"
            >
              <div className="relative flex h-20 items-center justify-center overflow-hidden rounded-md bg-void">
                {item.legacy ? (
                  <div className="flex flex-col items-center gap-1 px-2 text-center text-amber-400">
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-[9px] leading-3">
                      يحتاج إعادة رفع
                    </span>
                  </div>
                ) : item.kind === "video" && !item.preview_only ? (
                  <video
                    src={item.url}
                    className="h-full w-full object-cover"
                    muted
                    preload="metadata"
                  />
                ) : (
                  <img
                    src={item.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
                <span className="absolute bottom-1 start-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] text-white">
                  {item.kind === "video" ? "VIDEO" : "IMAGE"}
                </span>
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-ink2">
                  {item.kind === "video" ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  {item.kind === "video" ? "فيديو" : "صورة"}
                  {item.legacy && (
                    <span className="text-amber-400">
                      قديم — غير مخزن في Supabase
                    </span>
                  )}
                  {!item.visible && <span className="text-red-400">مخفي</span>}
                </div>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px]">
                  <input
                    className={`${inputCls} text-xs`}
                    dir="ltr"
                    value={item.original_url || ""}
                    placeholder="رابط منشور Instagram أو Facebook (اختياري)"
                    onChange={(e) => {
                      const value = e.target.value;
                      const normalized = value.toLowerCase();
                      const platform = /(^|\.)instagram\.com\//.test(normalized)
                        ? "instagram"
                        : /(^|\.)facebook\.com\//.test(normalized) ||
                            /(^|\.)fb\.watch\//.test(normalized)
                          ? "facebook"
                          : "";
                      patch(item.id, {
                        original_url: value,
                        ...(platform
                          ? { platform }
                          : value.trim()
                            ? {}
                            : { platform: "" }),
                      });
                    }}
                  />
                  <select
                    className={`${inputCls} text-xs`}
                    aria-label="منصة المنشور الأصلي"
                    value={item.platform || ""}
                    onChange={(e) =>
                      patch(item.id, { platform: e.target.value })
                    }
                  >
                    <option value="">بدون منصة</option>
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook</option>
                  </select>
                </div>
                <input
                  className={`${inputCls} w-full text-xs`}
                  value={item.alt || ""}
                  placeholder="وصف مختصر للصورة أو الفيديو (اختياري)"
                  onChange={(e) => patch(item.id, { alt: e.target.value })}
                />
              </div>
              <div className="flex items-center justify-end gap-1 md:flex-col">
                <button
                  type="button"
                  title="تحريك لأعلى"
                  onClick={() => move(index, index - 1)}
                  className="rounded p-2 text-ink2 hover:text-primary"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="تحريك لأسفل"
                  onClick={() => move(index, index + 1)}
                  className="rounded p-2 text-ink2 hover:text-primary"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <label
                  title="استبدال الملف"
                  className="cursor-pointer rounded p-2 text-ink2 hover:text-primary"
                >
                  <RefreshCw className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => {
                      replaceItem(item, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={!!item.legacy}
                  title={
                    item.legacy
                      ? "ارفع الملف إلى Supabase أولاً"
                      : item.visible
                        ? "إخفاء"
                        : "إظهار"
                  }
                  onClick={() => patch(item.id, { visible: !item.visible })}
                  className="rounded p-2 text-ink2 hover:text-primary"
                >
                  {item.visible ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  title="حذف"
                  onClick={() => remove(item)}
                  className="rounded p-2 text-red-400 hover:bg-red-400/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="text-[11px] leading-5 text-ink3">
        يجب رفع كل صورة وفيديو إلى Supabase من جهازك؛ لا تُقبل روابط ملفات
        خارجية. رابط منشور Instagram أو Facebook اختياري ولا يُستخدم لعرض
        الوسيط. الوسائط القديمة غير المخزنة في Supabase لن تظهر للزوار حتى
        تستبدلها برفع الملف الأصلي. الحد الأقصى: 8MB للصورة و25MB للفيديو.
      </p>
    </section>
  );
}
