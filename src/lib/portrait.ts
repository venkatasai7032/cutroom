/**
 * Portrait-mode helpers: turns a 0 - 100 "background blur" strength into a
 * pixel radius for the given frame height, so preview and export agree.
 */

/** Largest blur radius as a fraction of the frame height (3.5%). */
export const MAX_BLUR_RATIO = 0.035;

/** Pixel radius for a strength (0 - 100) at a frame height in px. */
export function blurRadius(strength: number, frameH: number): number {
  const s = Math.max(0, Math.min(100, strength));
  if (s === 0 || frameH <= 0) return 0;
  return Math.round(MAX_BLUR_RATIO * frameH * (s / 100) * 10) / 10;
}

/** True when a segment asks for portrait blur. */
export function wantsPortraitBlur(portraitBlur?: number): boolean {
  return (portraitBlur ?? 0) > 0;
}

/** CSS filter string used by the preview. */
export function portraitFilter(strength: number, frameH: number): string {
  const r = blurRadius(strength, frameH);
  return r > 0 ? `blur(${r}px)` : "none";
}
