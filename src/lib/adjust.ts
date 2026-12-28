import { easeWith } from "./easing";
import { DEFAULT_FX } from "../store/editorStore";
import type { Mask } from "./mask";
import type { Adjustment, AdjustKey, Fx } from "../store/editorStore";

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

/**
 * Every adjustment layer active at output time `t`, in stack order: earlier
 * entries are lower (applied first), later entries are higher (applied on
 * top). Multiple layers can overlap and all contribute.
 */
export function activeAdjustments<T extends { start: number; duration: number }>(
  list: T[],
  t: number
): T[] {
  const out: T[] = [];
  for (const item of list) {
    if (t >= item.start - 1e-6 && t < item.start + item.duration - 1e-6) {
      out.push(item);
    }
  }
  return out;
}

/** Numeric adjustment properties that can be keyframed. */
const ADJUST_NUMERIC_KEYS = [
  "brightness",
  "contrast",
  "saturation",
  "blur",
  "temperature",
  "tint",
  "vignette",
] as const;

/**
 * Resolve the effective opacity and fx of one adjustment layer at a local
 * (output-relative) time, interpolating between keyframes. Returns the layer
 * baseline when there are no keyframes or the time is outside the span.
 */
export function resolveAdjustment(
  adjustment: Adjustment,
  localT: number
): { opacity: number; fx: Fx } {
  const keys = adjustment.keys;
  const baseOpacity = adjustment.opacity;
  if (!keys || keys.length === 0) {
    return { opacity: baseOpacity, fx: adjustment.fx };
  }
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  const clampKey = (k: AdjustKey) => ({
    ...k,
    t: Math.max(0, Math.min(adjustment.duration, k.t)),
  });
  const applyKey = (k: AdjustKey): { opacity: number; fx: Fx } => {
    const fx: Fx = { ...adjustment.fx };
    let opacity = baseOpacity;
    if (k.opacity !== undefined) opacity = k.opacity;
    for (const key of ADJUST_NUMERIC_KEYS) {
      const v = k[key];
      if (v !== undefined) fx[key] = v;
    }
    return { opacity, fx };
  };
  if (localT <= sorted[0].t) return applyKey(clampKey(sorted[0]));
  const last = sorted[sorted.length - 1];
  if (localT >= last.t) return applyKey(clampKey(last));
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localT >= a.t && localT <= b.t) {
      const p = easeWith(
        (localT - a.t) / Math.max(1e-6, b.t - a.t),
        a.ease ?? "ease",
        a.curve ?? null
      );
      const fx: Fx = { ...adjustment.fx };
      let opacity = baseOpacity;
      const av = a.opacity;
      const bv = b.opacity;
      if (av !== undefined && bv !== undefined) opacity = av + (bv - av) * p;
      for (const key of ADJUST_NUMERIC_KEYS) {
        const va = a[key];
        const vb = b[key];
        if (va !== undefined && vb !== undefined) {
          fx[key] = va + (vb - va) * p;
        }
      }
      return { opacity, fx };
    }
  }
  return { opacity: baseOpacity, fx: adjustment.fx };
}

/**
 * Scale every numeric effect toward neutral by `opacity` (0 - 1), so layer
 * opacity controls effect strength. Used identically by preview and export.
 */
export function scaleFxByOpacity(fx: Fx, opacity: number): Fx {
  const o = Math.max(0, Math.min(1, opacity));
  return {
    brightness: 1 + ((fx.brightness ?? 1) - 1) * o,
    contrast: 1 + ((fx.contrast ?? 1) - 1) * o,
    saturation: 1 + ((fx.saturation ?? 1) - 1) * o,
    blur: (fx.blur ?? 0) * o,
    temperature: (fx.temperature ?? 0) * o,
    tint: (fx.tint ?? 0) * o,
    highlights: (fx.highlights ?? 0) * o,
    shadows: (fx.shadows ?? 0) * o,
    vignette: (fx.vignette ?? 0) * o,
    sharpen: (fx.sharpen ?? 0) * o,
    glitch: (fx.glitch ?? 0) * o,
    rgbSplit: (fx.rgbSplit ?? 0) * o,
    vhs: (fx.vhs ?? 0) * o,
    filmGrain: (fx.filmGrain ?? 0) * o,
    pixelate: (fx.pixelate ?? 0) * o,
    mirror: (fx.mirror ?? 0) * o,
    zoomPunch: (fx.zoomPunch ?? 0) * o,
    shake: (fx.shake ?? 0) * o,
    lightLeak: (fx.lightLeak ?? 0) * o,
    blurZoom: (fx.blurZoom ?? 0) * o,
  };
}

/**
 * Shared resolver: the adjustment layers that affect a render at time `t`,
 * with keyframes interpolated and opacity baked into the fx. Both preview
 * and export consume this so order and intensity match.
 */
