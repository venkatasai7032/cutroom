/**
 * Nudging every cut into the nearest pause: an automatic edit (silence removal,
 * beat cuts, multicam) lands wherever the maths says, which often slices the
 * first consonant or the tail of a word. This looks at the on-device speech
 * envelope around each cut and moves it to the quietest nearby moment, as long
 * as that moment is clearly quieter — otherwise the cut stays put.
 */
import type { Segment } from "../store/editorStore";

export type SnapOptions = {
  /** How far a cut may travel, in output seconds. */
  radius?: number;
  /** Smallest gap left between two cuts. */
  minGap?: number;
  /** The pause must be at most this fraction of the energy at the cut. */
  minDrop?: number;
  /** Segments shorter than this are never trimmed further. */
  minSeg?: number;
};

export const SNAP_DEFAULTS = { radius: 0.16, minGap: 0.24, minDrop: 0.55, minSeg: 0.12 };

/** Output time of every internal cut (segment boundaries, 0 and the end excluded). */
export function boundaryTimes(
  timeline: Pick<Segment, "start" | "end" | "speed">[]
): number[] {
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < timeline.length - 1; i++) {
    acc += Math.max(0, (timeline[i].end - timeline[i].start) / (timeline[i].speed ?? 1));
    out.push(acc);
  }
  return out;
}

export function energyAt(env: Float32Array, hop: number, t: number): number {
  if (env.length === 0 || hop <= 0) return 0;
  const i = Math.round(t / hop);
  if (i < 0) return env[0] ?? 0;
  if (i >= env.length) return env[env.length - 1] ?? 0;
  return env[i];
}

export type SnapMove = { from: number; to: number };

/**
 * Moves one cut to the quietest frame within `radius`. A move only happens when
 * that frame is clearly quieter than the cut itself, so speech is never cut
 * into just because the maths liked another spot.
 */
export function snapToQuiet(
  t: number,
  env: Float32Array,
  hop: number,
  opts: SnapOptions = {}
): number {
  const { radius, minDrop } = { ...SNAP_DEFAULTS, ...opts };
  if (env.length === 0 || hop <= 0) return t;
  const here = energyAt(env, hop, t);
  const lo = Math.max(0, Math.floor((t - radius) / hop));
  const hi = Math.min(env.length - 1, Math.ceil((t + radius) / hop));
  let best = -1;
  let bestValue = Infinity;
  for (let i = lo; i <= hi; i++) {
    const v = env[i];
    // Ties go to the frame closest to the original cut.
    if (
      v < bestValue - 1e-9 ||
      (Math.abs(v - bestValue) <= 1e-9 &&
        best >= 0 &&
        Math.abs(i * hop - t) < Math.abs(best * hop - t))
    ) {
      best = i;
      bestValue = v;
    }
  }
  if (best < 0) return t;
  if (here <= 1e-6 ? true : bestValue > here * minDrop) return t;
  return Number((best * hop).toFixed(3));
}

/** Plans every cut in one pass, keeping the order and a minimum gap. */
export function planSnaps(
  cuts: number[],
  env: Float32Array,
  hop: number,
  opts: SnapOptions = {}
): SnapMove[] {
  const { minGap } = { ...SNAP_DEFAULTS, ...opts };
  const targets = cuts.map((t) => snapToQuiet(t, env, hop, opts));
  const out: SnapMove[] = [];
  for (let i = 0; i < cuts.length; i++) {
    const low = i === 0 ? -Infinity : out[i - 1].to + minGap;
    const high = i === cuts.length - 1 ? Infinity : cuts[i + 1] - minGap;
    let to = targets[i];
    if (low > high) to = cuts[i];
    else to = Math.min(high, Math.max(low, to));
    out.push({ from: cuts[i], to });
  }
  return out;
}

/**
 * Applies planned moves to the timeline: the clip before the cut grows by the
 * same number of source seconds the next clip gives up. Anything that would run
 * past the end of the media, or leave a clip too short, is clamped.
 */
export function applySnaps(
  timeline: Segment[],
  clips: { id: string; duration: number }[],
  moves: SnapMove[],
  minSeg = SNAP_DEFAULTS.minSeg
): Segment[] {
  let out = timeline.slice();
  const dur = (s: Segment) => Math.max(0, (s.end - s.start) / (s.speed ?? 1));
  for (const move of moves) {
    const delta = move.to - move.from;
    if (Math.abs(delta) < 0.001) continue;
    // Find the boundary that currently sits at `move.from`.
    let acc = 0;
    let index = -1;
    for (let i = 0; i < out.length - 1; i++) {
      acc += dur(out[i]);
      if (Math.abs(acc - move.from) < 0.004) {
        index = i;
        break;
      }
    }
    if (index < 0) continue;
    const prev = out[index];
    const next = out[index + 1];
    const prevRate = prev.speed ?? 1;
    const nextRate = next.speed ?? 1;
    const prevClip = clips.find((c) => c.id === prev.clipId);
    const prevRoom = prevClip ? (prevClip.duration - prev.end) / prevRate : delta;
    const nextRoom = next.start / nextRate;
    let d = delta;
    d = Math.max(-nextRoom, Math.min(prevRoom, d));
    d = Math.max(-(dur(prev) - minSeg), Math.min(dur(next) - minSeg, d));
    if (Math.abs(d) < 0.001) continue;
    const round = (v: number) => Math.round(v * 1000) / 1000;
    out = out.map((seg, i) => {
      if (i === index) return { ...seg, end: round(seg.end + d * prevRate) };
      if (i === index + 1) return { ...seg, start: round(seg.start + d * nextRate) };
      return seg;
    });
  }
  return out;
}
