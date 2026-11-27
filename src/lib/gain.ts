/** Volume automation: keyframed gain over an audio item's local time. */

export type GainKey = { t: number; gain: number };

export const resolveGainAt = (keys: GainKey[] | undefined, localT: number): number => {
  if (!keys || keys.length === 0) return 1;
  const sorted = [...keys].sort((x, y) => x.t - y.t);
  if (localT <= sorted[0].t) return sorted[0].gain;
  const last = sorted[sorted.length - 1];
  if (localT >= last.t) return last.gain;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localT >= a.t && localT <= b.t) {
      let p = (localT - a.t) / Math.max(1e-6, b.t - a.t);
      p = p * p * (3 - 2 * p); // smoothstep
      return a.gain + (b.gain - a.gain) * p;
    }
  }
  return 1;
};

/** Sample an automation curve — used for drawing the lane overlay. */
export function sampleGainCurve(
  keys: GainKey[] | undefined,
  duration: number,
  samples = 48
): { t: number; gain: number }[] {
  const out: { t: number; gain: number }[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * Math.max(0.001, duration);
    out.push({ t, gain: resolveGainAt(keys, t) });
  }
  return out;
}
