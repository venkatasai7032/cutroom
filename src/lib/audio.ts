/** Small audio helpers shared by the preview, the exporter and the UI. */

export function fadeGain(
  local: number,
  duration: number,
  fadeIn = 0,
  fadeOut = 0
): number {
  let g = 1;
  if (fadeIn > 0.001) g = Math.min(g, local / fadeIn);
  if (fadeOut > 0.001) g = Math.min(g, (duration - local) / fadeOut);
  return Math.max(0, Math.min(1, g));
}

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/** Peak level of a window, 0 - 1. */
export function peakOf(samples: Float32Array, from: number, to: number): number {
  let peak = 0;
  for (let i = from; i < to; i++) {
    const v = Math.abs(samples[i]);
    if (v > peak) peak = v;
  }
  return peak;
}

/** RMS level of a window, 0 - 1. */
export function rmsOf(samples: Float32Array, from: number, to: number): number {
  if (to <= from) return 0;
  let sum = 0;
  for (let i = from; i < to; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / (to - from));
}

/** Converts a normalised amplitude to decibels (clamped at -100 dB). */
export function toDb(amplitude: number): number {
  return amplitude <= 0 ? -100 : Math.max(-100, 20 * Math.log10(amplitude));
}
