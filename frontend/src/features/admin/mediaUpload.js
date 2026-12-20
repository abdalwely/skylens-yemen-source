import { adminApi } from "@/shared/lib/api";

function makeForm(file, kind) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  return fd;
}

async function upload(file, kind) {
  const { data } = await adminApi.post(
    "/admin/upload",
    makeForm(file, kind),
    { timeout: 120000 },
  );
  return data;
}

function canvasBlob(canvas, type = "image/webp", quality = 0.82) {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("تعذر تحسين الصورة")),
      type,
      quality,
    ),
  );
}

/** Return one optimized display file; no original/preview duplicate is uploaded. */
export async function optimizeImageForUpload(file, maxDimension = 1800) {
  if (file.type === "image/gif" || typeof createImageBitmap !== "function") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await canvasBlob(canvas);
    const baseName = (file.name || "image").replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.webp`, { type: "image/webp", lastModified: Date.now() });
  } catch (_) {
    // Keep the original upload path available on browsers that cannot decode a format.
    return file;
  } finally {
    bitmap?.close?.();
  }
}

export async function uploadImageAsset(file) {
  const optimized = await optimizeImageForUpload(file);
  return upload(optimized, "image");
}

export async function uploadMediaAsset(file, kind) {
  const uploadFile = kind === "image" ? await optimizeImageForUpload(file) : file;
  const stored = await upload(uploadFile, kind);
  return {
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    kind,
    url: stored.url,
    storage_path: stored.storage_path,
    storage_bucket: stored.storage_bucket,
    original_url: "",
    platform: "",
    visible: true,
    sort_order: 0,
    alt: file.name || "",
  };
}
