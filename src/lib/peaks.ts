let ctx: AudioContext | null = null;
const cache = new Map<string, Float32Array | null>();
const pending = new Map<string, Promise<Float32Array | null>>();

function context(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

async function decode(url: string): Promise<AudioBuffer | null> {
  try {
    const data = await (await fetch(url)).arrayBuffer();
    return await (
      context().decodeAudioData(data)
    );
  } catch {
    return null;
  }
}

/**
 * Returns normalised peak buckets (0 - 1) for an audio or video URL. Decoded
 * once per URL and cached, so the timeline can draw real waveforms.
 */
export function getPeaks(url: string, buckets = 1200): Promise<Float32Array | null> {
  const key = `${url}|${buckets}`;
  const hit = cache.get(key);
  if (hit !== undefined) return Promise.resolve(hit);
  const running = pending.get(key);
  if (running) return running;

  const job = (async () => {
    const buf = await decode(url);
    if (!buf) {
      cache.set(key, null);
      return null;
    }
    const ch = buf.getChannelData(0);
    const size = Math.max(1, Math.floor(ch.length / buckets));
    const out = new Float32Array(buckets);
    let max = 0;
    for (let i = 0; i < buckets; i++) {
      const from = i * size;
      const to = Math.min(ch.length, from + size);
      let peak = 0;
      for (let j = from; j < to; j += 4) {
        const v = Math.abs(ch[j]);
        if (v > peak) peak = v;
      }
      out[i] = peak;
      if (peak > max) max = peak;
    }
    if (max > 0.0001) {
      for (let i = 0; i < out.length; i++) out[i] = out[i] / max;
    }
    cache.set(key, out);
    pending.delete(key);
    return out;
  })();

  pending.set(key, job);
  return job;
}

/** Decoded audio buffer for a URL (cached). Used by the silence remover. */
const bufferCache = new Map<string, AudioBuffer | null>();
const bufferPending = new Map<string, Promise<AudioBuffer | null>>();

export function getAudioBuffer(url: string): Promise<AudioBuffer | null> {
  const hit = bufferCache.get(url);
  if (hit !== undefined) return Promise.resolve(hit);
  const running = bufferPending.get(url);
  if (running) return running;
  const job = decode(url).then((b) => {
    bufferCache.set(url, b);
    bufferPending.delete(url);
    return b;
  });
  bufferPending.set(url, job);
  return job;
}
