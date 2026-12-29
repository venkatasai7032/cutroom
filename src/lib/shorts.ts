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
import type { CaptionWord } from "../store/editor/types";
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
  /** 0–1 transcript hook strength (questions, numbers, list words). */
  hook: number;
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
  /** Whisper words on the output timeline — transcript-aware hook scoring. */
  words?: CaptionWord[];
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const HOOK_WORDS = new Set([
  "wait", "secret", "never", "always", "mistake", "mistakes", "wrong",
  "truth", "truthfully", "honestly", "actually", "finally", "first",
  "second", "third", "fourth", "best", "worst", "biggest", "fastest",
  "free", "money", "rich", "stop", "listen", "watch", "nobody", "everybody",
  "amazing", "insane", "crazy", "shocking", "surprising", "important",
  "remember", "forget", "warning", "dangerous", "easy", "simple", "quickly",
  "step", "steps", "reason", "reasons", "rule", "rules", "hack", "trick",
]);

const QUESTION_STARTERS = new Set([
  "how", "why", "what", "when", "where", "who", "which", "can", "could",
  "should", "would", "do", "does", "is", "are",
]);

function cleanWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9']/g, "");
}

/**
 * Transcript hook strength for a window: questions, numbers, list
 * markers and power words are what make a clip rewatchable — the
 * signals OpusClip-style AI clippers listen for. 0 when no words.
 */
export function hookScore(words: CaptionWord[] | undefined, start: number, end: number): number {
  if (!words?.length) return 0;
  const inWin = words.filter((w) => w.start >= start && w.start < end);
  if (!inWin.length) return 0;
  let pts = 0;
  let prev = "";
  for (const w of inWin) {
    const c = cleanWord(w.text);
    if (!c) continue;
    if (/^\d/.test(c)) pts += 2;
    if (HOOK_WORDS.has(c)) pts += 2;
    if (QUESTION_STARTERS.has(c) && (prev === "" || /[.!?]$/.test(prev))) pts += 2;
    prev = w.text;
  }
  // Saturating: ~6 strong signals ≈ a very hooky window.
  return Math.min(1, pts / 12);
}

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
    const hook = hookScore(o.words, start, end);
    const base =
      0.6 * speech +
      0.3 * Math.min(1, sceneN / 5) +
      0.1 * Math.min(1, beatN / 10);
    // With a transcript, hook strength reweights the ranking — a
    // question with numbers beats pretty-but-empty footage.
    const score = o.words?.length ? 0.55 * base + 0.45 * hook : base;
    return { score, speech, scenes: sceneN, hook };
  };

  // Whole video fits in one short.
  if (total <= length * 1.15) {
    const { score, speech, scenes: n, hook } = scoreWindow(0, total);
    return [{ start: 0, end: total, score, speech, scenes: n, hook }];
  }

  const anchors = new Set<number>([0]);
  for (const s of o.speech) anchors.add(clamp(s.start, 0, total));
  for (const t of scenes) anchors.add(t);
  if (o.words?.length) {
    for (const w of o.words) {
      const c = cleanWord(w.text);
      if (HOOK_WORDS.has(c) || /^\d/.test(c)) {
        anchors.add(clamp(w.start - 0.4, 0, total));
      }
    }
  }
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
    const { score, speech, scenes: n, hook } = scoreWindow(start, end);
    byKey.set(key, { start, end, score, speech, scenes: n, hook });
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
