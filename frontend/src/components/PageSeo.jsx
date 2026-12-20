import { useEffect } from "react";

function ensureMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content || "");
}

export default function PageSeo({ title, description, image, lang = "ar", noindex = false }) {
  useEffect(() => {
    const safeTitle = String(title || (lang === "ar" ? "سكاي لينس اليمن | تصوير جوي" : "Skylens-Yemen | Aerial Photography")).slice(0, 180);
    const defaultDescription = lang === "ar"
      ? "أستوديو سكاي لينس اليمن للتصوير الجوي والإنتاج البصري."
      : "Skylens-Yemen is an aerial photography and visual production studio based in Yemen.";
    const safeDescription = String(description || defaultDescription).replace(/\s+/g, " ").trim().slice(0, 320);
    document.title = safeTitle;
    ensureMeta("name", "description", safeDescription);
    ensureMeta("name", "robots", noindex ? "noindex,nofollow" : "index,follow");
    ensureMeta("property", "og:title", safeTitle);
    ensureMeta("property", "og:description", safeDescription);
    ensureMeta("property", "og:type", "website");
    ensureMeta("property", "og:site_name", "Skylens-Yemen");
    ensureMeta("property", "og:locale", lang === "ar" ? "ar_YE" : "en_US");
    ensureMeta("property", "og:image", image || "");
    ensureMeta("name", "twitter:card", image ? "summary_large_image" : "summary");

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    canonical.setAttribute("href", canonicalUrl);
    ensureMeta("property", "og:url", canonicalUrl);
  }, [title, description, image, lang, noindex]);

  return null;
}
