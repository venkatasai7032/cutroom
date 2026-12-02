import { getAudioBuffer } from "../lib/peaks";

export type BeatResult = {
  /** Onset times in seconds. */
  beats: number[];
  bpm: number;
  duration: number;
};

export type BeatOptions = {
  /** 0 - 100. Higher = more beats. */
  sensitivity?: number;
  /** Minimum distance between two beats, in seconds. */
  minGap?: number;
  onStatus?: (message: string) => void;
};

const HOP_SECONDS = 0.01;
const WINDOW_SECONDS = 0.02;

function foldBpm(bpm: number): number {
  let b = bpm;
  while (b < 70) b *= 2;
  while (b > 180) b /= 2;
  return b;
}

/**
 * Energy / novelty based beat detection. Runs on the decoded audio buffer in
 * the browser, so no audio ever leaves the device.
 */
export async function detectBeats(
  url: string,
  opts: BeatOptions = {}
): Promise<BeatResult> {
  opts.onStatus?.("Reading audio");
  const buf = await getAudioBuffer(url);
  if (!buf) {
    throw new Error(
      "Could not read this audio. Try an mp3, wav or m4a file (or a video with sound)."
    );
  }
  const channels: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) {
    channels.push(buf.getChannelData(c));
  }
  return analyzeBeats(channels, buf.sampleRate, opts);
}

/** Pure beat analysis (no decoding) so it can be unit tested. */
export function analyzeBeats(
  channelsIn: Float32Array[],
  sr: number,
  opts: BeatOptions = {}
): BeatResult {
  const channels = channelsIn.slice(0, 2);
  const hop = Math.max(1, Math.round(sr * HOP_SECONDS));
  const win = Math.max(hop, Math.round(sr * WINDOW_SECONDS));
  const length = channels[0]?.length ?? 0;
  if (length === 0) return { beats: [], bpm: 0, duration: 0 };
  const frames = Math.floor(length / hop);

  opts.onStatus?.("Analysing rhythm");
  const energy = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    const from = f * hop;
    const to = Math.min(length, from + win);
    let sum = 0;
    let n = 0;
    for (const ch of channels) {
      for (let i = from; i < to; i += 2) {
        const v = ch[i];
        sum += v * v;
        n++;
      }
    }
    energy[f] = n > 0 ? Math.sqrt(sum / n) : 0;
  }

  // Positive log-energy difference = note onsets (smoothed a little).
  const raw = new Float32Array(frames);
  for (let f = 1; f < frames; f++) {
    const a = Math.log(energy[f - 1] + 1e-5);
    const b = Math.log(energy[f] + 1e-5);
    raw[f] = Math.max(0, b - a);
  }
  const novelty = new Float32Array(frames);
  for (let f = 1; f < frames - 1; f++) {
    novelty[f] = (raw[f - 1] + raw[f] * 2 + raw[f + 1]) / 4;
  }

  // Global statistics give us an absolute noise floor; without it quiet
  // passages would produce a beat on every little noise peak.
  let maxNov = 0;
  let sumNov = 0;
  let sumSqNov = 0;
  for (let f = 0; f < frames; f++) {
    const v = novelty[f];
    sumNov += v;
    sumSqNov += v * v;
    if (v > maxNov) maxNov = v;
  }
  const meanNov = sumNov / Math.max(1, frames);
  const stdNov = Math.sqrt(
    Math.max(0, sumSqNov / Math.max(1, frames) - meanNov * meanNov)
  );

  const sensitivity = Math.max(0, Math.min(100, opts.sensitivity ?? 50));
  const k = 1.7 - (sensitivity / 100) * 1.2;
  const kAbs = 2.6 - (sensitivity / 100) * 1.3;
  const absFloor = Math.max(
    1e-4,
    meanNov + kAbs * stdNov,
    maxNov * 0.1
  );
  const radius = 15;
  const minGap = Math.max(0.08, opts.minGap ?? 0.18);
  const beats: number[] = [];
  let lastBeat = -10;

  for (let f = 1; f < frames - 1; f++) {
    if (novelty[f] <= absFloor) continue;
    let sum = 0;
    let sumSq = 0;
    let count = 0;
    for (let j = Math.max(0, f - radius); j <= Math.min(frames - 1, f + radius); j++) {
      sum += novelty[j];
      sumSq += novelty[j] * novelty[j];
      count++;
    }
    const mean = sum / Math.max(1, count);
    const variance = Math.max(0, sumSq / Math.max(1, count) - mean * mean);
    const threshold = mean + k * Math.sqrt(variance);

    if (novelty[f] < threshold) continue;
    const local =
      novelty[f] >= novelty[f - 1] &&
      novelty[f] >= novelty[f + 1] &&
      novelty[f] >= novelty[Math.max(0, f - 2)] &&
      novelty[f] >= novelty[Math.min(frames - 1, f + 2)];
    if (!local) continue;
    const t = f * HOP_SECONDS;
    if (t - lastBeat < minGap) continue;
    beats.push(t);
    lastBeat = t;
  }

  if (maxNov < 1e-6) {
    return { beats: [], bpm: 0, duration: length / Math.max(1, sr) };
  }

  // Tempo from the autocorrelation of the onset envelope.
  let bestLag = 0;
  let bestScore = 0;
  const minLag = Math.round(0.28 / HOP_SECONDS);
  const maxLag = Math.round(1.6 / HOP_SECONDS);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let score = 0;
    for (let f = 0; f + lag < frames; f += 2) {
      score += novelty[f] * novelty[f + lag];
    }
    score /= frames - lag;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }

  let bpm = 0;
  if (bestLag > 0) {
    bpm = foldBpm(60 / (bestLag * HOP_SECONDS));
  } else if (beats.length > 4) {
    const gaps: number[] = [];
    for (let i = 1; i < beats.length; i++) gaps.push(beats[i] - beats[i - 1]);
    gaps.sort((a, b) => a - b);
    const median = gaps[Math.floor(gaps.length / 2)];
    if (median > 0) bpm = foldBpm(60 / median);
  }

  return {
    beats,
    bpm: Math.round(bpm),
    duration: length / Math.max(1, sr),
  };
}
