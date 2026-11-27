/**
 * Music beat detection (onset-strength based).
 * Pure analysis lives in `detectBeats(samples, sampleRate)` so it is unit
 * testable; `analyzeBeatsFromUrl` does the browser decode + downmix.
 */

export type BeatOptions = {
  /** Minimum seconds between beats (default 0.22 ≈ 270 BPM cap). */
  minInterval?: number;
  /** Multiplier over local mean onset to call something a beat (default 1.6). */
  sensitivity?: number;
};

/** Onset envelope → beat times (seconds, relative to buffer start). */
export function detectBeats(
  samples: Float32Array,
  sampleRate: number,
  opts: BeatOptions = {}
): number[] {
  const minInterval = opts.minInterval ?? 0.22;
  const sensitivity = opts.sensitivity ?? 1.6;
  const win = 1024;
  const hop = 512;
  if (samples.length < win * 4 || sampleRate <= 0) return [];

  // 1) Frame energies (mean square).
  const energies: number[] = [];
  for (let i = 0; i + win <= samples.length; i += hop) {
    let sum = 0;
    let n = 0;
    for (let j = i; j < i + win; j += 2) {
      const v = samples[j];
      sum += v * v;
      n++;
    }
    energies.push(sum / Math.max(1, n));
  }

  // 2) Positive spectral flux (energy rise = onset).
  const onsets: number[] = [0];
  for (let i = 1; i < energies.length; i++) {
    onsets.push(Math.max(0, energies[i] - energies[i - 1]));
  }

  // 3) Local-mean adaptive threshold + local-maxima picking.
  const radius = Math.max(4, Math.round(sampleRate / hop)); // ~1s window
  const prefix: number[] = [0];
  for (let i = 0; i < onsets.length; i++) prefix.push(prefix[i] + onsets[i]);
  const meanIn = (lo: number, hi: number) => {
    const a = Math.max(0, lo);
    const b = Math.min(onsets.length, hi);
    return b > a ? (prefix[b] - prefix[a]) / (b - a) : 0;
  };

  const beats: number[] = [];
  let lastBeat = -Infinity;
  for (let i = 1; i < onsets.length - 1; i++) {
    const v = onsets[i];
    if (v <= 0) continue;
    if (v < onsets[i - 1] || v < onsets[i + 1]) continue; // not a local max
    const localMean = meanIn(i - radius, i + radius);
    const t = (i * hop) / sampleRate;
    if (v > localMean * sensitivity && t - lastBeat >= minInterval) {
      beats.push(t);
      lastBeat = t;
    }
  }
  return beats;
}

/** Browser: fetch + decode + downmix to mono, then detect beats. */
export async function analyzeBeatsFromUrl(
  url: string,
  opts: BeatOptions = {}
): Promise<number[]> {
  const ctx = new AudioContext();
  try {
    const data = await (await fetch(url)).arrayBuffer();
    const buf = await ctx.decodeAudioData(data);
    const ch0 = buf.getChannelData(0);
    const ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
    const mono = new Float32Array(ch0.length);
    for (let i = 0; i < mono.length; i++) {
      mono[i] = ch1 ? (ch0[i] + ch1[i]) / 2 : ch0[i];
    }
    return detectBeats(mono, buf.sampleRate, opts);
  } catch {
    return [];
  } finally {
    void ctx.close().catch(() => {});
  }
}
