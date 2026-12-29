/**
 * Long video → Shorts planning: pick the strongest moments of a long
 * timeline as short-form windows, then slice the timeline into a new
 * segment list containing exactly those windows.
 *
 * Pure and deterministic — the wizard (engine/shorts.ts) feeds in scene
 * cuts + speech spans detected on-device and gets back ranked candidate
 * windows; the same slicing math runs for preview timeline building.
 */
import type { Segment } from "../store/editor/types";
import { segDur, sourceTimeAt } from "./timeline";
import { speechDensity, type Span } from "./highlight";

export type ShortCandidate = {
  start: number;
  end: number;
  /** 0–1 combined score (speech + visual activity + beats). */
  score: number;
  /** Fraction of the window with speech (0–1). */
  speech: number;
  /** Scene cuts inside the window. */
  scenes: number;
};

export type ShortsPlanOptions = {
  total: number;
  /** Target short length in seconds. */
  length: number;
  /** How many shorts to find. */
  count: number;
  scenes: number[];
  speech: Span[];
  beats?: number[];
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Rank candidate windows and greedily pick the best non-overlapping set.
 * Windows anchor at speech onsets / scene cuts (plus a fallback grid so
 * silent, static footage still yields usable windows).
 */
export function planShorts(o: ShortsPlanOptions): ShortCandidate[] {
  const total = Math.max(0, o.total);
  const length = Math.max(5, o.length);
  const count = Math.max(1, Math.floor(o.count));
  if (total < 8) return [];

  const scenes = [...o.scenes].filter((t) => t > 0 && t < total).sort((a, b) => a - b);
  const beats = [...(o.beats ?? [])].filter((t) => t >= 0 && t < total);

  const scoreWindow = (start: number, end: number) => {
    const speech = speechDensity(o.speech, start, end);
    const sceneN = scenes.filter((t) => t > start && t < end).length;
    const beatN = beats.filter((t) => t >= start && t < end).length;
    const score =
      0.6 * speech +
      0.3 * Math.min(1, sceneN / 5) +
      0.1 * Math.min(1, beatN / 10);
    return { score, speech, scenes: sceneN };
  };

  // Whole video fits in one short.
  if (total <= length * 1.15) {
    const { score, speech, scenes: n } = scoreWindow(0, total);
    return [{ start: 0, end: total, score, speech, scenes: n }];
  }

  const anchors = new Set<number>([0]);
  for (const s of o.speech) anchors.add(clamp(s.start, 0, total));
  for (const t of scenes) anchors.add(t);
  for (let t = 0; t < total; t += length / 2) anchors.add(t);

  const minLen = Math.max(10, length * 0.55);
  const byKey = new Map<string, ShortCandidate>();
  for (const a of anchors) {
    let start = a;
    let end = Math.min(total, a + length);
    if (end - start < minLen) {
      if (a === 0) continue;
      start = Math.max(0, end - length);
      if (end - start < minLen) continue;
    }
    // Extend to the end of a speech span that is still talking at `end`.
    for (const s of o.speech) {
      if (s.start < end && s.end > end && s.end <= start + length * 1.3) {
        end = Math.min(total, s.end);
        break;
      }
    }
    if (end - start < minLen) continue;
    const key = `${Math.round(start)}-${Math.round(end)}`;
    if (byKey.has(key)) continue;
    const { score, speech, scenes: n } = scoreWindow(start, end);
    byKey.set(key, { start, end, score, speech, scenes: n });
  }

  const ranked = [...byKey.values()].sort((x, y) => y.score - x.score || x.start - y.start);
  const picked: ShortCandidate[] = [];
  for (const c of ranked) {
    if (picked.length >= count) break;
    const overlaps = picked.some((p) => c.start < p.end - 0.5 && p.start < c.end - 0.5);
    if (!overlaps) picked.push(c);
  }
  return picked.sort((a, b) => a.start - b.start);
}

export type ShortsSlice = {
  segments: Segment[];
  /** Output range of each window inside the sliced timeline. */
  ranges: { start: number; end: number }[];
};

/**
 * Slice `timeline` down to the given windows (output times), preserving
 * order. Each output segment keeps its source clip/fx/lut/speed but gets
 * a fresh id and no transition or transform keys. Ranges are the output
 * spans of the windows in the new timeline (for per-short export).
 */
export function buildShortsTimeline(
  timeline: Segment[],
  windows: { start: number; end: number }[],
  newId: () => string,
): ShortsSlice {
  const spans: { seg: Segment; outStart: number; dur: number }[] = [];
  let acc = 0;
  for (const seg of timeline) {
    const dur = segDur(seg);
    spans.push({ seg, outStart: acc, dur });
    acc += dur;
  }

  const segments: Segment[] = [];
  const ranges: { start: number; end: number }[] = [];
  let outAcc = 0;
  for (const win of windows) {
    const rangeStart = outAcc;
    for (const { seg, outStart, dur } of spans) {
      const ovStart = Math.max(win.start, outStart);
      const ovEnd = Math.min(win.end, outStart + dur);
      if (ovEnd - ovStart < 0.08) continue;
      const srcStart = sourceTimeAt(seg, ovStart - outStart);
      const srcEnd = sourceTimeAt(seg, ovEnd - outStart);
      if (srcEnd - srcStart < 0.04) continue;
      segments.push({
        ...seg,
        id: newId(),
        start: Math.max(0, srcStart),
        end: Math.max(0, srcEnd),
        transition: undefined,
        xf: undefined,
      });
      outAcc += segDur({ ...seg, start: srcStart, end: srcEnd });
    }
    ranges.push({ start: rangeStart, end: outAcc });
  }
  return { segments, ranges };
}
