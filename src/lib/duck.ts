export type Envelope = { values: Float32Array; hop: number };

export type DuckOptions = {
  /** RMS above which we treat the frame as speech. */
  threshold?: number;
  /** Music gain while speech is present (0 – 1). */
  target?: number;
  /** Seconds to fade down. */
  attack?: number;
  /** Seconds to fade back up. */
  release?: number;
};

const DEFAULTS: Required<DuckOptions> = {
  threshold: 0.014,
  target: 0.28,
  attack: 0.12,
  release: 0.4,
};

/** One gain value per envelope frame (1 = no ducking). */
export function buildDuckCurve(
  env: Envelope,
  opts: DuckOptions = {}
): Float32Array {
  const o = { ...DEFAULTS, ...opts };
  const n = env.values.length;
  const out = new Float32Array(n);
  const attackStep = env.hop / Math.max(0.01, o.attack);
  const releaseStep = env.hop / Math.max(0.01, o.release);
  let gain = 1;
  for (let i = 0; i < n; i++) {
    const speech = env.values[i] >= o.threshold;
    const want = speech ? o.target : 1;
    if (want < gain) gain = Math.max(want, gain - attackStep);
    else gain = Math.min(want, gain + releaseStep);
    out[i] = gain;
  }
  return out;
}

/** Gain at an output time from a precomputed curve. */
export function duckAt(
  curve: Float32Array,
  hop: number,
  t: number
): number {
  if (curve.length === 0) return 1;
  const i = Math.max(0, Math.min(curve.length - 1, Math.floor(t / hop)));
  return curve[i];
}

/** Resamples the curve for `setValueCurveAtTime` on a range. */
export function curveForRange(
  curve: Float32Array,
  hop: number,
  start: number,
  duration: number,
  points = 96
): Float32Array {
  const out = new Float32Array(Math.max(2, points));
  const span = Math.max(0.01, duration);
  for (let i = 0; i < out.length; i++) {
    const t = start + (span * i) / (out.length - 1);
    out[i] = duckAt(curve, hop, t);
  }
  return out;
}

/** "Voice enhance": a gentle presence lift curve for biquad filters. */
export const VOICE_EQ = {
  highpass: 90,
  presence: 2600,
  presenceGain: 3.5,
  deess: 6500,
} as const;
