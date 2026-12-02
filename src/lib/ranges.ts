export type TimeRange = { start: number; end: number };

/** Sorts, merges overlapping ranges and clamps them to the timeline. */
export function mergeRanges(
  ranges: TimeRange[],
  minGap = 0.06,
  minLen = 0.05
): TimeRange[] {
  const clean = ranges
    .filter((r) => Number.isFinite(r.start) && Number.isFinite(r.end))
    .map((r) => ({
      start: Math.max(0, Math.min(r.start, r.end)),
      end: Math.max(0, Math.max(r.start, r.end)),
    }))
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
  return out.filter((r) => r.end - r.start >= minLen);
}

/** How much time has been removed before `t`. */
export function removedBefore(ranges: TimeRange[], t: number): number {
  let shift = 0;
  for (const r of ranges) {
    if (t >= r.end) shift += r.end - r.start;
    else if (t > r.start) shift += t - r.start;
    else break;
  }
  return shift;
}

/** Maps a time from the old timeline onto the timeline after the cuts. */
export function mapTime(ranges: TimeRange[], t: number): number {
  return Math.max(0, t - removedBefore(ranges, t));
}

export function inRanges(ranges: TimeRange[], t: number): boolean {
  return ranges.some((r) => t > r.start && t < r.end);
}

export function totalRemoved(ranges: TimeRange[]): number {
  return ranges.reduce((sum, r) => sum + (r.end - r.start), 0);
}
