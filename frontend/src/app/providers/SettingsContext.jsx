
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useFetch } from "../../shared/lib/api";
import { levelFactor } from "../../shared/lib/motion";

const COLOR_VARS = {
  background: "--c-bg",
  surface: "--c-surface",
  card: "--c-card",
  primary: "--c-primary",
  secondary: "--c-secondary",
  heading: "--c-heading",
  text: "--c-text",
  muted: "--c-muted",
  border: "--c-border",
  button: "--c-button",
  link: "--c-link",
  footer: "--c-footer",
};

const EMPTY_ANIMATIONS = {};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [tick, setTick] = useState(0);

  const { data } = useFetch(`/settings${tick ? `?r=${tick}` : ""}`);

  const systemReduced = useReducedMotion();

  const anim = data?.animations || EMPTY_ANIMATIONS;

  const motionEnabled = anim.enabled !== false;
  const motionFactor = levelFactor[anim.level] || 1;

  useEffect(() => {
    const colors = data?.colors;

    if (!colors) return;

    const root = document.documentElement;

    Object.entries(colors).forEach(([k, v]) => {
      const varName = COLOR_VARS[k] || `--c-${k}`;

      if (v) {
        root.style.setProperty(varName, v);
      }
    });
  }, [data]);

  const value = useMemo(
    () => ({
      settings: data,
      settingsLoading: !data,
      reload: () => setTick((t) => t + 1),
      motionEnabled,
      motionFactor,
      parallax: anim.parallax !== false,
      pageTransitions: anim.page_transitions !== false,
      reduced: systemReduced,
    }),
    [data, motionEnabled, motionFactor, anim, systemReduced]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}

export default SettingsContext;