/**
 * Profanity detection over word-timed captions (Whisper karaoke words).
 * Produces beep spans the UI turns into censor-beep audio items — the
 * video itself is never altered. Matching is on a lowercased,
 * letters-only normalisation, so punctuation/case don't matter.
 */

export type CensorWord = { text: string; start: number; end: number };

export type CensorSpan = { start: number; end: number; word: string };

/** Default block list (common profanities + frequent variants). */
export const CENSOR_WORDS: string[] = [
  "fuck",
  "fucker",
  "fuckers",
  "fucking",
  "motherfucker",
  "motherfuckers",
  "shit",
  "shits",
  "bullshit",
  "shithead",
  "bitch",
  "bitches",
  "asshole",
  "assholes",
  "dick",
  "dicks",
  "cock",
  "pussy",
  "whore",
  "slut",
  "bastard",
  "bastards",
  "damn",
  "damned",
  "goddamn",
  "goddamned",
  "hell",
];

/** Stems that cover stretched/repeated-letter spellings (fuuuck, shiiit…).
 *  Anchored at both ends so innocent words (shiitake, class) don't match. */
const STEM_PATTERNS: RegExp[] = [
  /^f+u+c+k(s|er|ers|ing)?$/,
  /^sh+i+t(s|head)?$/,
  /^b+i+t+ch(es)?$/,
  /^motherf+u+c+k(er|ers)?$/,
  /^ass(hole|es)?$/,
  /^d+amn(ed)?$/,
];

const WORD_SET = new Set(CENSOR_WORDS);

/** Lowercase + letters only: "F*ck!" -> "fck" is NOT matched (see tests);
 *  "Fuck," -> "fuck". */
export function normalizeCensorWord(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z]/g, "");
}

export function isCensorWord(raw: string): boolean {
  const w = normalizeCensorWord(raw);
  if (!w) return false;
  if (WORD_SET.has(w)) return true;
  return STEM_PATTERNS.some((re) => re.test(w));
}

/**
 * Find beep spans across all word-timed overlays. Word times are local
 * to each overlay's start. Spans get a small pad and overlapping or
 * near-touching spans merge into one continuous beep.
 */
export function findCensorSpans(
  items: { start: number; words?: CensorWord[] }[],
  padStart = 0.05,
  padEnd = 0.1,
): CensorSpan[] {
  const raw: CensorSpan[] = [];
  for (const item of items) {
    for (const w of item.words ?? []) {
      if (!isCensorWord(w.text)) continue;
      raw.push({
        start: Math.max(0, item.start + w.start - padStart),
        end: Math.max(0, item.start + w.end + padEnd),
        word: normalizeCensorWord(w.text),
      });
    }
  }
  raw.sort((a, b) => a.start - b.start);
  const merged: CensorSpan[] = [];
  for (const s of raw) {
    const last = merged[merged.length - 1];
    if (last && s.start - last.end < 0.2) {
      last.end = Math.max(last.end, s.end);
      if (!last.word.includes(s.word)) last.word = `${last.word} + ${s.word}`;
    } else {
      merged.push({ ...s });
    }
  }
  return merged;
}
