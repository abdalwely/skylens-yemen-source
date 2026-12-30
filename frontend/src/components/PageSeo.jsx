import { useEffect } from "react";

const DEFAULT_TITLE = "سكاي لينس اليمن | تصوير جوي وإنتاج سينمائي وبصري";
const DEFAULT_DESCRIPTION =
  "أستوديو يمني متخصص في التصوير الجوي بالدرون والإنتاج السينمائي والبصري وتوثيق المشاريع والمدن والمناظر الطبيعية في اليمن.";
const DEFAULT_IMAGE = "/images/skylens-yemen-og.jpg";

function ensureMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content || "");
}

function absoluteImageUrl(image) {
  const candidate = String(image || "").trim();
  // Use absolute image URLs supplied by the CMS. Relative upload paths may
  // belong to the API host, so use the reliable, public social preview instead.
  if (/^https?:\/\//i.test(candidate)) return candidate;
  return `https://www.skylensyemen.com${DEFAULT_IMAGE}`;
}

export default function PageSeo({
  title,
  description,
  image,
  lang = "ar",
  noindex = false,
}) {
  useEffect(() => {
    const safeTitle = String(
      title || (lang === "ar" ? DEFAULT_TITLE : "Skylens Yemen | Aerial Photography & Visual Production"),
    ).replace(/\s+/g, " ").trim().slice(0, 180);
    const fallbackDescription =
      lang === "ar"
        ? DEFAULT_DESCRIPTION
        : "Skylens Yemen is a Yemeni studio specializing in drone aerial photography, cinematic production and visual storytelling.";
    const safeDescription = String(description || fallbackDescription)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 320);
    const canonicalUrl = `https://www.skylensyemen.com${window.location.pathname}`;
    const shareImage = absoluteImageUrl(image);

    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = safeTitle;

    ensureMeta("name", "description", safeDescription);
    ensureMeta("name", "robots", noindex ? "noindex,nofollow" : "index,follow,max-image-preview:large");
    ensureMeta("name", "googlebot", noindex ? "noindex,nofollow" : "index,follow,max-image-preview:large");
    ensureMeta("property", "og:title", safeTitle);
    ensureMeta("property", "og:description", safeDescription);
    ensureMeta("property", "og:type", "website");
    ensureMeta("property", "og:site_name", "Skylens Yemen");
    ensureMeta("property", "og:locale", lang === "ar" ? "ar_YE" : "en_US");
    ensureMeta("property", "og:url", canonicalUrl);
    ensureMeta("property", "og:image", shareImage);
    ensureMeta("property", "og:image:alt", safeTitle);
    ensureMeta("name", "twitter:card", "summary_large_image");
    ensureMeta("name", "twitter:title", safeTitle);
    ensureMeta("name", "twitter:description", safeDescription);
    ensureMeta("name", "twitter:image", shareImage);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);
  }, [title, description, image, lang, noindex]);

  return null;
}
