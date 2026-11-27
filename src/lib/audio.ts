import type { AudioItem } from "../store/editorStore";

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Linear fade envelope for a source that starts at `elapsed` seconds into
 * its own window. fadeIn/fadeOut are clamped so they never overlap.
 */
export function fadeMul(
  elapsed: number,
  totalDur: number,
  fadeIn = 0,
  fadeOut = 0
): number {
  const dur = Math.max(0.01, totalDur);
  const fi = Math.min(Math.max(0, fadeIn), dur / 2);
  const fo = Math.min(Math.max(0, fadeOut), dur / 2);
  let mul = 1;
  if (fi > 0 && elapsed < fi) mul = Math.min(mul, clamp01(elapsed / fi));
  if (fo > 0 && elapsed > dur - fo)
    mul = Math.min(mul, clamp01((dur - elapsed) / fo));
  return mul;
}

/** Voiceover clips are recorded as "Voiceover" by the recorder. */
export function isVoiceName(name?: string): boolean {
  return !!name && /voice/i.test(name);
}

/** Is a voiceover (by clip name lookup) active at time t? */
export function duckActiveAt(
  t: number,
  audio: AudioItem[],
  isVoiceClip: (audioClipId: string) => boolean
): boolean {
  return audio.some(
    (a) =>
      isVoiceClip(a.audioId) && t >= a.start && t < a.start + a.duration
  );
}

export const DUCK_GAIN = 0.35;
