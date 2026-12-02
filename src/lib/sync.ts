/**
 * Multicam audio sync.
 *
 * Two cameras record the same scene with different clocks. We compare loudness
 * envelopes (cheap, robust to codec colouration) rather than raw samples, and
 * slide one past the other to find the offset where the sound lines up.
 */

/** Peak envelope of mono samples, one value per `hop` seconds. */
export function envelope(
  samples: Float32Array,
  sampleRate: number,
  hop = 0.02
): Float32Array {
  const step = Math.max(1, Math.round(hop * sampleRate));
  const out = new Float32Array(Math.max(1, Math.ceil(samples.length / step)));
  for (let i = 0, f = 0; i < samples.length; i += step, f++) {
    let peak = 0;
    for (let j = i; j < Math.min(samples.length, i + step); j++) {
      const v = Math.abs(samples[j] ?? 0);
      if (v > peak) peak = v;
    }
    out[f] = peak;
  }
  return out;
}

const mean = (a: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] ?? 0;
  return a.length ? s / a.length : 0;
};

/**
 * Correlation of `ref` with `other` for every shift in `±maxLag` frames.
 * A shift `s` compares ref[i] with other[i + s]; the returned `lag` is the
 * shift with the best score, so when `other` is delayed version of `ref` the
 * lag is positive.
 */
export function bestOffset(
  ref: Float32Array,
  other: Float32Array,
  maxLag: number
): { lag: number; score: number } {
  const n = Math.min(ref.length, other.length);
  if (n < 4) return { lag: 0, score: 0 };
  const mRef = mean(ref);
  const mOther = mean(other);
  let best = { lag: 0, score: -Infinity };
  const lagMax = Math.max(1, Math.min(maxLag, n - 2));
  for (let lag = -lagMax; lag <= lagMax; lag++) {
    const from = Math.max(0, -lag);
    const to = Math.min(n, n - lag);
    let num = 0;
    let da = 0;
    let db = 0;
    let count = 0;
    for (let i = from; i < to; i++) {
      const a = (ref[i] ?? 0) - mRef;
      const b = (other[i + lag] ?? 0) - mOther;
      num += a * b;
      da += a * a;
      db += b * b;
      count++;
    }
    if (count < 4) continue;
    const den = Math.sqrt(da * db);
    const score = den < 1e-9 ? 0 : num / den;
    // Prefer smaller shifts when the scores are close, so a flat signal does
    // not report an arbitrary offset.
    const penalised = score - Math.abs(lag) * 1e-6;
    if (penalised > best.score) best = { lag, score };
  }
  return best;
}

/**
 * Offset in seconds to add to a clip so its audio lines up with `ref`:
 * positive means start the clip earlier in its own file.
 */
export function syncOffsetSeconds(
  ref: Float32Array,
  other: Float32Array,
  hop: number,
  maxLagFrames: number,
  minScore = 0.35
): { offset: number; score: number } | null {
  const { lag, score } = bestOffset(ref, other, maxLagFrames);
  if (score < minScore) return null;
  return { offset: lag * hop, score };
}
