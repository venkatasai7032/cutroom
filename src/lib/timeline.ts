import type { Segment } from "../store/editorStore";
import {
  averageSpeed,
  durationOf,
  normalizeKeys,
  outputLocalAtSource,
  sourceTimeAt as sourceTimeAtIn,
  speedAtSource,
  type TimeSeg,
} from "./speed.ts";

export const speedOf = (s: Segment) => s.speed ?? 1;

/** Duration of a segment on the timeline, with speed ramps taken into account. */
/** Maps a source time to the time the media element should show (reverse aware). */
export function seekSourceTime(
  seg: { start: number; end: number; reverse?: boolean },
  sourceTime: number
): number {
  if (!seg.reverse) return sourceTime;
  return seg.end - (sourceTime - seg.start);
}

export const segDur = (s: TimeSeg) =>
  durationOf(s.end - s.start, normalizeKeys(s.speedKeys), s.speed ?? 1);

/** Clip opacity 0 - 1 (1 when the segment never set one). */
export function segOpacity(seg: Pick<Segment, "opacity"> | null | undefined): number {
  const v = seg?.opacity;
  if (v === undefined || !Number.isFinite(v)) return 1;
  return Math.max(0, Math.min(1, v));
}

export const totalDuration = (tl: Segment[]) =>
  tl.reduce((a, s) => a + segDur(s), 0);

export function locate(tl: Segment[], t: number) {
  if (tl.length === 0) return null;
  let acc = 0;
  for (let i = 0; i < tl.length; i++) {
    const d = segDur(tl[i]);
    if (t < acc + d) {
      return { index: i, offset: Math.max(0, t - acc), segStart: acc };
    }
    acc += d;
  }
  const last = tl[tl.length - 1];
  return {
    index: tl.length - 1,
    offset: segDur(last),
    segStart: acc - segDur(last),
  };
}

/** Source time inside the clip for a local timeline offset of the segment. */
export const sourceTimeAt = (s: TimeSeg, localOut: number) =>
  sourceTimeAtIn(s, localOut);

export { outputLocalAtSource, speedAtSource, averageSpeed };

export function fmtTime(sec: number) {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60).toString().padStart(2, "0");
  const tenth = Math.floor((safe * 10) % 10);
  return `${m}:${s}.${tenth}`;
}
