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

/**
 * A custom easing curve, the same four numbers CSS calls `cubic-bezier()`:
 * two control points between (0,0) and (1,1). `y` may leave 0 – 1, which is
 * what makes a real overshoot possible.
 */
export type Bezier = [number, number, number, number];

const A = (a1: number, a2: number) => 1 - 3 * a2 + 3 * a1;
const Bq = (a1: number, a2: number) => 3 * a2 - 6 * a1;
const Cq = (a1: number) => 3 * a1;

const cubic = (t: number, a1: number, a2: number) =>
  ((A(a1, a2) * t + Bq(a1, a2)) * t + Cq(a1)) * t;
const cubicSlope = (t: number, a1: number, a2: number) =>
  3 * A(a1, a2) * t * t + 2 * Bq(a1, a2) * t + Cq(a1);

/** x is monotonic, so the curve can be inverted for a given progress. */
function solveT(x: number, x1: number, x2: number): number {
  let t = x;
  for (let i = 0; i < 8; i++) {
    const slope = cubicSlope(t, x1, x2);
    if (Math.abs(slope) < 1e-6) break;
    const err = cubic(t, x1, x2) - x;
    if (Math.abs(err) < 1e-6) return t;
    t -= err / slope;
  }
  let lo = 0;
  let hi = 1;
  t = Math.min(1, Math.max(0, t));
  for (let i = 0; i < 24; i++) {
    const v = cubic(t, x1, x2);
    if (Math.abs(v - x) < 1e-6) break;
    if (v < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return t;
}

/** Keeps a curve inside what the renderer can use; null when it is not usable. */
export function normalizeCurve(curve?: Bezier | null): Bezier | null {
  if (!curve || curve.length !== 4) return null;
  const nums = curve.map((v) => Number(v));
  if (nums.some((v) => !Number.isFinite(v))) return null;
  const [x1, y1, x2, y2] = nums as Bezier;
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return [
    round(Math.min(1, Math.max(0, x1))),
    round(Math.min(2, Math.max(-1, y1))),
    round(Math.min(1, Math.max(0, x2))),
    round(Math.min(2, Math.max(-1, y2))),
  ];
}

/** Evaluates a cubic-bezier easing at progress `p`. */
export function bezierEase(p: number, curve: Bezier): number {
  const c = normalizeCurve(curve);
  if (!c) return Math.min(1, Math.max(0, p));
  const x = Math.min(1, Math.max(0, p));
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const [x1, y1, x2, y2] = c;
  // The identity curve needs no solving.
  if (x1 === y1 && x2 === y2) return x;
  const t = solveT(x, x1, x2);
  return cubic(t, y1, y2);
}

/** One entry point for both the named easings and a hand-made curve. */
export function easeWith(
  p: number,
  ease: Easing = "ease",
  curve?: Bezier | null
): number {
  return curve ? bezierEase(p, curve) : easeValue(p, ease);
}

export const BEZIER_PRESETS: {
  id: string;
  label: string;
  labelTe: string;
  curve: Bezier;
}[] = [
  { id: "smooth", label: "Smooth", labelTe: "స్మూత్", curve: [0.42, 0, 0.58, 1] },
  { id: "out", label: "Snap out", labelTe: "స్నాప్ అవుట్", curve: [0.16, 1, 0.3, 1] },
  { id: "in", label: "Snap in", labelTe: "స్నాప్ ఇన్", curve: [0.7, 0, 0.84, 0] },
  { id: "back", label: "Overshoot", labelTe: "ఓవర్‌షూట్", curve: [0.34, 1.56, 0.64, 1] },
];
