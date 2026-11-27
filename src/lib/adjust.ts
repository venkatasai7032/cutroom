/**
 * Adjustment layers — CapCut-style non-destructive grade that applies to the
 * base video track underneath it. Implemented as overlays that carry an Fx
 * payload instead of pixels: they render nothing themselves.
 */
import type { Fx, OverlayItem } from "../store/editorStore";
import { DEFAULT_FX } from "../store/editorStore";

export const isAdjustment = (o: OverlayItem) => !!o.fx;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Multiplicative for levels, additive for the -100..100 colour axes. */
export function mergeFx(
  base: Fx | undefined,
  layers: (Fx | undefined)[]
): Fx {
  const out: Fx = { ...DEFAULT_FX, ...base };
  for (const l of layers) {
    if (!l) continue;
    out.brightness = out.brightness * (l.brightness ?? 1);
    out.contrast = out.contrast * (l.contrast ?? 1);
    out.saturation = out.saturation * (l.saturation ?? 1);
    out.blur = (out.blur ?? 0) + (l.blur ?? 0);
    out.temperature = clamp((out.temperature ?? 0) + (l.temperature ?? 0), -100, 100);
    out.tint = clamp((out.tint ?? 0) + (l.tint ?? 0), -100, 100);
    out.highlights = clamp((out.highlights ?? 0) + (l.highlights ?? 0), -100, 100);
    out.shadows = clamp((out.shadows ?? 0) + (l.shadows ?? 0), -100, 100);
    out.vignette = clamp((out.vignette ?? 0) + (l.vignette ?? 0), 0, 100);
    out.sharpen = clamp((out.sharpen ?? 0) + (l.sharpen ?? 0), 0, 100);
  }
  return out;
}

/** Active adjustment payloads at output time t. */
export function adjustmentFxAt(overlays: OverlayItem[], t: number): Fx[] {
  return overlays
    .filter(
      (o) => o.fx && t >= o.start && t < o.start + o.duration
    )
    .sort((a, b) => b.row - a.row)
    .map((o) => o.fx as Fx);
}
