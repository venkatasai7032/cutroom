import type { SpeedKey } from "../store/editorStore";

/** The part of a segment the time maths needs. */
export type TimeSeg = {
  start: number;
  end: number;
  speed?: number;
  speedKeys?: SpeedKey[];
};

/**
 * Speed curves ("speed ramps").
 *
 * A segment can carry a list of keys `{ p, v }` where `p` is the progress
 * through the *source* clip (0 - 1) and `v` is the playback speed at that
 * point. The output duration is the integral of `srcDur / v(p)` over p.
 *
 * We build a small lookup table (LUT) per curve so both directions
 * (output time ⇄ source time) are O(log n) and cached.
 */

export type { SpeedKey };

export const MIN_SPEED = 0.0625;
export const MAX_SPEED = 16;

export type SpeedEase = "linear" | "smooth" | "in" | "out";

/** Easing between two speed keys — the "bezier handles" of a speed ramp. */
export function easeFactor(t: number, ease?: SpeedEase): number {
  const x = clamp(t, 0, 1);
  switch (ease) {
    case "linear":
      return x;
    case "in":
      return x * x;
    case "out":
      return 1 - (1 - x) * (1 - x);
    case "smooth":
    default:
      return x * x * (3 - 2 * x);
  }
}

const SAMPLES = 129;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function normalizeKeys(
  keys?: SpeedKey[] | null
): SpeedKey[] | null {
  if (!keys || keys.length < 2) return null;
  const sorted = keys
    .map((k) => ({
      p: clamp(Number.isFinite(k.p) ? k.p : 0, 0, 1),
      v: clamp(Number.isFinite(k.v) ? k.v : 1, MIN_SPEED, MAX_SPEED),
      ease: k.ease,
    }))
    .sort((a, b) => a.p - b.p);
  const out: SpeedKey[] = [];
  for (const k of sorted) {
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev.p - k.p) < 0.005) out[out.length - 1] = k;
    else out.push(k);
  }
  if (out.length < 2) return null;
  if (out[0].p > 0.0001) out.unshift({ p: 0, v: out[0].v });
  else out[0] = { p: 0, v: out[0].v };
  const last = out[out.length - 1];
  if (last.p < 0.9999) out.push({ p: 1, v: last.v });
  else out[out.length - 1] = { p: 1, v: last.v };
  return out;
}

export function speedAt(keys: SpeedKey[], p: number): number {
  if (keys.length === 0) return 1;
  if (p <= keys[0].p) return keys[0].v;
  const last = keys[keys.length - 1];
  if (p >= last.p) return last.v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (p >= a.p && p <= b.p) {
      const f = easeFactor((p - a.p) / Math.max(1e-9, b.p - a.p), a.ease);
      return a.v + (b.v - a.v) * f;
    }
  }
  return last.v;
}

export type SpeedCurve = {
  keys: SpeedKey[];
  p: Float32Array;
  t: Float32Array;
  total: number;
  srcDur: number;
};

const cache = new Map<string, SpeedCurve>();

function curveKey(keys: SpeedKey[], srcDur: number): string {
  return `${srcDur.toFixed(4)}|${keys
    .map((k) => `${k.p.toFixed(4)}@${k.v.toFixed(4)}`)
    .join(",")}`;
}

export function getCurve(keys: SpeedKey[], srcDur: number): SpeedCurve {
  const key = curveKey(keys, srcDur);
  const hit = cache.get(key);
  if (hit) return hit;

  const p = new Float32Array(SAMPLES);
  const t = new Float32Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    p[i] = i / (SAMPLES - 1);
  }
  t[0] = 0;
  const dp = 1 / (SAMPLES - 1);
  for (let i = 1; i < SAMPLES; i++) {
    const v0 = speedAt(keys, p[i - 1]);
    const v1 = speedAt(keys, p[i]);
    t[i] =
      t[i - 1] +
      0.5 * (srcDur / Math.max(MIN_SPEED, v0) + srcDur / Math.max(MIN_SPEED, v1)) * dp;
  }
  const curve: SpeedCurve = { keys, p, t, total: t[SAMPLES - 1], srcDur };
  if (cache.size > 400) cache.clear();
  cache.set(key, curve);
  return curve;
}

export function sourceProgressAt(curve: SpeedCurve, outT: number): number {
  if (outT <= 0) return 0;
  if (outT >= curve.total) return 1;
  let lo = 0;
  let hi = SAMPLES - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (curve.t[mid] <= outT) lo = mid;
    else hi = mid;
  }
  const span = Math.max(1e-9, curve.t[hi] - curve.t[lo]);
  const f = (outT - curve.t[lo]) / span;
  return curve.p[lo] + (curve.p[hi] - curve.p[lo]) * f;
}

