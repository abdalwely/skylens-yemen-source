import { motion } from "framer-motion";
import { useSettings } from "@/app/providers/SettingsContext";
import { EASE, fadeUp, staggerParent } from "@/shared/lib/motion";

export function Reveal({
  children,
  delay = 0,
  y = 30,
  className = "",
  testid,
}) {
  const { motionEnabled, motionFactor } = useSettings() || {};
  if (motionEnabled === false) {
    return (
      <div className={className} data-testid={testid}>
        {children}
      </div>
    );
  }
  return (
    <motion.div
      data-testid={testid}
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7 * (motionFactor || 1), delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({ children, className = "", step = 0.09, testid }) {
  const { motionEnabled, motionFactor } = useSettings() || {};
  if (motionEnabled === false) {
    return (
      <div className={className} data-testid={testid}>
        {children}
      </div>
    );
  }
  return (
    <motion.div
      data-testid={testid}
      className={className}
      variants={staggerParent(step * (motionFactor || 1))}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.12 }}
    >
      {children}
    </motion.div>
  );
}

export function Item({ children, className = "", y = 26, testid }) {
  return (
    <motion.div
      data-testid={testid}
      className={className}
      variants={fadeUp(0.7, y)}
    >
      {children}
    </motion.div>
  );
}

export function Eyebrow({ children }) {
  return (
    <p className="flex items-center gap-3 font-mono text-[11px] tracking-[0.3em] text-primary uppercase">
      <span className="h-px w-8 bg-[color-mix(in_srgb,var(--c-primary)_70%,transparent)]" />
      {children}
    </p>
  );
}

export function SectionHeading({ eyebrow, title, desc, action, testid }) {
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <Reveal className="max-w-2xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2
          data-testid={testid}
          className="mt-4 text-3xl font-extrabold leading-tight text-ink sm:text-4xl lg:text-5xl"
        >
          {title}
        </h2>
        {desc && (
          <p className="mt-4 text-base leading-relaxed text-ink2 md:text-lg">
            {desc}
          </p>
        )}
      </Reveal>
      {action && <Reveal delay={0.15}>{action}</Reveal>}
    </div>
  );
}

export default function PageHeader({ eyebrow, title, desc, testid }) {
  return (
    <header className="relative px-5 pb-14 pt-32 md:px-10 md:pt-44">
      <div className="mx-auto max-w-7xl">
        <Reveal y={20}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1
            data-testid={testid}
            className="mt-4 text-4xl font-black leading-[1.1] text-ink sm:text-5xl lg:text-6xl"
          >
            {title}
          </h1>
          {desc && (
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink2 md:text-lg">
              {desc}
            </p>
          )}
        </Reveal>
      </div>
    </header>
  );
}
