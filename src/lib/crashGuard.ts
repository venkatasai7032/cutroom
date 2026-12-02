/**
 * Crash detection for the editor.
 *
 * A small marker is written when the editor opens and removed when the page
 * closes normally. If the next visit still finds a recent marker, the previous
 * session ended without a clean close (crash, battery, forced quit), so the
 * autosave deserves a louder "we got your work back" message.
 */

export const SESSION_KEY = "cutroom-session-open";
export const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type SessionMarker = { openedAt: number; project: string };

export function parseMarker(raw: string | null): SessionMarker | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as unknown;
    if (!obj || typeof obj !== "object") return null;
    const m = obj as Record<string, unknown>;
    if (typeof m.openedAt !== "number" || !Number.isFinite(m.openedAt)) return null;
    return {
      openedAt: m.openedAt,
      project: typeof m.project === "string" ? m.project : "default",
    };
  } catch {
    return null;
  }
}

/**
 * True when the marker is recent enough to mean "the last session died".
 * Older markers are treated as history, not as something to recover.
 */
export function shouldRecover(
  marker: SessionMarker | null,
  now: number,
  maxAge = SESSION_MAX_AGE_MS
): boolean {
  if (!marker) return false;
  const age = now - marker.openedAt;
  return age >= 0 && age <= maxAge;
}

/** How long to wait between automatic snapshots (1 minute). */
export const AUTO_SNAPSHOT_MS = 60_000;

/** True when the next automatic snapshot is due. */
export function snapshotDue(
  lastAt: number,
  now: number,
  interval = AUTO_SNAPSHOT_MS
): boolean {
  if (!Number.isFinite(lastAt) || lastAt <= 0) return true;
  return now - lastAt >= interval;
}
