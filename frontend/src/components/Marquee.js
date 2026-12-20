import { useLang } from "@/app/providers/LanguageContext";

const ITEMS = [
  "AERIAL CINEMA",
  "تصوير جوي سينمائي",
  "SKYLENS YEMEN",
  "4K · 8K PRORES",
  "FPV MISSIONS",
  "من الطلوع إلى الردم",
];

export default function Marquee() {
  return (
    <div
      data-testid="editorial-marquee"
      className="relative overflow-hidden border-y border-line bg-surface/60 py-5"
      aria-hidden="true"
    >
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <div
            key={copy}
            className="flex shrink-0 items-center"
            aria-hidden={copy === 1}
          >
            {ITEMS.map((it, i) => (
              <span
                key={i}
                className="flex items-center gap-8 pe-8 font-display text-lg font-semibold tracking-[0.25em] text-ink3 uppercase sm:text-xl"
              >
                {it}
                <span className="text-primary">◆</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
