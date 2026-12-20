export const EASE = [0.22, 1, 0.36, 1];

export const fadeUp = (dur = 0.7, y = 28, delay = 0) => ({
  hidden: { opacity: 0, y },
  show: { opacity: 1, y: 0, transition: { duration: dur, ease: EASE, delay } },
});

export const staggerParent = (step = 0.09, delayChildren = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: step, delayChildren } },
});

export const levelFactor = { low: 0.6, medium: 1, high: 1.35 };
