import { useState } from "react";

const FALLBACK_IMAGE = "/images/media-fallback.svg";

export default function SafeImage({
  src,
  alt = "",
  className = "",
  loading = "lazy",
  ...props
}) {
  const [failedSource, setFailedSource] = useState(null);
  const [failedFallbackSource, setFailedFallbackSource] = useState(null);
  const sourceFailed = failedSource === src;
  const fallbackFailed = failedFallbackSource === (src || "__missing__");

  if (fallbackFailed) {
    return (
      <div
        role="img"
        aria-label={alt || "الصورة غير متاحة"}
        className={`bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 ${className}`}
      />
    );
  }

  return (
    <img
      src={sourceFailed || !src ? FALLBACK_IMAGE : src}
      alt={alt}
      loading={loading}
      onError={() => {
        if (src && !sourceFailed) setFailedSource(src);
        else setFailedFallbackSource(src || "__missing__");
      }}
      className={className}
      {...props}
    />
  );
}
