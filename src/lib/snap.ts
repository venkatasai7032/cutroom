import type {
  AudioItem,
  OverlayItem,
  Segment,
  TextOverlay,
} from "../store/editorStore";
import { segDur, totalDuration } from "./timeline";

export type SnapKind = "segment" | "text" | "audio" | "overlay" | "playhead";
export type SnapRef = { kind: SnapKind; id: string };

export type SnapSource = {
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  overlays: OverlayItem[];
  playhead: number;
  /** Extra snap targets (e.g. detected beat times). */
  beats?: number[];
};

/** All snap targets in output (timeline) seconds, excluding `exclude`. */
export function snapPoints(src: SnapSource, exclude?: SnapRef): number[] {
  const pts: number[] = [];
  let acc = 0;
  for (const s of src.timeline) {
    if (exclude?.kind !== "segment" || exclude.id !== s.id) {
      pts.push(acc);
    }
    acc += segDur(s);
  }
  pts.push(acc);
  for (const t of src.texts) {
    if (exclude?.kind === "text" && exclude.id === t.id) continue;
    pts.push(t.start, t.start + t.duration);
  }
  for (const a of src.audio) {
    if (exclude?.kind === "audio" && exclude.id === a.id) continue;
    pts.push(a.start, a.start + a.duration);
  }
  for (const o of src.overlays) {
    if (exclude?.kind === "overlay" && exclude.id === o.id) continue;
    pts.push(o.start, o.start + o.duration);
  }
  if (exclude?.kind !== "playhead") pts.push(src.playhead);
  if (src.beats) for (const b of src.beats) pts.push(b);
  pts.push(0, totalDuration(src.timeline));
  return pts;
}

/** Snap `t` to the nearest point within `threshold` seconds (else t). */
export function applySnap(
  t: number,
  points: number[],
  threshold: number
): number {
  let best = t;
  let bestDist = threshold;
  for (const p of points) {
    const d = Math.abs(p - t);
    if (d <= bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}
