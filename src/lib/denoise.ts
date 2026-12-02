/**
 * On-device noise reduction.
 *
 * A short-time Fourier transform pass with minimum-statistics noise tracking:
 * every frequency bin learns its own noise floor from the quietest moments of
 * the take, then each frame is attenuated where it sits close to that floor.
 * Music and speech harmonics survive, hiss, hum and air-conditioner rumble do
 * not. Everything runs in plain JavaScript on the user's machine.
 */

/** In-place iterative radix-2 FFT. `inverse` leaves the result unscaled. */
export function fft(re: Float32Array, im: Float32Array, inverse = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]!;
      re[i] = re[j]!;
      re[j] = t;
      t = im[i]!;
      im[i] = im[j]!;
      im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const ar = re[i + j]!;
        const ai = im[i + j]!;
        const br = re[i + j + len / 2]!;
        const bi = im[i + j + len / 2]!;
        const tr = br * cr - bi * ci;
        const ti = br * ci + bi * cr;
        re[i + j] = ar + tr;
        im[i + j] = ai + ti;
        re[i + j + len / 2] = ar - tr;
        im[i + j + len / 2] = ai - ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

export type DenoiseOptions = {
  /** 0 keeps everything, 1 is aggressive. Defaults to 0.7. */
  strength?: number;
  /** Lowest gain a bin may be attenuated to (0 - 1). Defaults to 0.07. */
  floor?: number;
  frame?: number;
  hop?: number;
  /** Over-subtraction: how far above the floor a bin must sit to pass. */
  over?: number;
};

function hann(size: number): Float32Array {
  const w = new Float32Array(size);
  for (let i = 0; i < size; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
  return w;
}

/**
 * Denoises one or more channels in place and returns them.
 * Silence is left untouched (normalising a silent take must not boil it).
 */
export function spectralDenoise(
  channels: Float32Array[],
  sampleRate: number,
  opts: DenoiseOptions = {}
): Float32Array[] {
  const strength = Math.max(0, Math.min(1, opts.strength ?? 0.7));
  const floor = Math.max(0, Math.min(1, opts.floor ?? 0.07));
  const over = Math.max(1, opts.over ?? 2);
  let frame = opts.frame ?? 1024;
  // Keep the frame at or below a quarter second at very low sample rates.
  frame = Math.max(64, Math.min(frame, 2 ** Math.floor(Math.log2(Math.max(64, sampleRate / 4)))));
  const hop = Math.max(1, Math.min(opts.hop ?? frame / 4, frame));
  if (strength === 0) return channels;

  const win = hann(frame);
  const bins = frame / 2 + 1;

  for (const ch of channels) {
    if (ch.length < frame * 2) continue;
    let audible = 0;
    for (let i = 0; i < ch.length; i += 97) audible = Math.max(audible, Math.abs(ch[i]!));
    if (audible < 1e-5) continue;

    const frames = Math.max(1, Math.ceil((ch.length - frame) / hop) + 1);
    const re = new Float32Array(frame);
    const im = new Float32Array(frame);
    const power = new Float32Array(bins);

    const analyse = (f: number) => {
      const start = f * hop;
      for (let i = 0; i < frame; i++) {
        const s = start + i < ch.length ? ch[start + i]! : 0;
        re[i] = s * win[i]!;
        im[i] = 0;
      }
      fft(re, im);
      for (let b = 0; b < bins; b++) power[b] = re[b]! * re[b]! + im[b]! * im[b]!;
    };

    // Pass 1: how loud is each frame, in the time domain (cheap).
    const energy = new Float32Array(frames);
    for (let f = 0; f < frames; f++) {
      let sum = 0;
      for (let i = 0; i < frame; i++) {
        const s = f * hop + i < ch.length ? ch[f * hop + i]! * win[i]! : 0;
        sum += s * s;
      }
      energy[f] = sum;
    }
    // The quietest fifth of the take is almost always noise only.
    const sorted = Array.from(energy).sort((a, b) => a - b);
    const quiet = sorted[Math.floor(frames * 0.2)] ?? 0;

    // Pass 2: average spectrum of those quiet frames is the noise floor.
    const noise = new Float32Array(bins);
    let counted = 0;
    for (let f = 0; f < frames; f++) {
      if (energy[f]! > quiet) continue;
      analyse(f);
      for (let b = 0; b < bins; b++) noise[b]! += power[b]!;
      counted++;
    }
    if (counted > 0) for (let b = 0; b < bins; b++) noise[b]! /= counted;

    // Pass 3: attenuate every bin that sits close to that floor.
    const out = new Float32Array(ch.length);
    const prevGain = new Float32Array(bins).fill(1);
    const smoothPow = new Float32Array(bins);
    for (let f = 0; f < frames; f++) {
      analyse(f);
      const start = f * hop;
      for (let b = 0; b < bins; b++) {
        // Average the spectrum over time: single frames of noise fluctuate far
        // too much to gate reliably on their own.
        smoothPow[b] = 0.55 * smoothPow[b]! + 0.45 * power[b]!;
        const snr = Math.max(0, smoothPow[b]! / (noise[b]! * over + 1e-12) - 1);
        let g = snr / (snr + 1);
        g = floor + (1 - floor) * g;
        g = 1 + (g - 1) * strength;
        const smooth = 0.7 * prevGain[b]! + 0.3 * g;
        prevGain[b] = smooth;
        const amp = Math.sqrt(smooth);
        re[b] = re[b]! * amp;
        im[b] = im[b]! * amp;
      }
      // Mirror the upper half and zero anything above Nyquist.
      for (let b = 1; b < frame / 2; b++) {
        re[frame - b] = re[b]!;
        im[frame - b] = -im[b]!;
      }
      im[0] = 0;
      fft(re, im, true);
      for (let i = 0; i < frame; i++) {
        if (start + i < out.length) out[start + i]! += (re[i]! / frame) * win[i]!;
      }
    }

    // Hann windows at 75% overlap sum to 1.5, so compensate with hop/(3/8).
    const norm = hop / (frame * 0.375);
    for (let i = 0; i < ch.length; i++) ch[i] = out[i]! * norm;
  }
  return channels;
}

/** Convenience: peak of a set of channels, used by the export audio path. */
export function peakOf(channels: Float32Array[]): number {
  let peak = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i += 3) {
      const v = Math.abs(ch[i]!);
      if (v > peak) peak = v;
    }
  }
  return peak;
}
