/**
 * J and L cuts: the picture cuts at one frame while the sound cuts at another.
 *
 * A segment's audio window can start before its video (`audioLead`, a J cut at
 * the incoming clip) and run on after it (`audioTail`, an L cut at the outgoing
 * clip). Both are limited by the real handle in the source file, so a clip that
 * was trimmed to its very first frame simply cannot start its sound earlier.
 */

export const MAX_OVERLAP = 2;

/** Keeps an overlap sane: 0 - 2 s, rounded to the centisecond. */
export function clampOverlap(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.max(0, Math.min(MAX_OVERLAP, Math.round(n * 100) / 100));
}

type SegLike = {
  start: number;
  end: number;
  speed?: number;
  reverse?: boolean;
  speedKeys?: unknown[];
  audioLead?: number;
  audioTail?: number;
  volume?: number;
};

/** True when any segment asked for a sound/picture offset. */
export function needsMixer(timeline: SegLike[]): boolean {
  return timeline.some(
    (s) => clampOverlap(s.audioLead) > 0 || clampOverlap(s.audioTail) > 0
  );
}

export type AudioWindow = {
  /** Output start (can be before the segment start, and before zero). */
  outStart: number;
  /** Output end (can be after the segment end). */
  outEnd: number;
  /** Source in point, in the media's own seconds. */
  srcStart: number;
  /** Source out point, in the media's own seconds. */
  srcEnd: number;
};

/**
 * Where a segment's sound sits on the output clock and in the source file.
 * Returns null when the clip carries no sound of its own (reversed clips or a
 * silent segment).
 */
export function audioWindow(
  seg: SegLike,
  at: number,
  clipDuration: number
): AudioWindow | null {
  if (seg.reverse || (seg.volume ?? 1) <= 0) return null;
  const rate = Math.max(0.0625, Math.min(16, seg.speed ?? 1));
  const outDur = Math.max(0, (seg.end - seg.start) / rate);
  // Speed ramps make a fixed overlap meaningless; fall back to the plain window.
  const ramped = Array.isArray(seg.speedKeys) && seg.speedKeys.length > 1;
  const wantLead = ramped ? 0 : clampOverlap(seg.audioLead);
  const wantTail = ramped ? 0 : clampOverlap(seg.audioTail);
  // Handles actually present in the media.
  const srcLead = Math.min(wantLead * rate, Math.max(0, seg.start));
  const srcTail = Math.min(
    wantTail * rate,
    Math.max(0, (Number.isFinite(clipDuration) ? clipDuration : seg.end) - seg.end)
  );
  return {
    outStart: at - srcLead / rate,
    outEnd: at + outDur + srcTail / rate,
    srcStart: seg.start - srcLead,
    srcEnd: seg.end + srcTail,
  };
}

export type WindowSlice = AudioWindow & { duration: number };

/** Cuts a window down to the requested output range, moving the source in step. */
export function sliceWindow(
  w: AudioWindow,
  from: number,
  until: number,
  rate = 1
): WindowSlice | null {
  const start = Math.max(w.outStart, from);
  const end = Math.min(w.outEnd, until);
  const duration = end - start;
  if (duration <= 0.001) return null;
  return {
    outStart: start,
    outEnd: end,
    srcStart: w.srcStart + (start - w.outStart) * rate,
    srcEnd: w.srcStart + (start - w.outStart) * rate + duration * rate,
    duration,
  };
}

/** Timeline start (output seconds) of every segment. */
export function startsOf(timeline: { start: number; end: number; speed?: number }[]): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const seg of timeline) {
    out.push(acc);
    acc += Math.max(0, (seg.end - seg.start) / (seg.speed ?? 1));
  }
  return out;
}

/** Which cuts a J/L preset would touch, for the UI hint. */
export function describeOverlap(lead: number, tail: number): string {
  const l = clampOverlap(lead);
  const t = clampOverlap(tail);
  if (!l && !t) return "Cut audio with the picture";
  const parts: string[] = [];
  if (l) parts.push(`sound ${l.toFixed(2)}s early (J)`);
  if (t) parts.push(`sound ${t.toFixed(2)}s late (L)`);
  return parts.join(" · ");
}

export type OverlapPreset = {
  id: string;
  label: string;
  labelTe: string;
  /** Output seconds the sound starts before the picture. */
  lead: number;
  /** Output seconds the sound runs past the picture. */
  tail: number;
};

/** One-tap joins, from a surgical clean cut to a loose film-style overlap. */
export const JL_PRESETS: OverlapPreset[] = [
  { id: "clean", label: "Clean cut", labelTe: "క్లీన్ కట్", lead: 0, tail: 0 },
  { id: "soft", label: "Soft 0.25s", labelTe: "సాఫ్ట్ 0.25s", lead: 0.25, tail: 0.25 },
  { id: "podcast", label: "Podcast 0.6s", labelTe: "పోడ్‌క్యాస్ట్ 0.6s", lead: 0.6, tail: 0.4 },
  { id: "cinema", label: "Cinematic 1.2s", labelTe: "సినిమాటిక్ 1.2s", lead: 1.2, tail: 0.6 },
];

export function presetById(id: string): OverlapPreset | undefined {
  return JL_PRESETS.find((p) => p.id === id);
}

/**
 * Spreads one preset over every cut: each clip's sound comes in early (except
 * the very first, which has nothing before it) and stays a touch past its
 * picture (except the last). Silent, reversed and speed-ramped clips are left
 * alone, since an overlap would mean nothing to them.
 */
export function applyEverywhere<
  T extends SegLike & { id?: string }
>(timeline: T[], lead: number, tail: number): T[] {
  const l = clampOverlap(lead);
  const t = clampOverlap(tail);
  const last = timeline.length - 1;
  return timeline.map((seg, i) => {
    if (seg.reverse || (Array.isArray(seg.speedKeys) && seg.speedKeys.length > 1)) {
      return seg;
    }
    const next = { ...seg } as T & { audioLead?: number; audioTail?: number };
    if (i === 0 || l <= 0) delete next.audioLead;
    else next.audioLead = l;
    if (i === last || t <= 0) delete next.audioTail;
    else next.audioTail = t;
    return next;
  });
}
