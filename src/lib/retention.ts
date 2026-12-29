/**
 * Retention-editing helpers: analyse the opening hook (time to first
 * speech) and plan sound-effect accent points at cuts and text pops.
 * Pattern interrupts every few seconds are the core retention trick
 * of short-form editing; this module keeps the timing math pure so
 * the panel and tests share it.
 */
import type { Span } from "./highlight";

export type HookReport = {
  hasSpeech: boolean;
  firstSpeechAt: number | null;
  /** Seconds of silence before the first word (whole video if none). */
  introSilence: number;
};

export function analyzeHook(speech: Span[], total: number): HookReport {
  if (!speech.length) {
    return { hasSpeech: false, firstSpeechAt: null, introSilence: Math.max(0, total) };
  }
  const first = Math.max(0, speech[0]!.start);
  return { hasSpeech: true, firstSpeechAt: first, introSilence: first };
}

export type AccentOptions = {
  max?: number;
  minGap?: number;
  total?: number;
};

/**
 * Pick accent times from candidate moments (cuts, text pops): sort,
 * enforce a minimum gap, then stride-sample evenly if there are more
 * than `max` — accents should punctuate, not carpet-bomb.
 */
export function planAccents(times: number[], opts: AccentOptions = {}): number[] {
  const max = Math.max(1, opts.max ?? 24);
  const minGap = Math.max(0.1, opts.minGap ?? 1.2);
  const total = opts.total ?? Infinity;
  const clean = [...new Set(times.map((t) => Math.round(t * 100) / 100))]
    .filter((t) => t > 0.05 && t < total - 0.1)
    .sort((a, b) => a - b);
  const picked: number[] = [];
  for (const t of clean) {
    if (!picked.length || t - picked[picked.length - 1]! >= minGap) {
      picked.push(t);
    }
  }
  if (picked.length <= max) return picked;
  const stride = picked.length / max;
  const out: number[] = [];
  for (let i = 0; i < max; i++) out.push(picked[Math.floor(i * stride)]!);
  return out;
}
