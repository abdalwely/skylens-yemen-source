import { motion } from "framer-motion";
import { useSettings } from "@/app/providers/SettingsContext";
import { EASE } from "@/shared/lib/motion";

export default function PageTransition({ children, testid }) {
  const { pageTransitions } = useSettings() || {};
  if (pageTransitions === false) {
    return <div data-testid={testid}>{children}</div>;
  }
  return (
    <motion.main
      data-testid={testid}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.45, ease: EASE }}
    >
      {children}
    </motion.main>
  );
}
