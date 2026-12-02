/**
 * Exporting a portion: the in/out range is applied to a copy of the project, so
 * the timeline, captions, overlays, music and adjustment layers all move to the
 * new zero without touching the edit that is open.
 */
import type {
  Adjustment,
  AudioItem,
  OverlayItem,
  Segment,
  TextOverlay,
} from "../store/editorStore";
import { segDur, sourceTimeAt } from "./timeline.ts";
import { trimVolumeKeys } from "./volumeCurve.ts";

export type Range = { start: number; end: number };

/** Keeps a range inside the project and guarantees a usable length. */
export function cleanRange(
  range: Range | null | undefined,
  total: number
): Range | null {
  if (!range || !(total > 0)) return null;
  const start = Math.max(0, Math.min(total - 0.05, range.start));
  const end = Math.min(total, Math.max(start + 0.05, range.end));
  if (end - start < 0.05) return null;
  // A range covering everything is no range at all.
  if (start <= 0.001 && end >= total - 0.001) return null;
  return { start, end };
}

export type ProjectSlice = {
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  overlays: OverlayItem[];
  adjustments: Adjustment[];
  duration: number;
};

export function sliceProject(
  input: {
    timeline: Segment[];
    texts: TextOverlay[];
    audio: AudioItem[];
    overlays: OverlayItem[];
    adjustments: Adjustment[];
    total: number;
  },
  range: Range
): ProjectSlice {
  const shift = range.start;
  const timeline: Segment[] = [];
  let acc = 0;
  for (const seg of input.timeline) {
    const dur = segDur(seg);
    const from = Math.max(acc, range.start);
    const to = Math.min(acc + dur, range.end);
    if (to - from > 0.01) {
      const localFrom = from - acc;
      const localTo = to - acc;
      const cut: Segment = {
        ...seg,
        start: sourceTimeAt(seg, localFrom),
        end: sourceTimeAt(seg, localTo),
        volumeKeys: trimVolumeKeys(
          seg.volumeKeys,
          dur,
          localFrom,
          dur - localTo
        ),
      };
      // The first clip of the export starts a new edit.
      if (timeline.length === 0) cut.transition = undefined;
      timeline.push(cut);
    }
    acc += dur;
  }

  const move = (item: { start: number; duration: number }) => {
    const from = Math.max(item.start, range.start);
    const to = Math.min(item.start + item.duration, range.end);
    if (to - from <= 0.01) return null;
    return { start: from - shift, duration: to - from, head: from - item.start };
  };

  const texts: TextOverlay[] = [];
  for (const tx of input.texts) {
    const m = move(tx);
    if (!m) continue;
    texts.push({
      ...tx,
      start: m.start,
      duration: m.duration,
      // Caption words are timed from the overlay's own start.
      words: tx.words?.map((w) => ({
        ...w,
        start: w.start - m.head,
        end: w.end - m.head,
      })),
    });
  }

  const audio: AudioItem[] = [];
  for (const item of input.audio) {
    const m = move(item);
    if (!m) continue;
    audio.push({ ...item, start: m.start, duration: m.duration, offset: item.offset + m.head });
  }

  const overlays: OverlayItem[] = [];
  for (const item of input.overlays) {
    const m = move(item);
    if (!m) continue;
    overlays.push({ ...item, start: m.start, duration: m.duration, offset: item.offset + m.head });
  }

  const adjustments: Adjustment[] = [];
  for (const adj of input.adjustments) {
    const m = move(adj);
    if (!m) continue;
    adjustments.push({ ...adj, start: m.start, duration: m.duration });
  }

  return {
    timeline,
    texts,
    audio,
    overlays,
    adjustments,
    duration: range.end - range.start,
  };
}
