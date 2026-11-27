/**
 * Clip FX keyframes — animate any grade parameter (brightness, contrast,
 * saturation, blur, temperature, tint, highlights, shadows, vignette,
 * sharpen) over a segment's local (output) time. Mirrors the transform-
 * keyframe engine: linear between keys, smoothstep ease by default.
 */
import type { Fx } from "../store/editorStore";
import { DEFAULT_FX, type Easing } from "../store/editorStore";

export type FxKey = {
  t: number;
  fx: Partial<Fx>;
  ease?: Easing;
};

const NUMERIC = [
  "brightness",
  "contrast",
  "saturation",
  "blur",
  "temperature",
  "tint",
  "highlights",
  "shadows",
  "vignette",
  "sharpen",
] as const;

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smooth = (p: number) => p * p * (3 - 2 * p);

/** Full Fx pose at a key (merged over the segment's static base). */
const pose = (base: Fx, k: FxKey | undefined): Fx => ({
  ...base,
  ...(k?.fx ?? {}),
});

/** Resolved grade at local output-seconds. */
export function resolveFxAt(
  base: Fx | undefined,
  keys: FxKey[] | undefined,
  localT: number
): Fx {
  const b: Fx = { ...DEFAULT_FX, ...base };
  if (!keys || keys.length === 0) return b;
  const sorted = [...keys].sort((x, y) => x.t - y.t);
  if (sorted.length === 1 || localT <= sorted[0].t)
    return pose(b, sorted[0]);
  const last = sorted[sorted.length - 1];
  if (localT >= last.t) return pose(b, last);
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const c = sorted[i + 1];
    if (localT >= a.t && localT <= c.t) {
      let p = (localT - a.t) / Math.max(1e-6, c.t - a.t);
      if ((a.ease ?? "ease") === "ease") p = smooth(p);
      const pa = pose(b, a);
      const pc = pose(b, c);
      const out: Fx = { ...b };
      for (const k of NUMERIC) {
        out[k] = lerp(pa[k] ?? DEFAULT_FX[k] ?? 0, pc[k] ?? DEFAULT_FX[k] ?? 0, p);
      }
      return out;
    }
  }
  return pose(b, last);
}

/** Split FX keyframes at a local-time cut, mirroring splitXf for transforms. */
export function splitFxKeys(
  keys: FxKey[] | undefined,
  cutLocal: number,
  base: Fx | undefined
): [FxKey[] | undefined, FxKey[] | undefined] {
  if (!keys || keys.length === 0) return [keys, keys];
  const boundary: FxKey = {
    t: cutLocal,
    fx: resolveFxAt(base, keys, cutLocal),
    ease: "ease",
  };
  const left: FxKey[] = [
    ...keys.filter((k) => k.t < cutLocal - 0.01),
    { ...boundary },
  ];
  const right: FxKey[] = [
    { ...boundary, t: 0 },
    ...keys
      .filter((k) => k.t > cutLocal + 0.01)
      .map((k) => ({ ...k, t: k.t - cutLocal })),
  ];
  return [left, right];
}
