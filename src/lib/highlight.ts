import { mergeRanges, type TimeRange } from "./ranges";

/** Picks the best scenes for an automatic highlight reel. */

export type Span = { start: number; end: number };

export type HighlightOptions = {
  total: number;
  /** Scene cut times in output seconds. */
  scenes: number[];
  /** Speech spans (usually derived from the speech envelope). */
  speech: Span[];
  beats?: number[];
  /** Roughly how many seconds the highlight reel should be. */
  target?: number;
  /** Very short scenes are skipped unless nothing else is available. */
  minLen?: number;
  maxClips?: number;
};

export type HighlightPlan = {
  keep: Span[];
  cut: Span[];
  kept: number;
  considered: number;
};

export function sceneSpans(scenes: number[], total: number): Span[] {
  const cuts = [...new Set(scenes.filter((t) => t > 0.05 && t < total - 0.05))]
    .sort((a, b) => a - b);
  const edges = [0, ...cuts, total];
  const out: Span[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const start = edges[i];
    const end = edges[i + 1];
    if (end - start > 0.05) out.push({ start, end });
  }
  return out;
}

/** Fraction of a span covered by speech (0 – 1). */
export function speechDensity(speech: Span[], start: number, end: number): number {
  const len = Math.max(1e-6, end - start);
  let covered = 0;
  for (const s of speech) {
    const a = Math.max(start, s.start);
    const b = Math.min(end, s.end);
    if (b > a) covered += b - a;
  }
  return Math.min(1, covered / len);
}

export function speechSpans(
  values: Float32Array,
  hop: number,
  threshold = 0.014
): Span[] {
  const out: Span[] = [];
  let start: number | null = null;
  for (let i = 0; i < values.length; i++) {
    const loud = values[i] >= threshold;
    if (loud && start === null) start = i * hop;
    if (!loud && start !== null) {
      out.push({ start, end: i * hop });
      start = null;
    }
  }
  if (start !== null) out.push({ start, end: values.length * hop });
  // Drop blips shorter than 80ms and close tiny gaps.
  return mergeRanges(
    out.filter((s) => s.end - s.start >= 0.08),
    0.12
  );
}

function scoreOf(
  span: Span,
  speech: Span[],
  beats: number[],
  minLen: number
): number {
  const len = span.end - span.start;
  const density = speechDensity(speech, span.start, span.end);
  const beatHit = beats.some(
    (b) => b >= span.start - 0.05 && b <= span.end + 0.05
  )
    ? 0.15
    : 0;
  const lengthBonus = len >= minLen ? Math.min(0.25, 1.5 / Math.max(1.5, len)) : -0.4;
  return density * 2 + beatHit + lengthBonus;
}

/**
 * Scores every scene, keeps the best ones until the target length is reached,
 * then returns both what to keep and what to cut.
 */
export function planHighlight(o: HighlightOptions): HighlightPlan {
  const total = Math.max(0, o.total);
  const target = Math.max(2, o.target ?? 30);
  const minLen = Math.max(0.3, o.minLen ?? 0.9);
  const maxClips = Math.max(1, o.maxClips ?? 12);
  const spans = sceneSpans(o.scenes, total);
  if (spans.length === 0) {
    return {
      keep: total > 0 ? [{ start: 0, end: total }] : [],
      cut: [],
      kept: total,
      considered: 0,
    };
  }

  const ranked = spans
    .map((span, index) => ({
      span,
      index,
      score: scoreOf(span, o.speech, o.beats ?? [], minLen),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const picked: Span[] = [];
  let kept = 0;
  for (const item of ranked) {
    if (picked.length >= maxClips) break;
    picked.push(item.span);
    kept += item.span.end - item.span.start;
    if (kept >= target) break;
  }

  const keep = mergeRanges(picked, 0.12).filter(
    (r) => r.end - r.start >= Math.min(minLen, 0.3)
  );
  const cut: TimeRange[] = [];
  let at = 0;
  for (const r of keep) {
    if (r.start - at > 0.06) cut.push({ start: at, end: r.start });
    at = Math.max(at, r.end);
  }
  if (total - at > 0.06) cut.push({ start: at, end: total });

  return {
    keep,
    cut,
    kept: keep.reduce((n, r) => n + (r.end - r.start), 0),
    considered: spans.length,
  };
}
