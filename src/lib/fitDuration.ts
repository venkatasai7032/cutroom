/**
 * Fitting an edit to a target length by changing playback speed instead of
 * cutting content: every clip speeds up (or slows down) by the same factor, so
 * a three-minute take becomes a sixty-second reel in one step. Clips that are
 * speed-ramped, reversed or silent keep their own timing out of the maths.
 */
import type { Segment } from "../store/editorStore";

export const MIN_FIT_SPEED = 0.25;
export const MAX_FIT_SPEED = 4;

export type FitPlan = {
  /** Speed to give every clip. */
  speed: number;
  /** Length the edit will have afterwards. */
  duration: number;
  /** True when the target needed more than the allowed speed range. */
  clamped: boolean;
};

const dur = (seg: Segment) => Math.max(0, (seg.end - seg.start) / (seg.speed ?? 1));

/** Total output length of the timeline. */
export function timelineLength(timeline: Segment[]): number {
  return timeline.reduce((a, seg) => a + dur(seg), 0);
}

/**
 * Speed factor that turns `current` into `target`, inside the allowed range.
 * `others` is the part of the timeline that will not be retimed (normally 0).
 */
export function fitSpeed(
  current: number,
  target: number,
  others = 0
): FitPlan {
  if (!(current > 0.01) || !(target > 0.01)) {
    return { speed: 1, duration: current, clamped: true };
  }
  const free = Math.max(0.01, target - others);
  const raw = current / free;
  const speed = Math.min(MAX_FIT_SPEED, Math.max(MIN_FIT_SPEED, raw));
  return {
    speed: Math.round(speed * 100) / 100,
    duration: Math.round((current / speed + others) * 100) / 100,
    clamped: Math.abs(speed - raw) > 0.001,
  };
}

/**
 * Plans a fit for the whole timeline, or for the picked clips when `ids` is
 * given (the rest of the edit keeps its speed).
 */
export function planFit(
  timeline: Segment[],
  target: number,
  ids?: string[]
): (FitPlan & { applyTo: string[] }) | null {
  if (timeline.length === 0 || !(target > 0.01)) return null;
  const picked =
    ids && ids.length > 0
      ? timeline.filter((s) => ids.includes(s.id))
      : timeline;
  if (picked.length === 0) return null;
  const others = timeline
    .filter((s) => !picked.includes(s))
    .reduce((a, seg) => a + dur(seg), 0);
  const current = picked.reduce((a, seg) => a + dur(seg), 0);
  if (current <= 0.01) return null;
  if (target - others <= 0.01) return null;
  const plan = fitSpeed(current, target, others);
  return { ...plan, applyTo: picked.map((s) => s.id) };
}

/** Applies a plan: ramped clips keep their curve, everything else takes `speed`. */
export function applyFit(timeline: Segment[], plan: FitPlan, ids: string[]): Segment[] {
  const want = new Set(ids);
  return timeline.map((seg) => {
    if (!want.has(seg.id)) return seg;
    if (seg.speedKeys && seg.speedKeys.length > 1) {
      // A ramp keeps its shape, scaled by the same factor.
      return {
        ...seg,
        speedKeys: seg.speedKeys.map((k) => ({
          ...k,
          v: Math.min(MAX_FIT_SPEED, Math.max(MIN_FIT_SPEED, k.v * plan.speed)),
        })),
      };
    }
    return { ...seg, speed: plan.speed };
  });
}
