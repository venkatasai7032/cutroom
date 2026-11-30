/**
 * Beat-matched speed ramps.
 *
 * Given the source length of a clip and how long you want it to play, this
 * solves for a speed that hits the target exactly: the clip eases from normal
 * speed to the solved speed over the first `rampIn` fraction, so the cut lands
 * on the beat instead of a fraction of a second early.
 */
import { durationOf, normalizeKeys, type SpeedKey } from "./speed";

/** Output duration of a candidate ramp, using the same maths as playback. */
export function rampDuration(
  srcDur: number,
  keys: SpeedKey[] | null,
  base = 1
): number {
  return durationOf(srcDur, normalizeKeys(keys), base);
}

/**
 * Builds a speed ramp that makes `srcDur` seconds of source play in
 * `targetOut` seconds. Returns `null` when the target is impossible (the
 * resulting speed would leave the 0.0625x - 16x range).
 */
export function beatRamp(
  srcDur: number,
  targetOut: number,
  opts: { min?: number; max?: number; rampIn?: number } = {}
): SpeedKey[] | null {
  const min = opts.min ?? 0.25;
  const max = opts.max ?? 8;
  const rampIn = Math.max(0.05, Math.min(0.6, opts.rampIn ?? 0.25));
  if (!(srcDur > 0.05) || !(targetOut > 0.05)) return null;

  const build = (speed: number): SpeedKey[] => [
    { p: 0, v: 1, ease: "smooth" },
    { p: rampIn, v: speed },
    { p: 1, v: speed },
  ];

  const at = (speed: number) => durationOf(srcDur, normalizeKeys(build(speed)), 1);
  let lo = min;
  let hi = max;
  // Duration falls as speed rises, so a plain bisection lands on the answer.
  if (at(lo) < targetOut || at(hi) > targetOut) return null;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) > targetOut) lo = mid;
    else hi = mid;
  }
  const speed = Math.round(((lo + hi) / 2) * 1000) / 1000;
  const keys = build(speed);
  return Math.abs(at(speed) - targetOut) / targetOut < 0.03 ? keys : null;
}

/** First beat strictly after `at`, or null when there is none nearby. */
export function nextBeat(
  beats: number[],
  at: number,
  maxAhead = 8
): number | null {
  let best: number | null = null;
  for (const b of beats) {
    if (b <= at + 1e-3) continue;
    if (b - at > maxAhead) continue;
    if (best === null || b < best) best = b;
  }
  return best;
}

/**
 * The ramp for a clip that starts at `startOut` output seconds: play it until
 * the next beat. Returns null when there are no beats or the beat is too close.
 */
export function beatRampFor(
  srcDur: number,
  startOut: number,
  beats: number[],
  opts: { min?: number; max?: number; rampIn?: number } = {}
): { keys: SpeedKey[]; target: number } | null {
  const beat = nextBeat(beats, startOut + 0.2);
  if (beat === null) return null;
  const target = beat - startOut;
  const keys = beatRamp(srcDur, target, opts);
  return keys ? { keys, target } : null;
}
