/**
 * Pure chunk-window math for chunked audio mixing.
 *
 * Splits a timeline of `totalSeconds` into consecutive windows of at most
 * `chunkSeconds` each. Windows cover [0, totalSeconds] exactly: no overlap,
 * no gap, and the final window may be shorter. A zero-length timeline yields
 * no windows.
 */
export type ChunkWindow = { start: number; end: number };

export function chunkWindows(
  totalSeconds: number,
  chunkSeconds: number
): ChunkWindow[] {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return [];
  if (!Number.isFinite(chunkSeconds) || chunkSeconds <= 0) {
    throw new Error("chunkSeconds must be a positive finite number");
  }
  const windows: ChunkWindow[] = [];
  let start = 0;
  while (start < totalSeconds) {
    const end = Math.min(start + chunkSeconds, totalSeconds);
    windows.push({ start, end });
    start = end;
  }
  return windows;
}

/** Default chunk size: 30 seconds. Long enough to amortize OfflineAudioContext
 *  setup, short enough to keep per-chunk memory bounded. */
export const DEFAULT_CHUNK_SECONDS = 30;
