/**
 * Text-based editing helpers: turn caption word timings (produced by
 * the Whisper caption engine) into editable transcript sentences and
 * cut ranges. Deleting words or sentences in the transcript panel maps
 * to deleteRanges() on the timeline — the same mechanism the highlight
 * reel and silence tools use.
 */
import type { CaptionWord, TextOverlay } from "../store/editor/types";
import type { TimeRange } from "./ranges";

export type TWord = CaptionWord & { textId: string };

export type Sentence = {
  textId: string;
  start: number;
  end: number;
  words: TWord[];
};

/** Filler words removed by default (single-word matches). */
export const DEFAULT_FILLERS: string[] = [
  "um",
  "umm",
  "uh",
  "uhh",
  "er",
  "hmm",
  "mm",
];

const norm = (w: string) =>
  w.toLowerCase().replace(/^[^\w']+|[^\w']+$/g, "");

/** All caption words across caption texts, sorted by timeline time. */
export function collectWords(texts: TextOverlay[]): TWord[] {
  const out: TWord[] = [];
  for (const t of texts) {
    if (!t.words?.length) continue;
    for (const w of t.words) {
      if (Number.isFinite(w.start) && Number.isFinite(w.end)) {
        out.push({ text: w.text, start: w.start, end: w.end, textId: t.id });
      }
    }
  }
  out.sort((a, b) => a.start - b.start);
  return out;
}

/** Sort + merge overlapping/adjacent ranges (gap below minGap joins). */
export function mergeRanges(
  ranges: TimeRange[],
  minGap = 0.04,
): TimeRange[] {
  const clean = ranges
    .filter((r) => r.end > r.start)
    .map((r) => ({ start: Math.max(0, r.start), end: r.end }))
    .sort((a, b) => a.start - b.start);
  const out: TimeRange[] = [];
  for (const r of clean) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end + minGap) {
      last.end = Math.max(last.end, r.end);
    } else {
      out.push({ ...r });
    }
  }
  return out;
}

/** Ranges covering every utterance of the given filler words. */
export function fillerRanges(
  words: TWord[],
  fillers: string[] = DEFAULT_FILLERS,
): TimeRange[] {
  const set = new Set(fillers.map(norm));
  return mergeRanges(
    words
      .filter((w) => set.has(norm(w.text)))
      .map((w) => ({ start: w.start, end: w.end })),
  );
}

/**
 * Ranges that shorten every inter-word gap longer than minGap down to
 * `keep` seconds (centred in the gap, so speech onsets stay put).
 */
export function silenceRanges(
  words: TWord[],
  minGap = 1.0,
  keep = 0.25,
): TimeRange[] {
  const out: TimeRange[] = [];
  for (let i = 1; i < words.length; i++) {
    const prevEnd = words[i - 1]!.end;
    const nextStart = words[i]!.start;
    const gap = nextStart - prevEnd;
    if (gap > minGap + keep) {
      const cut = gap - keep;
      out.push({ start: prevEnd + keep / 2, end: prevEnd + keep / 2 + cut });
    }
  }
  return mergeRanges(out);
}

/** Cut ranges for an explicit set of words (transcript selection). */
export function rangesForWords(words: TWord[]): TimeRange[] {
  return mergeRanges(words.map((w) => ({ start: w.start, end: w.end })));
}

/** Group words into sentences (split on . ! ? or caption-text change). */
export function groupSentences(words: TWord[]): Sentence[] {
  const out: Sentence[] = [];
  let cur: TWord[] = [];
  const flush = () => {
    if (!cur.length) return;
    out.push({
      textId: cur[0]!.textId,
      start: cur[0]!.start,
      end: cur[cur.length - 1]!.end,
      words: cur,
    });
    cur = [];
  };
  for (const w of words) {
    if (cur.length && w.textId !== cur[cur.length - 1]!.textId) flush();
    cur.push(w);
    if (/[.!?]["')\]]?$/.test(w.text.trim())) flush();
  }
  flush();
  return out;
}

/** Display text for one sentence (words joined with single spaces). */
export function sentenceText(s: Sentence): string {
  return s.words.map((w) => w.text).join(" ");
}
