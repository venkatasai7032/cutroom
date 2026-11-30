/**
 * Multicam maths, kept pure so the sync arithmetic can be tested without a
 * browser: translating a segment's source range from one camera's clock to
 * another, given the offsets that align each camera's audio to the master.
 */

export type AngleClock = { clipId: string; offset: number };

/** Source time in `angle` that shows the same moment as `masterTime`. */
export function toAngleTime(masterTime: number, angleOffset: number): number {
  return masterTime + angleOffset;
}

/** Source time on the master's clock for a moment in an angle. */
export function toMasterTime(angleTime: number, angleOffset: number): number {
  return angleTime - angleOffset;
}

export type MappedRange = { start: number; end: number } | null;

/**
 * Maps `[start, end)` of a segment (in `fromOffset`'s clock) onto the target
 * angle, clamping to the target clip's duration. Returns null when the result
 * would be shorter than `minDur`.
 */
export function mapRange(
  start: number,
  end: number,
  fromOffset: number,
  toOffset: number,
  clipDuration: number,
  minDur = 0.05
): MappedRange {
  const masterStart = toMasterTime(start, fromOffset);
  const dur = Math.max(minDur, end - start);
  let outStart = masterStart + toOffset;
  let outEnd = outStart + dur;
  if (outEnd > clipDuration) {
    outEnd = clipDuration;
    outStart = Math.max(0, outEnd - dur);
  }
  if (outStart < 0) {
    outStart = 0;
    outEnd = Math.min(clipDuration, dur);
  }
  // A shorter result would desync the cameras, so refuse instead of trimming.
  if (outEnd - outStart < dur - 1e-6) return null;
  if (outEnd - outStart < minDur) return null;
  return { start: outStart, end: outEnd };
}

/** Which angle a clip belongs to (index), or -1. */
export function angleIndexOf(
  clipId: string,
  angles: { clipId: string }[]
): number {
  return angles.findIndex((a) => a.clipId === clipId);
}

/**
 * Offset to apply to the incoming angle's audio when it is used for a cut:
 * positive means the clip's audio is late relative to the master, so we skip
 * that much of it.
 */
export function trimForOffset(offset: number): number {
  return Math.max(0, offset);
}
