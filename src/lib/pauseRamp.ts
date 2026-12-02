/**
 * Speed ramp for pauses: instead of deleting a silent gap (which loses the
 * breath, the room and the beat), the clip flies through it and comes back to
 * normal speed the moment somebody talks again. The result is a speed curve on
 * one untouched segment — automation, looks and transitions all stay intact.
 */
import type { SpeedKey } from "../store/editorStore";
import { durationOf, normalizeKeys } from "./speed";

/** Gaps shorter than this are not worth a ramp. */
export const MIN_RAMP_GAP = 0.12;
/** The ramp back into speech is short but never instant. */
const EDGE_PAD = 0.03;

export type PauseRampOptions = {
  /** Source seconds this segment covers. */
  start: number;
  end: number;
  /** Silent runs in source seconds (see lib/silenceRuns). */
  runs: { start: number; end: number }[];
  /** Speed the speech already plays at (1 when untouched). */
  base?: number;
  /** Speed to use inside the pauses. */
  fast?: number;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Builds the speed keys for one segment. Returns null when nothing would
 * change (no gaps, or the gap is already playing fast).
 */
export function pauseRampKeys(opts: PauseRampOptions): SpeedKey[] | null {
  const srcDur = opts.end - opts.start;
  if (!(srcDur > 0.05)) return null;
  const base = clamp(opts.base ?? 1, 0.0625, 16);
  const fast = clamp(opts.fast ?? 4, base, 16);
  if (fast <= base * 1.05) return null;

  const keys: SpeedKey[] = [];
  // The step has to survive normalising (keys closer than 0.005 merge), so the
  // ramp into a pause is short in progress terms but never zero.
  const pad = clamp(EDGE_PAD / srcDur, 0.006, 0.1);
  const at = (src: number) => clamp((src - opts.start) / srcDur, 0, 1);

  for (const run of opts.runs) {
    const from = Math.max(run.start, opts.start);
    const to = Math.min(run.end, opts.end);
    if (!(to - from >= MIN_RAMP_GAP)) continue;
    keys.push({ p: at(from) - pad, v: base });
    keys.push({ p: at(from), v: fast });
    keys.push({ p: at(to), v: fast });
    keys.push({ p: at(to) + pad, v: base });
  }
  if (keys.length === 0) return null;

  // Both ends hold the speech speed: normalising otherwise stretches the first
  // key back to p=0 and the ramps would smear across the whole clip.
  keys.push({ p: 0, v: base });
  keys.push({ p: 1, v: base });
  keys.sort((a, b) => a.p - b.p);
  const clean = normalizeKeys(keys);
  if (!clean) return null;
  // Everything at the same speed is just the plain segment again.
  if (clean.every((k) => Math.abs(k.v - clean[0].v) < 0.001)) return null;
  return clean;
}

/** Output seconds a segment takes with these keys, for the "saved" figure. */
export function rampedDuration(
  start: number,
  end: number,
  keys: SpeedKey[] | null,
  base = 1
): number {
  return durationOf(Math.max(0, end - start), normalizeKeys(keys), base);
}
