/**
 * One-click auto enhance: suggest brightness / contrast / saturation
 * factors from a sampled RGBA frame. Histogram based and deliberately
 * gentle — factors multiply the clip's current FX values (clamped to
 * the slider ranges by the caller), so a good frame barely changes.
 */

export type EnhanceLevels = {
  brightness: number;
  contrast: number;
  saturation: number;
};

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const round3 = (v: number) => Math.round(v * 1000) / 1000;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)));
  return sorted[idx];
}

/**
 * Compute enhance factors from RGBA pixels (row-major). `pixelCount` is
 * the number of pixels; alpha is ignored (transparent pixels skipped).
 */
export function autoEnhanceLevels(
  data: ArrayLike<number>,
  pixelCount: number,
): EnhanceLevels {
  const lumas: number[] = [];
  let satSum = 0;
  let satCount = 0;
  const step = pixelCount > 20000 ? 2 : 1;
  for (let i = 0; i < pixelCount; i += step) {
    const o = i * 4;
    if (o + 2 >= data.length) break;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const a = o + 3 < data.length ? data[o + 3] : 255;
    if (a < 8) continue;
    lumas.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const mx = Math.max(r, g, b);
    if (mx > 0) {
      satSum += (mx - Math.min(r, g, b)) / mx;
      satCount++;
    }
  }
  if (lumas.length === 0) return { brightness: 1, contrast: 1, saturation: 1 };

  let sum = 0;
  for (const v of lumas) sum += v;
  const mean = sum / lumas.length / 255;
  const sorted = [...lumas].sort((a, b) => a - b);
  const p2 = percentile(sorted, 0.02) / 255;
  const p98 = percentile(sorted, 0.98) / 255;
  const spread = Math.max(0.02, p98 - p2);

  // Brightness: pull the mean toward mid-grey, damped so dark scenes
  // lift gently instead of blowing out.
  const brightness =
    mean <= 0.01 ? 1.35 : clamp(Math.pow(0.5 / mean, 0.55), 0.65, 1.6);

  // Contrast: widen a narrow histogram toward a healthy spread; washed
  // blacks (high p2) get an extra push.
  let contrast = clamp(Math.pow(0.85 / spread, 0.45), 0.88, 1.5);
  if (p2 > 0.22) contrast = clamp(contrast * 1.12, 0.88, 1.6);

  // Saturation: pull average saturation toward a natural ~0.38.
  const meanSat = satCount ? satSum / satCount : 0;
  const saturation =
    meanSat < 0.02 ? 1.12 : clamp(Math.pow(0.38 / meanSat, 0.5), 0.85, 1.55);

  return {
    brightness: round3(brightness),
    contrast: round3(contrast),
    saturation: round3(saturation),
  };
}
