/**
 * Slice every track to the export range [inT, outT) and re-zero it to 0.
 * Pure — no store access. Used by the exporter for In/Out range exports.
 *
 * Head/tail trims are propagated, not just positions: source offsets,
 * karaoke word timings, gain-automation keys, overlay pose keyframes,
 * segment keyframes (xf), and head/tail fades are all shifted/clamped so an
 * exported range is indistinguishable from a project that only contained
 * that range.
 */

import type {
  AudioItem,
  OverlayItem,
  Segment,
  TextOverlay,
} from "../store/editorStore";
import { segDur } from "./timeline";
import { rampSourceTime } from "./speedramp";

export type SliceResult = {
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  overlays: OverlayItem[];
};

const clipWindow = (start: number, duration: number, inT: number, outT: number) => {
  const s = Math.max(start, inT);
  const e = Math.min(start + duration, outT);
  if (e <= s) return null;
  return { start: s - inT, duration: e - s, offset: inT - start > 0 ? inT - start : 0 };
};

export function sliceRange(
  timeline: Segment[],
  texts: TextOverlay[],
  audio: AudioItem[],
  overlays: OverlayItem[],
  inT: number,
  outT: number
): SliceResult {
  // --- video segments: may start/end mid-window; source offsets remapped ---
  const outTimeline: Segment[] = [];
  let acc = 0;
  for (const seg of timeline) {
    const outDur = segDur(seg);
    const a = acc;
    const b = acc + outDur;
    acc = b;
    const s0 = Math.max(a, inT);
    const s1 = Math.min(b, outT);
    if (s1 <= s0) continue;
    const p0 = (s0 - a) / outDur;
    const p1 = (s1 - a) / outDur;
    const src0 = rampSourceTime(seg.speedRamp, p0, seg.start, seg.end);
    const src1 = rampSourceTime(seg.speedRamp, p1, seg.start, seg.end);
    // Output seconds trimmed from the head/tail of this segment — fades and
    // keyframed transforms are relative to the segment start, so they must
    // lose the trimmed head (tail only for the fade-out).
    const headOut = s0 - a;
    const tailOut = b - s1;
    outTimeline.push({
      ...seg,
      start: src0,
      end: Math.max(src0 + 0.05, src1),
      fadeIn: seg.fadeIn ? Math.max(0, seg.fadeIn - headOut) : seg.fadeIn,
      fadeOut: seg.fadeOut ? Math.max(0, seg.fadeOut - tailOut) : seg.fadeOut,
      xf: seg.xf?.keys
        ? { ...seg.xf, keys: seg.xf.keys.map((k) => ({ ...k, t: k.t - headOut })) }
        : seg.xf,
    });
  }

  // --- texts ---
  const outTexts: TextOverlay[] = [];
  for (const t of texts) {
    const r = clipWindow(t.start, t.duration, inT, outT);
    if (!r) continue;
    const next: TextOverlay = { ...t, start: r.start, duration: r.duration };
    if (t.words) {
      next.words = t.words
        .map((w) => ({ ...w, offset: w.offset - r.offset }))
        .filter((w) => w.offset + w.duration > 0)
        .map((w) =>
          w.offset < 0 ? { ...w, duration: w.duration + w.offset, offset: 0 } : w
        );
    }
    outTexts.push(next);
  }

  // --- audio items (timeline-positioned) ---
  const outAudio: AudioItem[] = [];
  for (const a of audio) {
    const r = clipWindow(a.start, a.duration, inT, outT);
    if (!r) continue;
    const next: AudioItem = {
      ...a,
      start: r.start,
      duration: r.duration,
      offset: a.offset + r.offset,
    };
    if (a.volumeKeys) {
      next.volumeKeys = a.volumeKeys.map((k) => ({ ...k, t: k.t - r.offset }));
    }
    outAudio.push(next);
  }

  // --- overlays ---
  const outOverlays: OverlayItem[] = [];
  for (const o of overlays) {
    const r = clipWindow(o.start, o.duration, inT, outT);
    if (!r) continue;
    const next: OverlayItem = {
      ...o,
      start: r.start,
      duration: r.duration,
      offset: o.offset + r.offset,
    };
    if (o.keys) {
      next.keys = o.keys.map((k) => ({ ...k, t: k.t - r.offset }));
    }
    outOverlays.push(next);
  }

  return {
    timeline: outTimeline,
    texts: outTexts,
    audio: outAudio,
    overlays: outOverlays,
  };
}

export function sliceTotal(
  inT: number | null,
  outT: number | null,
  fullTotal: number
): { inT: number; outT: number } | null {
  if (inT === null && outT === null) return null;
  const aRaw = inT ?? 0;
  const bRaw = outT ?? fullTotal;
  if (
    !Number.isFinite(aRaw) ||
    !Number.isFinite(bRaw) ||
    !Number.isFinite(fullTotal)
  ) {
    return null; // corrupt range — fall back to a full export, never NaN frames
  }
  const a = Math.max(0, aRaw);
  const b = Math.min(fullTotal, bRaw);
  if (b - a < 0.1) return null;
  return { inT: a, outT: b };
}

