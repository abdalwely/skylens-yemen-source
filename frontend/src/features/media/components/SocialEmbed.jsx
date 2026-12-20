import { useEffect, useRef, useState } from "react";
import { ExternalLink, Instagram, Facebook } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { isTrustedSocialUrl, parseMediaUrl } from "./mediaUtils";

function InstagramEmbed({ url }) {
  useEffect(() => {
    if (!isTrustedSocialUrl(url)) return undefined;
    const existing = document.querySelector(
      'script[data-instagram-embed="true"]',
    );
    if (existing) {
      window.instgrm?.Embeds?.process?.();
      return undefined;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.instagram.com/embed.js";
    script.dataset.instagramEmbed = "true";
    script.onload = () => window.instgrm?.Embeds?.process?.();
    document.body.appendChild(script);
    return undefined;
  }, [url]);

  return (
    <blockquote
      className="instagram-media !m-0 !w-full !max-w-full"
      data-instgrm-permalink={url}
      data-instgrm-version="14"
      style={{
        background: "#fff",
        border: 0,
        borderRadius: 12,
        margin: 0,
        maxWidth: "100%",
        minWidth: 0,
        width: "100%",
      }}
    >
      <a href={url} target="_blank" rel="noopener noreferrer">
        View this Instagram post
      </a>
    </blockquote>
  );
}

function FacebookEmbed({ url, onError }) {
  const path = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return "";
    }
  })();
  const isVideo =
    /\/(videos?|reel)\//.test(path) ||
    new URL(url).hostname.toLowerCase() === "fb.watch";
  const plugin = isVideo ? "video.php" : "post.php";
  const src = `https://www.facebook.com/plugins/${plugin}?href=${encodeURIComponent(url)}&show_text=true&width=500`;
  return (
    <iframe
      title="Facebook post"
      src={src}
      loading="lazy"
      scrolling="no"
      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
      allowFullScreen
      onError={onError}
      className="w-full overflow-hidden rounded-xl border-0"
      style={{ minHeight: 420 }}
    />
  );
}

export default function SocialEmbed({ url, platform }) {
  const { t } = useLang();
  const [failed, setFailed] = useState(false);
  const embedRef = useRef(null);
  useEffect(() => {
    setFailed(false);
    if (platform !== "instagram") return undefined;
    const timeout = window.setTimeout(() => {
      const rendered = embedRef.current?.querySelector("iframe");
      if (!rendered) setFailed(true);
    }, 12000);
    return () => window.clearTimeout(timeout);
  }, [url, platform]);
  const parsed = parseMediaUrl(url);
  const safe =
    isTrustedSocialUrl(url) &&
    ((platform === "instagram" && parsed.type === "instagram") ||
      (platform === "facebook" && parsed.type === "facebook"));
  const Icon = platform === "instagram" ? Instagram : Facebook;
  const label = platform === "instagram" ? "Instagram" : "Facebook";

  if (!safe || failed) {
    return (
      <div className="flex min-h-[230px] flex-col items-center justify-center gap-3 rounded-xl border border-line bg-card p-6 text-center">
        <Icon className="h-8 w-8 text-primary" />
        <p className="font-semibold text-ink">{label}</p>
        <p className="max-w-sm text-sm leading-6 text-ink3">
          {t("media.unavailable")}
        </p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-primary/50 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
        >
          {t("media.openOriginal")} <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    );
  }

  return (
    <div
      ref={embedRef}
      className="space-y-2 overflow-hidden rounded-xl border border-line bg-card p-2"
    >
      {platform === "instagram" ? (
        <InstagramEmbed url={url} />
      ) : (
        <FacebookEmbed url={url} onError={() => setFailed(true)} />
      )}
      <div className="flex justify-end px-2 pb-1">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          {t("media.openOriginal")} <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
