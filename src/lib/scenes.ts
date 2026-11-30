export type SceneOptions = {
  /** 0 = only obvious cuts, 1 = very sensitive. */
  sensitivity?: number;
  /** Minimum seconds between two cuts. */
  minGap?: number;
  /** Absolute floor for a difference to count. */
  minDiff?: number;
};

/** Picks scene cuts from frame-difference values (0 – 1) and their times. */
export function pickSceneCuts(
  diffs: number[],
  times: number[],
  opts: SceneOptions = {}
): number[] {
  const n = Math.min(diffs.length, times.length);
  if (n < 3) return [];
  const sensitivity = Math.min(1, Math.max(0, opts.sensitivity ?? 0.5));
  const minGap = Math.max(0.05, opts.minGap ?? 0.4);
  const floor = Math.max(0, opts.minDiff ?? 0.06);

  const usable = diffs.slice(1, n);
  const mean = usable.reduce((a, b) => a + b, 0) / Math.max(1, usable.length);
  const variance =
    usable.reduce((a, b) => a + (b - mean) * (b - mean), 0) /
    Math.max(1, usable.length);
  const std = Math.sqrt(variance);
  const k = 3 - sensitivity * 2; // 3 (strict) .. 1 (loose)
  const threshold = Math.max(floor, mean + k * std);

  const cuts: number[] = [];
  for (let i = 1; i < n; i++) {
    const d = diffs[i];
    if (d < threshold) continue;
    if (d < diffs[i - 1]) continue;
    if (i + 1 < n && d < diffs[i + 1]) continue;
    const t = times[i];
    if (cuts.length > 0 && t - cuts[cuts.length - 1] < minGap) {
      // Keep the stronger of two nearby candidates.
      if (d > threshold * 1.35) cuts[cuts.length - 1] = t;
      continue;
    }
    cuts.push(t);
  }
  return cuts;
}
