/**
 * Playback looping for the preview clock. With looping on, playback
 * wraps inside the marked in/out range when one exists, otherwise at
 * the timeline ends. Pure math so the preview tick stays trivial.
 */

export type LoopRange = { start: number; end: number } | null;

/** Normalised loop bounds: clamped inside [0, total], never empty. */
export function loopBounds(total: number, range: LoopRange): { start: number; end: number } {
  const t = Math.max(0, Number.isFinite(total) ? total : 0);
  if (!range || t <= 0) return { start: 0, end: t };
  const end = Math.min(t, Math.max(0, range.end));
  const start = Math.min(Math.max(0, range.start), end);
  if (end - start < 0.05) return { start: 0, end: t };
  return { start, end };
}

/**
 * Advance the playhead by `dt` seconds of playback.
 * - Looping off: stops (ended) at the timeline end.
 * - Looping on: wraps at the loop end back to the loop start, carrying
 *   any overshoot; a playhead before the range plays into it normally.
 */
export function advancePlayhead(
  playhead: number,
  dt: number,
  total: number,
  range: LoopRange,
  enabled: boolean,
): { next: number; ended: boolean } {
  const t = Math.max(0, Number.isFinite(total) ? total : 0);
  const step = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const raw = Math.max(0, playhead) + step;
  if (t <= 0) return { next: 0, ended: true };
  if (!enabled) {
    return raw >= t
      ? { next: t, ended: true }
      : { next: raw, ended: false };
  }
  const { start, end } = loopBounds(t, range);
  if (raw < end) return { next: raw, ended: false };
  const span = end - start;
  if (span <= 0) return { next: start, ended: false };
  // Crossing the end carries the overshoot into the next pass; starting
  // already past the end (play pressed after the range) just restarts
  // at the loop start and plays on from there.
  const over = playhead < end ? raw - end : step;
  return { next: start + (over % span), ended: false };
}
