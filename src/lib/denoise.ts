/**
 * On-device voiceover noise reduction: classic spectral-subtraction denoiser.
 * No models, no uploads. The noise profile is estimated as the per-bin
 * median magnitude across all frames (robust when speech is present, since
 * speech energy concentrates in fewer, larger peaks than steady noise).
 */

const FRAME = 1024;
const HOP = 256;
const BETA = 2.0; // over-subtraction factor
const ALPHA = 0.06; // spectral floor (keep a little noise, avoids musical noise)

function hann(n: number): Float32Array {
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
  }
  return w;
}

/** Iterative radix-2 FFT (in place). */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wre = Math.cos(ang);
    const wim = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cre = 1;
      let cim = 0;
      for (let j = 0; j < len / 2; j++) {
        const ure = re[i + j];
        const uim = im[i + j];
        const vre =
          re[i + j + len / 2] * cre - im[i + j + len / 2] * cim;
        const vim =
          re[i + j + len / 2] * cim + im[i + j + len / 2] * cre;
        re[i + j] = ure + vre;
        im[i + j] = uim + vim;
        re[i + j + len / 2] = ure - vre;
        im[i + j + len / 2] = uim - vim;
        const ncr = cre * wre - cim * wim;
        cim = cre * wim + cim * wre;
        cre = ncr;
      }
    }
  }
}

export function spectralDenoise(input: Float32Array): Float32Array {
  const n = input.length;
  if (n < FRAME) return Float32Array.from(input);

  const win = hann(FRAME);
  const numFrames = Math.floor((n - FRAME) / HOP) + 1;

  // Pass 1: estimate the noise floor per bin as the median magnitude
  // across (a subsample of) frames.
  const bins = FRAME;
  const MAX_SAMPLE_FRAMES = 4096;
  const stride = Math.max(1, Math.floor(numFrames / MAX_SAMPLE_FRAMES));
  const mags: Float32Array[] = [];
  const re = new Float64Array(FRAME);
  const im = new Float64Array(FRAME);
  for (let f = 0; f < numFrames; f += stride) {
    const off = f * HOP;
    for (let i = 0; i < FRAME; i++) {
      re[i] = input[off + i] * win[i];
      im[i] = 0;
    }
    fft(re, im);
    const m = new Float32Array(bins);
    for (let i = 0; i < bins; i++) {
      m[i] = Math.hypot(re[i], im[i]);
    }
    mags.push(m);
  }

  const noise = new Float64Array(bins);
  const col = new Float64Array(mags.length);
  for (let b = 0; b < bins; b++) {
    for (let f = 0; f < mags.length; f++) col[f] = mags[f][b];
    col.sort();
    noise[b] = col[mags.length >> 1];
  }

  // Pass 2: spectral subtraction + overlap-add.
  const out = new Float32Array(n);
  const norm = new Float32Array(n);
  for (let f = 0; f < numFrames; f++) {
    const off = f * HOP;
    for (let i = 0; i < FRAME; i++) {
      re[i] = input[off + i] * win[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let b = 0; b < bins; b++) {
      const mag = Math.hypot(re[b], im[b]);
      if (mag < 1e-8) continue;
      const clean = Math.max(mag - BETA * noise[b], ALPHA * mag);
      const g = clean / mag;
      re[b] *= g;
      im[b] *= g;
    }
    // Inverse FFT via conjugation trick.
    for (let i = 0; i < FRAME; i++) im[i] = -im[i];
    fft(re, im);
    const scale = 1 / FRAME;
    for (let i = 0; i < FRAME; i++) {
      const v = re[i] * scale * win[i];
      out[off + i] += v;
      norm[off + i] += win[i] * win[i];
    }
  }
  for (let i = 0; i < n; i++) {
    out[i] = norm[i] > 1e-4 ? out[i] / norm[i] : out[i];
  }
  return out;
}

/** Process every channel of an AudioBuffer, returning a new buffer. */
export function denoiseBuffer(buf: AudioBuffer): AudioBuffer {
  const out = new AudioBuffer({
    length: buf.length,
    numberOfChannels: buf.numberOfChannels,
    sampleRate: buf.sampleRate,
  });
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const src = buf.getChannelData(ch);
    const clean = spectralDenoise(src);
    const dst = out.getChannelData(ch);
    dst.set(clean);
  }
  return out;
}
