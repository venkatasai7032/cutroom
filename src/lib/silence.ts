/**
 * Silence detection for voice tracks (CapCut-style "Remove silences").
 * Pure analysis — feed it a mono Float32Array and a sample rate.
 */

export type SilenceCut = { start: number; end: number };

export type SilenceOptions = {
  /** Minimum silent run length to cut (seconds, default 0.45). */
  minSilence?: number;
  /** Padding kept on each side of a cut (seconds, default 0.08). */
  pad?: number;
  /** Absolute RMS floor for "loud" frames (default 0.004). */
  absFloor?: number;
};

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const i = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((p / 100) * (sorted.length - 1)))
  );
  return sorted[i];
}

export function findSilences(
  samples: Float32Array,
  sampleRate: number,
  opts: SilenceOptions = {}
): SilenceCut[] {
  const minSilence = opts.minSilence ?? 0.45;
  const pad = opts.pad ?? 0.08;
  const absFloor = opts.absFloor ?? 0.004;

  const win = 1024;
  const hop = 512;
  if (samples.length < win * 2 || sampleRate <= 0) return [];

  const rms: number[] = [];
  for (let i = 0; i + win <= samples.length; i += hop) {
    let sum = 0;
    for (let j = i; j < i + win; j++) {
      const v = samples[j];
      sum += v * v;
    }
    rms.push(Math.sqrt(sum / win));
  }
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = percentile(sorted, 15);
  const threshold = Math.max(floor * 2.2, absFloor);
  const peak = sorted[sorted.length - 1];
  if (peak < threshold * 1.5) {
    // Entire buffer is (near) silence — caller decides what to do.
    return [];
  }

  const frameSec = hop / sampleRate;
  const cuts: SilenceCut[] = [];
  let runStart = -1;
  for (let i = 0; i < rms.length; i++) {
    const silent = rms[i] < threshold;
    if (silent && runStart < 0) runStart = i;
    if (!silent && runStart >= 0) {
      pushCut(runStart, i);
      runStart = -1;
    }
  }
  if (runStart >= 0) pushCut(runStart, rms.length);

  function pushCut(a: number, b: number) {
    const start = Math.max(0, a * frameSec - pad);
    const end = Math.min(samples.length / sampleRate, b * frameSec + pad);
    if (end - start >= minSilence) cuts.push({ start, end });
  }
  return cuts;
}

/** Browser helper: fetch + decode + downmix to mono. */
export async function monoFromUrl(
  url: string
): Promise<{ samples: Float32Array; sampleRate: number } | null> {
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
    return { samples: mono, sampleRate: buf.sampleRate };
  } catch {
    return null;
  } finally {
    void ctx.close().catch(() => {});
  }
}
