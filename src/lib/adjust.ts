import type { Fx } from "../store/editorStore";

/** Anything with a timeline span: adjustment layers today, more later. */
export type AdjustSpan = { start: number; duration: number };

/**
 * The adjustment layer that owns output time `t`. Later layers win, so a new
 * layer stacked on top overrides the one beneath it.
 */
export function activeAt<T extends AdjustSpan>(list: T[], t: number): T | null {
  let found: T | null = null;
  for (const item of list) {
    if (t >= item.start - 1e-6 && t < item.start + item.duration - 1e-6) {
      found = item;
    }
  }
  return found;
}

/** Fits a layer inside the timeline: no negative start, no run past the end. */
export function fitSpan(span: AdjustSpan, total: number) {
  const start = Math.max(0, Math.min(span.start, Math.max(0, total)));
  const duration = Math.max(0, Math.min(span.duration, Math.max(0, total - start)));
  return { start, duration };
}

export type Wash = { color: string; opacity: number; mode: "soft-light" | "screen" };

/**
 * Preview approximation of the temperature/tint grade: a soft-light colour wash
 * over the composed frame. The export uses the pixel grade for the same look.
 */
export function warmthWash(fx: Fx | undefined): Wash | null {
  if (!fx) return null;
  const t = (fx.temperature ?? 0) / 100;
  const ti = (fx.tint ?? 0) / 100;
  if (Math.abs(t) < 0.02 && Math.abs(ti) < 0.02) return null;
  const r = Math.round(128 + 100 * t + 40 * ti);
  const g = Math.round(128 - 60 * ti);
  const b = Math.round(128 - 100 * t + 40 * ti);
  const opacity = Math.min(0.5, 0.12 + 0.3 * Math.max(Math.abs(t), Math.abs(ti)));
  return {
    color: `rgb(${Math.max(0, Math.min(255, r))} ${Math.max(0, Math.min(255, g))} ${Math.max(0, Math.min(255, b))})`,
    opacity,
    mode: t >= 0 ? "soft-light" : "screen",
  };
}

/** True when the layer actually changes the picture. */
export function adjustmentActive(fx: Fx | undefined): boolean {
  if (!fx) return false;
  return (
    Math.abs((fx.brightness ?? 1) - 1) > 0.001 ||
    Math.abs((fx.contrast ?? 1) - 1) > 0.001 ||
    Math.abs((fx.saturation ?? 1) - 1) > 0.001 ||
    (fx.blur ?? 0) > 0.001 ||
    (fx.temperature ?? 0) !== 0 ||
    (fx.tint ?? 0) !== 0 ||
    (fx.highlights ?? 0) !== 0 ||
    (fx.shadows ?? 0) !== 0 ||
    (fx.vignette ?? 0) !== 0 ||
    (fx.sharpen ?? 0) !== 0
  );
}
