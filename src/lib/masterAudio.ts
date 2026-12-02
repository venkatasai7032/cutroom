/**
 * Multicam audio lock: every angle is a recording of the same scene, so
 * switching pictures between them would otherwise hard-cut the room sound and
 * double it wherever two cameras overlap. Locking the soundtrack to one camera
 * keeps one continuous, phase-correct track while the picture cuts freely.
 */
export type MasterAudio = {
  /** Clip that owns the soundtrack. */
  clipId: string;
  /** Source seconds = timeline seconds + offset. */
  offset: number;
};

export type MasterWindow = {
  /** Timeline second where the locked audio starts. */
  start: number;
  /** Source in point of the master clip. */
  srcStart: number;
  duration: number;
};

/** Sane offset range: two cameras can be a couple of minutes out of step at most. */
export const MAX_MASTER_OFFSET = 600;

export function cleanMaster(value: unknown): MasterAudio | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.clipId !== "string" || v.clipId.length === 0) return null;
  const offset = typeof v.offset === "number" && Number.isFinite(v.offset) ? v.offset : 0;
  return {
    clipId: v.clipId,
    offset: Math.max(-MAX_MASTER_OFFSET, Math.min(MAX_MASTER_OFFSET, offset)),
  };
}

/**
 * The part of the timeline the master clip actually covers. Returns null when
 * the master has no material inside the project at all.
 */
export function masterWindow(
  total: number,
  offset: number,
  clipDuration: number
): MasterWindow | null {
  if (!(total > 0) || !(clipDuration > 0)) return null;
  const start = Math.max(0, -offset);
  const end = Math.min(total, clipDuration - offset);
  const duration = end - start;
  if (duration <= 0.01) return null;
  return { start, srcStart: start + offset, duration };
}

/** Maps a moment of the timeline to the master clip's own clock. */
export function masterTime(t: number, offset: number): number {
  return t + offset;
}
