/**
 * Speed ramps — ease curves applied over a segment's normalized progress.
 * The relative speed f(p) is normalized so its mean over [0,1] is exactly 1;
 * that guarantees the ramped clip still consumes its FULL source range over
 * its (unchanged) output duration.
 *
 * f(p): relative speed (output seconds per source second ratio)
 * F(p): cumulative fraction of the source range consumed by progress p
 */

export type SpeedRamp = "in" | "out" | "punch";

export const SPEED_RAMPS: { id: SpeedRamp; label: string }[] = [
  { id: "in", label: "Ramp in (slow → fast)" },
  { id: "out", label: "Ramp out (fast → slow)" },
  { id: "punch", label: "Slow-mo punch (slow middle)" },
];

/** Raw (unnormalized) curve shape, mean ≈ 1 by construction. */
function raw(kind: SpeedRamp, p: number): number {
  switch (kind) {
    case "in":
      return 0.4 + 1.2 * p; // 0.4 → 1.6 (mean 1)
    case "out":
      return 1.6 - 1.2 * p; // 1.6 → 0.4 (mean 1)
    case "punch":
      return 1 - 0.65 * Math.pow(Math.sin(Math.PI * p), 2); // dips to 0.35
  }
}

const MEAN: Record<SpeedRamp, number> = (() => {
  const m = {} as Record<SpeedRamp, number>;
  for (const kind of ["in", "out", "punch"] as SpeedRamp[]) {
    // Mean of the raw curve (numeric, shared by f and F).
    let sum = 0;
    const N = 512;
    for (let i = 0; i < N; i++) sum += raw(kind, (i + 0.5) / N);
    m[kind] = sum / N;
  }
  return m;
})();

/** Relative speed at progress p (mean-normalized). */
export function rampFactor(kind: SpeedRamp, p: number): number {
  const q = Math.min(1, Math.max(0, p));
  return raw(kind, q) / MEAN[kind];
}

const F_CACHE = new Map<SpeedRamp, Float64Array>();
const F_STEPS = 256;

function fTable(kind: SpeedRamp): Float64Array {
  const cached = F_CACHE.get(kind);
  if (cached) return cached;
  const table = new Float64Array(F_STEPS + 1);
  let acc = 0;
  for (let i = 0; i < F_STEPS; i++) {
    const p0 = i / F_STEPS;
    const p1 = (i + 1) / F_STEPS;
    acc += ((rampFactor(kind, p0) + rampFactor(kind, p1)) / 2) * (1 / F_STEPS);
    table[i + 1] = acc;
  }
  F_CACHE.set(kind, table);
  return table;
}

/** Fraction of the source range consumed by progress p ∈ [0,1]. */
export function rampProgress(kind: SpeedRamp, p: number): number {
  const q = Math.min(1, Math.max(0, p));
  const table = fTable(kind);
  const pos = q * F_STEPS;
  const i = Math.min(F_STEPS - 1, Math.floor(pos));
  const f = pos - i;
  const total = table[F_STEPS];
  return (table[i] * (1 - f) + table[i + 1] * f) / total;
}

/**
 * Source time for a segment played from `srcStart` to `srcEnd`, at output
 * progress p ∈ [0,1]. Constant-speed segments just map linearly.
 */
export function rampSourceTime(
  kind: SpeedRamp | undefined,
  p: number,
  srcStart: number,
  srcEnd: number
): number {
  const q = Math.min(1, Math.max(0, p));
  if (!kind) return srcStart + (srcEnd - srcStart) * q;
  return srcStart + (srcEnd - srcStart) * rampProgress(kind, q);
}

/** Playback rate multiplier at progress p (multiply by base speed). */
export function rampRate(kind: SpeedRamp | undefined, p: number): number {
  if (!kind) return 1;
  return rampFactor(kind, p);
}
