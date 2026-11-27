/**
 * Decode an audio/video URL once and cache downsampled peak amplitudes
 * (0..1) for drawing waveforms. Never throws — callers get null on failure.
 */
const cache = new Map<string, Float32Array | null>();
const pending = new Map<string, Promise<Float32Array | null>>();

export function getPeaks(
  url: string,
  buckets = 600
): Promise<Float32Array | null> {
  const cached = cache.get(url);
  if (cached !== undefined) return Promise.resolve(cached);
  const inflight = pending.get(url);
  if (inflight) return inflight;

  const job = (async () => {
    let ctx: AudioContext | null = null;
    try {
      const data = await (await fetch(url)).arrayBuffer();
      // A plain (suspendable) context is fine; close it when done.
      ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(data);
      const per = Math.max(1, Math.floor(buf.length / buckets));
      const total = Math.ceil(buf.length / per);
      const peaks = new Float32Array(total);
      const ch0 = buf.getChannelData(0);
      const ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
      for (let i = 0; i < total; i++) {
        const from = i * per;
        const to = Math.min(buf.length, from + per);
        let max = 0;
        for (let j = from; j < to; j += 8) {
          const a = Math.abs(ch0[j]);
          const b = ch1 ? Math.abs(ch1[j]) : a;
          const v = (a + b) / 2;
          if (v > max) max = v;
        }
        peaks[i] = max;
      }
      cache.set(url, peaks);
      return peaks;
    } catch {
      cache.set(url, null);
      return null;
    } finally {
      if (ctx) void ctx.close().catch(() => {});
      pending.delete(url);
    }
  })();

  pending.set(url, job);
  return job;
}

/** Slice the [offset, offset+dur] window of a peak buffer. */
export function slicePeaks(
  peaks: Float32Array,
  clipDuration: number,
  offset: number,
  dur: number
): Float32Array {
  if (clipDuration <= 0) return peaks;
  const start = Math.max(
    0,
    Math.floor((offset / clipDuration) * peaks.length)
  );
  const end = Math.min(
    peaks.length,
    Math.max(
      start + 1,
      Math.floor(((offset + dur) / clipDuration) * peaks.length)
    )
  );
  return peaks.subarray(start, end);
}
