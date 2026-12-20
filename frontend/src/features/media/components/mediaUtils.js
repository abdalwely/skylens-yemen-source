const SOCIAL_HOSTS = new Set([
  "instagram.com", "www.instagram.com", "m.instagram.com",
  "facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.watch",
]);

export function parseMediaUrl(value) {
  if (typeof value !== "string" || !value.trim()) return { valid: false, type: "invalid" };
  try {
    const url = new URL(value.trim());
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
      return { valid: false, type: "invalid" };
    }
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    const isInstagram = ["instagram.com", "www.instagram.com", "m.instagram.com"].includes(host);
    const isFacebook = ["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.watch"].includes(host);
    if (isInstagram) {
      const path = url.pathname.toLowerCase();
      return { valid: true, type: "instagram", mediaHint: /\/(reel|reels|tv)\//.test(path) ? "video" : "unknown", url: url.href };
    }
    if (isFacebook) {
      const path = url.pathname.toLowerCase();
      return { valid: true, type: "facebook", mediaHint: /\/videos?\//.test(path) || host === "fb.watch" ? "video" : "unknown", url: url.href };
    }
    const path = url.pathname.toLowerCase();
    if (/\.(mp4|webm|ogg|mov|m4v)$/.test(path)) return { valid: true, type: "direct-video", url: url.href };
    if (/\.(png|jpe?g|gif|webp|avif|bmp)$/.test(path)) return { valid: true, type: "direct-image", url: url.href };
    return { valid: true, type: "direct-unknown", url: url.href };
  } catch {
    return { valid: false, type: "invalid" };
  }
}

export function normalizeMediaList(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim());
}

export function isTrustedSocialUrl(value) {
  const parsed = parseMediaUrl(value);
  if (!parsed.valid || !["instagram", "facebook"].includes(parsed.type)) return false;
  try { return SOCIAL_HOSTS.has(new URL(parsed.url).hostname.toLowerCase()); } catch { return false; }
}

export function classifyMediaUrl(value, preferredKind = "image") {
  const parsed = parseMediaUrl(value);
  if (parsed.type === "direct-image") return "image";
  if (parsed.type === "direct-video" || parsed.mediaHint === "video") return "video";
  return preferredKind;
}


export function isSupabaseMediaUrl(value, bucket = "skylens-media") {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) return false;
    return url.pathname.startsWith(`/storage/v1/object/public/${bucket}/media/`) && !url.pathname.split("/").includes("..");
  } catch {
    return false;
  }
}

export function isSupportedOriginalPostUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) return false;
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    return ["instagram.com", "www.instagram.com", "m.instagram.com", "facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.watch"].includes(host);
  } catch {
    return false;
  }
}
