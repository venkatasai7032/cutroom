/**
 * Integrated loudness (ITU-R BS.1770 / EBU R128) and normalisation, measured on
 * the device. Good enough to land mixes around -14 LUFS for the platforms.
 */

export type Coeffs = { b0: number; b1: number; b2: number; a1: number; a2: number };

function highShelf(freq: number, gainDb: number, sr: number): Coeffs {
  const A = Math.pow(10, gainDb / 40);
  const w = (2 * Math.PI * freq) / sr;
  const cos = Math.cos(w);
  const sin = Math.sin(w);
  const alpha = (sin / 2) * Math.SQRT2;
  const s = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 + (A - 1) * cos + s);
  const b1 = -2 * A * (A - 1 + (A + 1) * cos);
  const b2 = A * (A + 1 + (A - 1) * cos - s);
  const a0 = A + 1 - (A - 1) * cos + s;
  const a1 = 2 * (A - 1 - (A + 1) * cos);
  const a2 = A + 1 - (A - 1) * cos - s;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function highPass(freq: number, q: number, sr: number): Coeffs {
  const w = (2 * Math.PI * freq) / sr;
  const cos = Math.cos(w);
  const sin = Math.sin(w);
  const alpha = sin / (2 * q);
  const b0 = (1 + cos) / 2;
  const b1 = -(1 + cos);
  const b2 = (1 + cos) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

export function biquad(samples: Float32Array, c: Coeffs): Float32Array {
  const out = new Float32Array(samples.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    out[i] = y;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
  }
  return out;
}

/** BS.1770 K-weighting (shelf then rumble filter). */
export function kWeight(samples: Float32Array, sr = 48000): Float32Array {
  const shelf = highShelf(1681.97, 3.999, sr);
  const hp = highPass(38.13, 0.5003, sr);
  return biquad(biquad(samples, shelf), hp);
}

export function peakOf(channels: Float32Array[]): number {
  let peak = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const v = Math.abs(ch[i]);
      if (v > peak) peak = v;
    }
  }
  return peak;
}

/**
 * Integrated loudness in LUFS, with absolute (-70) and relative (-10 LU) gates.
 * Returns -Infinity for silence.
 */
export function integratedLoudness(
  channels: Float32Array[],
  sr = 48000
): number {
  if (channels.length === 0) return -Infinity;
  const weighted = channels.map((ch) => kWeight(ch, sr));
  const block = Math.max(1, Math.round(sr * 0.4));
  const hop = Math.max(1, Math.round(sr * 0.1));
  const len = Math.max(...weighted.map((c) => c.length));
  if (len < block) return -Infinity;

  const powers: number[] = [];
  for (let start = 0; start + block <= len; start += hop) {
    let sum = 0;
    for (const ch of weighted) {
      for (let i = start; i < start + block; i++) {
        const v = i < ch.length ? ch[i] : 0;
        sum += v * v;
      }
    }
    // BS.1770 sums the channel powers (no averaging), so stereo reads ~3 dB hotter.
    const ms = sum / block;
    const lufs = -0.691 + 10 * Math.log10(Math.max(1e-12, ms));
    powers.push(lufs);
  }

  const aboveAbs = powers.filter((l) => l > -70);
  if (aboveAbs.length === 0) return -Infinity;
  const relMean = aboveAbs.reduce((a, b) => a + Math.pow(10, b / 10), 0) / aboveAbs.length;
  const relative = -0.691 + 10 * Math.log10(Math.max(1e-12, relMean)) - 10;
  const gated = powers.filter((l) => l > -70 && l > relative);
  const use = gated.length ? gated : aboveAbs;
  const mean = use.reduce((a, b) => a + Math.pow(10, b / 10), 0) / use.length;
  return -0.691 + 10 * Math.log10(Math.max(1e-12, mean));
}

export type NormalizeResult = { gain: number; lufs: number; peak: number; clipped: boolean };

/**
 * Constant gain that brings the mix to `target` LUFS, reduced if it would clip.
 * A gain of 1 means "leave it alone" (silence or already on target).
 */
export function normalizeGain(
  channels: Float32Array[],
  sr = 48000,
  target = -14
): NormalizeResult {
  const lufs = integratedLoudness(channels, sr);
  const peak = peakOf(channels);
  if (!Number.isFinite(lufs) || peak <= 1e-6) {
    return { gain: 1, lufs, peak, clipped: false };
  }
  let gain = Math.pow(10, (target - lufs) / 20);
  let clipped = false;
  const ceiling = 0.98 / peak;
  if (gain > ceiling) {
    gain = ceiling;
    clipped = true;
  }
  gain = Math.max(0.05, Math.min(8, gain));
  return { gain, lufs, peak, clipped };
}

/** Scales channels in place. */
export function applyGain(channels: Float32Array[], gain: number): void {
  if (Math.abs(gain - 1) < 1e-4) return;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) ch[i] *= gain;
  }
}
