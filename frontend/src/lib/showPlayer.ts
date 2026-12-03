/** Owner request 2026-12-03: a moment picked from the list below the video plays at once, so
 *  bring the player into sight when it is off screen (on a phone the list is under it). */
export function showPlayer(box: HTMLElement | null): void {
  if (!box || typeof window === "undefined") return;
  const { top, bottom } = box.getBoundingClientRect();
  if (top >= 0 && bottom <= window.innerHeight) return;
  box.scrollIntoView?.({ behavior: "smooth", block: top < 0 ? "start" : "nearest" });
}