export function activeAdjustmentLayers(
  adjustments: Adjustment[],
  t: number
): Array<{ adjustment: Adjustment; fx: Fx }> {
  return activeAdjustments(adjustments, t)
    .filter((a) => a.enabled)
    .map((a) => {
      const { opacity, fx } = resolveAdjustment(a, t - a.start);
      return { adjustment: a, fx: scaleFxByOpacity(fx, opacity) };
    });
}

/** Shortest adjustment duration we will persist (mirrors MIN_SEG). */
export const MIN_ADJUSTMENT_DURATION = 0.2;

const KNOWN_BLENDS = new Set([
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color",
  "luminosity",
]);

const MASK_SHAPES = new Set(["circle", "rect", "linear"]);
const KNOWN_EASES = new Set(["ease", "linear", "ease-in", "ease-out"]);

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function sanitizeFx(fx: unknown): Fx {
  const out: Fx = { ...DEFAULT_FX };
  if (!fx || typeof fx !== "object") return out;
  const f = fx as Record<string, unknown>;
  for (const key of Object.keys(out) as (keyof Fx)[]) {
    const v = f[key];
    if (isFiniteNum(v)) out[key] = v;
  }
  return out;
}

function sanitizeMask(mask: unknown): Mask | undefined {
  if (!mask || typeof mask !== "object") return undefined;
  const m = mask as Record<string, unknown>;
  const shape =
    typeof m.shape === "string" && MASK_SHAPES.has(m.shape)
      ? (m.shape as Mask["shape"])
      : "circle";
  const num = (k: string, def: number) => {
    const v = m[k];
    return isFiniteNum(v) ? Math.max(0, Math.min(100, v)) : def;
  };
  return {
    enabled: typeof m.enabled === "boolean" ? m.enabled : true,
    shape,
    x: num("x", 50),
    y: num("y", 50),
    w: num("w", 60),
    h: num("h", 70),
    rotation: num("rotation", 0),
    feather: num("feather", 12),
    angle: num("angle", 0),
    invert: typeof m.invert === "boolean" ? m.invert : false,
  };
}

function sanitizeAdjustKey(k: unknown, duration: number): AdjustKey | null {
  if (!k || typeof k !== "object") return null;
  const key = k as Record<string, unknown>;
  if (!isFiniteNum(key.t)) return null;
  const t = Math.max(0, Math.min(duration, key.t));
  const out: AdjustKey = { t };
  for (const prop of [
    "opacity",
    "brightness",
    "contrast",
    "saturation",
    "blur",
    "temperature",
    "tint",
    "vignette",
  ] as const) {
    const v = key[prop];
    if (isFiniteNum(v)) out[prop] = v;
  }
  const ease = key.ease;
  if (typeof ease === "string" && KNOWN_EASES.has(ease))
    out.ease = ease as AdjustKey["ease"];
  return out;
}

/**
 * Repairs an imported adjustment layer so only safe, finite values are kept.
 * Returns null when the layer cannot be salvaged (bad start or duration), so
 * the caller can drop it instead of corrupting the project.
 */
export function sanitizeAdjustment(adj: unknown): Adjustment | null {
  if (!adj || typeof adj !== "object") return null;
  const a = adj as Record<string, unknown>;
  const start = a.start;
  const duration = a.duration;
  if (!isFiniteNum(start) || start < 0) return null;
  if (!isFiniteNum(duration) || duration < 0) return null;
  const dur = Math.max(MIN_ADJUSTMENT_DURATION, duration);
  const fx = sanitizeFx(a.fx);
  const keysRaw = a.keys;
  const keysList: AdjustKey[] = Array.isArray(keysRaw)
    ? keysRaw
        .map((k) => sanitizeAdjustKey(k, dur))
        .filter((k): k is AdjustKey => k !== null)
    : [];
  return {
    id:
      typeof a.id === "string" && a.id.length > 0
        ? (a.id as string)
        : crypto.randomUUID(),
    trackId:
      typeof a.trackId === "string" && a.trackId.length > 0
        ? (a.trackId as string)
        : "V2",
    start,
    duration: dur,
    enabled: typeof a.enabled === "boolean" ? a.enabled : true,
    name: typeof a.name === "string" ? a.name : "Adjustment layer",
    opacity: isFiniteNum(a.opacity) ? Math.max(0, Math.min(1, a.opacity)) : 1,
    blend:
      typeof a.blend === "string" && KNOWN_BLENDS.has(a.blend)
        ? (a.blend as Adjustment["blend"])
        : "normal",
    mask: sanitizeMask(a.mask),
    fx,
    keys: keysList.length === 0 ? undefined : keysList,
  };
}
