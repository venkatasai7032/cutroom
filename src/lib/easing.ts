import type { Easing } from "../store/editorStore";

/** Normalised easing curve, p and result both in 0 – 1. */
export function easeValue(p: number, ease: Easing = "ease"): number {
  const t = Math.min(1, Math.max(0, p));
  switch (ease) {
    case "linear":
      return t;
    case "ease-in":
      return t * t;
    case "ease-out":
      return 1 - (1 - t) * (1 - t);
    default:
      return t * t * (3 - 2 * t);
  }
}