export function outputAtSourceProgress(curve: SpeedCurve, p: number): number {
  const x = clamp(p, 0, 1) * (SAMPLES - 1);
  const i = Math.min(SAMPLES - 2, Math.floor(x));
  const f = x - i;
  return curve.t[i] + (curve.t[i + 1] - curve.t[i]) * f;
}

/** Output (timeline) duration of a source span. */
export function durationOf(
  srcDur: number,
  keys: SpeedKey[] | null,
  base = 1
): number {
  if (!keys) return srcDur / clamp(base, MIN_SPEED, MAX_SPEED);
  return getCurve(keys, Math.max(0.0001, srcDur)).total;
}

/** Source time (seconds inside the clip) at `localOut` seconds of the segment. */
export function sourceTimeAt(seg: TimeSeg, localOut: number): number {
  const srcDur = seg.end - seg.start;
  const keys = normalizeKeys(seg.speedKeys);
  if (!keys) return seg.start + localOut * (seg.speed ?? 1);
  const curve = getCurve(keys, Math.max(0.0001, srcDur));
  const p = sourceProgressAt(curve, clamp(localOut, 0, curve.total));
  return seg.start + p * srcDur;
}

/** Local output time where a given source time sits. */
export function outputLocalAtSource(seg: TimeSeg, srcTime: number): number {
  const srcDur = seg.end - seg.start;
  const keys = normalizeKeys(seg.speedKeys);
  const local = clamp(srcTime - seg.start, 0, srcDur);
  if (!keys) return local / (seg.speed ?? 1);
  const curve = getCurve(keys, Math.max(0.0001, srcDur));
  return outputAtSourceProgress(curve, local / srcDur);
}

/** Instantaneous speed at a source time. */
export function speedAtSource(seg: TimeSeg, srcTime: number): number {
  const srcDur = seg.end - seg.start;
  const keys = normalizeKeys(seg.speedKeys);
  if (!keys) return seg.speed ?? 1;
  return speedAt(keys, clamp((srcTime - seg.start) / srcDur, 0, 1));
}

/** Average speed over the whole segment (used for audio-only approximations). */
export function averageSpeed(seg: TimeSeg): number {
  const srcDur = seg.end - seg.start;
  const out = durationOf(srcDur, normalizeKeys(seg.speedKeys), seg.speed ?? 1);
  return srcDur / Math.max(0.0001, out);
}

/** Samples a curve between two progress values, keeping its exact shape. */
function resample(keys: SpeedKey[], from: number, to: number): SpeedKey[] {
  const span = to - from;
  const steps = Math.max(4, Math.min(16, Math.ceil(span * 8)));
  const out: SpeedKey[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = from + (span * i) / steps;
    out.push({
      p: i / steps,
      v: speedAt(keys, p),
      ease: keys[Math.min(keys.length - 1, Math.floor(p * (keys.length - 1)))].ease,
    });
  }
  return out;
}

/** Splits a curve at a source progress, returning curves for both sides. */
export function splitSpeedKeys(
  keys: SpeedKey[] | null,
  atP: number
): [SpeedKey[] | undefined, SpeedKey[] | undefined] {
  if (!keys) return [undefined, undefined];
  const p = clamp(atP, 0.001, 0.999);
  return [resample(keys, 0, p), resample(keys, p, 1)];
}

/** Extracts the part of a curve between two source progress values. */
export function sliceSpeedKeys(
  keys: SpeedKey[] | null,
  p0: number,
  p1: number
): SpeedKey[] | undefined {
  if (!keys) return undefined;
  const a = clamp(p0, 0, 1);
  const b = clamp(p1, 0, 1);
  if (b - a < 0.002) return undefined;
  return resample(keys, a, b);
}

export const SPEED_PRESETS: { id: string; label: string; keys: SpeedKey[] }[] = [
  { id: "off", label: "Constant", keys: [] },
  {
    id: "ramp-up",
    label: "Ramp up",
    keys: [
      { p: 0, v: 0.4 },
      { p: 1, v: 2 },
    ],
  },
  {
    id: "ramp-down",
    label: "Ramp down",
    keys: [
      { p: 0, v: 2 },
      { p: 1, v: 0.4 },
    ],
  },
  {
    id: "slow-mid",
    label: "Slow middle",
    keys: [
      { p: 0, v: 1.6 },
      { p: 0.5, v: 0.35 },
      { p: 1, v: 1.6 },
    ],
  },
  {
    id: "punch",
    label: "Punch",
    keys: [
      { p: 0, v: 1 },
      { p: 0.35, v: 3 },
      { p: 0.55, v: 0.35 },
      { p: 1, v: 1 },
    ],
  },
  {
    id: "freeze-then-go",
    label: "Hold then go",
    keys: [
      { p: 0, v: 0.08 },
      { p: 0.25, v: 0.08 },
      { p: 1, v: 1.6 },
    ],
  },
];
