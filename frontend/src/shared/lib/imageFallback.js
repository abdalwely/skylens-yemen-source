// Small self-contained fallback keeps public pages usable when a remote image fails.
export const IMAGE_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'%3E%3Cdefs%3E%3ClinearGradient id='g' x2='1' y2='1'%3E%3Cstop stop-color='%23131d20'/%3E%3Cstop offset='1' stop-color='%232d4545'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1200' height='800' fill='url(%23g)'/%3E%3Cpath d='M0 620 280 390l190 150 210-270 520 350v180H0z' fill='%23465f5b' opacity='.55'/%3E%3Ccircle cx='850' cy='230' r='72' fill='%23c5a66a' opacity='.45'/%3E%3C/svg%3E";

export function handleImageFallback(event) {
  const image = event?.currentTarget;
  if (!image || image.dataset.fallbackApplied === "true") return;
  image.dataset.fallbackApplied = "true";
  image.src = IMAGE_FALLBACK;
}
