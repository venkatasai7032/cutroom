/**
 * Builds a volume line for a music track from the speech envelope of the main
 * track: full level in the gaps, dipped while someone is talking, with a short
 * attack and release so the dip never sounds like a switch. The result is a
 * normal volume line, so it can be edited by hand afterwards.
 */
import { MAX_VOLUME_KEYS, type VolumeKey } from "./volumeCurve.ts";

export type DuckLineOptions = {
  /** How far the music drops under speech (0 - 1). */
  depth?: number;
  /** Fraction of the loudest speech that counts as talking. */
  threshold?: number;
  /** Seconds the dip takes to come in / go out. */
  attack?: number;
  release?: number;
  /** Seconds between samples before simplifying. */
  step?: number;
};

const DEFAULTS = { depth: 0.55, threshold: 0.18, attack: 0.18, release: 0.35, step: 0.1 };

/** Average speech energy for a window of the timeline. */
function windowEnergy(
  env: Float32Array,
  hop: number,
  from: number,
  to: number
): number {
  const a = Math.max(0, Math.floor(from / hop));
  const b = Math.min(env.length - 1, Math.ceil(to / hop));
  if (b < a) return 0;
  let sum = 0;
  let n = 0;
  for (let i = a; i <= b; i++) {
    sum += env[i];
    n++;
  }
  return n > 0 ? sum / n : 0;
}

export function duckLine(
  env: Float32Array,
  hop: number,
  start: number,
  duration: number,
  opts: DuckLineOptions = {}
): VolumeKey[] {
  const { depth, threshold, attack, release, step } = { ...DEFAULTS, ...opts };
  if (env.length === 0 || hop <= 0 || duration <= 0.05) return [];
  const n = Math.max(2, Math.min(600, Math.ceil(duration / step)));
  const dt = duration / n;

  // 1. Speech energy per slice, normalised to the loudest moment in the item.
  const raw = new Array<number>(n);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = start + i * dt;
    const e = windowEnergy(env, hop, t, t + dt);
    raw[i] = e;
    peak = Math.max(peak, e);
  }
  if (peak <= 1e-6) return [];
  const talking = raw.map((e) => e / peak >= threshold);

  // 2. Target gain per slice.
  const target = talking.map((on) => (on ? 1 - depth : 1));

  // 3. Smoothed with separate attack and release.
  const smoothed = new Array<number>(n);
  let current = 1;
  for (let i = 0; i < n; i++) {
    const goal = target[i];
    const rate = goal < current ? dt / Math.max(0.01, attack) : dt / Math.max(0.01, release);
    const k = Math.min(1, rate);
    current += (goal - current) * k;
    smoothed[i] = current;
  }

  // 4. Keep the shape but stay inside the point budget.
  const keep = Math.max(2, Math.min(n, MAX_VOLUME_KEYS));
  const stride = Math.max(1, Math.ceil(n / keep));
  const keys: VolumeKey[] = [];
  for (let i = 0; i < n; i += stride) {
    keys.push({
      u: Math.round(((i * dt) / duration) * 1000) / 1000,
      gain: Math.round(smoothed[i] * 1000) / 1000,
    });
  }
  const last = keys[keys.length - 1];
  if (!last || last.u < 0.999) {
    keys.push({ u: 1, gain: Math.round(smoothed[n - 1] * 1000) / 1000 });
  }
  return keys.slice(0, MAX_VOLUME_KEYS);
}
