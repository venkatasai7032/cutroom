/**
 * Video scopes and white balance helpers, all pure functions over RGBA bytes so
 * the same code runs in the preview and in tests.
 */

export type Rgb = { r: number; g: number; b: number };

export type Histograms = {
  r: number[];
  g: number[];
  b: number[];
  luma: number[];
  /** Largest bucket count, for drawing heights. */
  peak: number;
  bins: number;
};

export type Waveform = {
  /** For each column: the average luma (0 - 1) and the min / max spread. */
  columns: { avg: number; min: number; max: number }[];
};

const lumaOf = (r: number, g: number, b: number) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b;

/** 0-255 luma from RGBA bytes. */
export function brightnessAt(data: Uint8ClampedArray, i: number): number {
  return lumaOf(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
}

/** Per-channel histograms plus luma, in `bins` buckets (default 64). */
export function histograms(
  data: Uint8ClampedArray,
  bins = 64
): Histograms {
  const r = new Array<number>(bins).fill(0);
  const g = new Array<number>(bins).fill(0);
  const b = new Array<number>(bins).fill(0);
  const luma = new Array<number>(bins).fill(0);
  const scale = bins / 256;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const ri = Math.min(bins - 1, Math.floor((data[i] ?? 0) * scale));
    const gi = Math.min(bins - 1, Math.floor((data[i + 1] ?? 0) * scale));
    const bi = Math.min(bins - 1, Math.floor((data[i + 2] ?? 0) * scale));
    const li = Math.min(bins - 1, Math.floor(brightnessAt(data, i) * scale));
    r[ri]!++;
    g[gi]!++;
    b[bi]!++;
    luma[li]!++;
  }
  const peak = Math.max(1, ...r, ...g, ...b, ...luma);
  return { r, g, b, luma, peak, bins };
}

/** Luma waveform: one entry per column, with average and min/max spread. */
export function waveform(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  columns = 48
): Waveform {
  const cols: { avg: number; min: number; max: number }[] = [];
  if (width < 1 || height < 1) return { columns: cols };
  const stepX = Math.max(1, Math.floor(width / columns));
  for (let x = 0; x < width; x += stepX) {
    let sum = 0;
    let n = 0;
    let min = 255;
    let max = 0;
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) continue;
      const l = brightnessAt(data, i);
      sum += l;
      n++;
      if (l < min) min = l;
      if (l > max) max = l;
    }
    if (n === 0) cols.push({ avg: 0, min: 0, max: 0 });
    else cols.push({ avg: sum / n / 255, min: min / 255, max: max / 255 });
  }
  return { columns: cols };
}

/** Average colour of the non-transparent pixels. */
export function averageColor(data: Uint8ClampedArray): Rgb {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    r += data[i] ?? 0;
    g += data[i + 1] ?? 0;
    b += data[i + 2] ?? 0;
    n++;
  }
  if (n === 0) return { r: 0, g: 0, b: 0 };
  return { r: r / n, g: g / n, b: b / n };
}

/**
 * Maps the colour the user picked as "should be neutral" to the temperature and
 * tint corrections (both -100..100) that would make it grey.
 *
 * A warm pick (more red than blue) means the shot is too cool, so temperature
 * is pushed positive, and so on. Green picks need magenta tint.
 */
export function whiteBalanceFrom(picked: Rgb): {
  temperature: number;
  tint: number;
} {
  const { r, g, b } = picked;
  const total = Math.max(1, r + g + b);
  const redBlue = (r - b) / total; // -1 .. 1
  const greenMagenta = (g - (r + b) / 2) / total; // -0.5 .. 0.5
  const clamp = (v: number) => Math.max(-100, Math.min(100, Math.round(v)));
  return {
    temperature: clamp(-redBlue * 320),
    tint: clamp(-greenMagenta * 420),
  };
}

/** Combines a measured correction with an existing grade, clamped to fx range. */
export function combineBalance(
  fx: { temperature?: number; tint?: number },
  picked: Rgb
): { temperature: number; tint: number } {
  const delta = whiteBalanceFrom(picked);
  const clamp = (v: number) => Math.max(-100, Math.min(100, Math.round(v)));
  return {
    temperature: clamp((fx.temperature ?? 0) + delta.temperature),
    tint: clamp((fx.tint ?? 0) + delta.tint),
  };
}
