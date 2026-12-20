import { useEffect, useState } from "react";
import { useSettings } from "@/app/providers/SettingsContext";

export function LogoMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="23" fill="#7EC8E3" />
      <ellipse
        cx="32"
        cy="32"
        rx="23"
        ry="8"
        fill="none"
        stroke="#5AA8CC"
        strokeWidth="2.5"
      />
      <rect x="19" y="25" width="26" height="18" rx="4" fill="#FFFFFF" />
      <rect x="26" y="20" width="12" height="6" rx="2.5" fill="#FFFFFF" />
      <circle cx="32" cy="34" r="6.5" fill="#0B3B54" />
      <circle cx="32" cy="34" r="3" fill="#7EC8E3" />
      <circle cx="41" cy="28.5" r="1.4" fill="#0B3B54" />
    </svg>
  );
}

export function Logo({ compact = false }) {
  const { settings } = useSettings() || {};
  const logoImg = settings?.logo_image;
  return (
    <span className="flex items-center gap-2.5">
      {logoImg ? (
        <img
          src={logoImg}
          alt="Skylens-Yemen"
          className="h-9 w-9 rounded-xl border border-line object-cover"
        />
      ) : (
        <LogoMark />
      )}
      {!compact && (
        <span className="font-display text-xl font-bold tracking-[0.18em] text-ink">
          SKYLENS<span style={{ color: "#7EC8E3" }}>·YEMEN</span>
        </span>
      )}
    </span>
  );
}

export function HudFrame({ className = "" }) {
  const c =
    "pointer-events-none absolute h-5 w-5 border-[color-mix(in_srgb,var(--c-primary)_80%,transparent)]";
  return (
    <div
      className={`pointer-events-none absolute inset-0 ${className}`}
      aria-hidden="true"
    >
      <span className={`${c} start-3 top-3 border-s-2 border-t-2`} />
      <span className={`${c} end-3 top-3 border-e-2 border-t-2`} />
      <span className={`${c} bottom-3 start-3 border-b-2 border-s-2`} />
      <span className={`${c} bottom-3 end-3 border-b-2 border-e-2`} />
    </div>
  );
}

export function RecBadge() {
  return (
    <span
      data-testid="rec-badge"
      dir="ltr"
      className="inline-flex items-center gap-2 rounded-full border border-rec/40 bg-rec/10 px-3 py-1 font-mono text-[10px] tracking-[0.25em] text-rec"
    >
      <span className="rec-dot h-1.5 w-1.5 rounded-full bg-rec" />
      REC
    </span>
  );
}

export function TelemetryBar() {
  const [clock, setClock] = useState("--:--:--");
  useEffect(() => {
    const tick = () => {
      try {
        setClock(
          new Date().toLocaleTimeString("en-GB", {
            timeZone: "Asia/Aden",
            hour12: false,
          }),
        );
      } catch {
        setClock(new Date().toLocaleTimeString("en-GB", { hour12: false }));
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div
      data-testid="telemetry-bar"
      dir="ltr"
      className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-white/10 pt-3 font-mono text-[10px] tracking-[0.2em] text-white/50 uppercase"
    >
      <span>SAT 18</span>
      <span>ALT 420M</span>
      <span className="text-secondary">ADEN {clock} UTC+3</span>
    </div>
  );
}

export function Loader() {
  return (
    <div
      data-testid="loading-state"
      className="flex min-h-[60vh] items-center justify-center"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
    </div>
  );
}

export function LoadError() {
  return (
    <div
      data-testid="error-state"
      className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-6 text-center"
    >
      <p className="font-mono text-xs tracking-[0.3em] text-rec uppercase">
        Signal Error
      </p>
      <p className="text-lg text-ink2">
        تعذر تحميل المحتوى — Could not load content
      </p>
    </div>
  );
}
