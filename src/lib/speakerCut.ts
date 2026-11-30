/**
 * Automatic multicam cutting: whoever is loudest is on screen.
 *
 * Each camera's loudness envelope is smoothed and normalised against its own
 * average (so a hotter mic is not automatically “the speaker”), then the
 * loudest camera wins — with hysteresis, so we only cut when a new angle has
 * been clearly louder for a while.
 */

export type SpeakerCut = { t: number; angle: number };

export type SpeakerPlanOptions = {
  /** Envelope hop in seconds. */
  hop: number;
  /** Never cut more often than this (seconds). Default 1.6 s. */
  minShot?: number;
  /** How much louder a challenger must be before we cut. Default 1.18. */
  margin?: number;
  /** Smoothing window, in envelope frames. Default 15 (~0.3 s at 20 ms). */
  smooth?: number;
  /** How long a challenger must stay loudest (seconds). Default 0.3 s. */
  hold?: number;
};

function smoothEnvelope(env: Float32Array, window: number): Float32Array {
  const w = Math.max(1, Math.round(window));
  const out = new Float32Array(env.length);
  let sum = 0;
  let lo = 0;
  for (let i = 0; i < env.length; i++) {
    sum += env[i] ?? 0;
    if (i - lo >= w) {
      sum -= env[lo] ?? 0;
      lo++;
    }
    out[i] = sum / (i - lo + 1);
  }
  return out;
}

/** Scales each envelope so its average is 1 (gain-independent comparison). */
function normalise(env: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < env.length; i++) sum += env[i] ?? 0;
  const mean = env.length ? sum / env.length : 0;
  const scale = mean > 1e-6 ? 1 / mean : 0;
  const out = new Float32Array(env.length);
  for (let i = 0; i < env.length; i++) out[i] = (env[i] ?? 0) * scale;
  return out;
}

export function planSpeakerCuts(
  envelopes: Float32Array[],
  opts: SpeakerPlanOptions
): SpeakerCut[] {
  const hop = opts.hop > 0 ? opts.hop : 0.02;
  const minShot = Math.max(0.2, opts.minShot ?? 1.6);
  const margin = Math.max(1, opts.margin ?? 1.18);
  const smooth = opts.smooth ?? 15;
  if (envelopes.length < 2) return [];

  const length = Math.min(...envelopes.map((e) => e.length));
  if (length < 4) return [];
  const scaled = envelopes.map((e) => normalise(smoothEnvelope(e, smooth)));
  const minFrames = Math.max(1, Math.round(minShot / hop));
  const holdFrames = Math.max(2, Math.round((opts.hold ?? 0.3) / hop));

  const cuts: SpeakerCut[] = [];
  let current = 0;
  // Start on the loudest camera in the first second.
  let bestStart = -Infinity;
  const head = Math.min(length, Math.round(1 / hop));
  for (let a = 0; a < scaled.length; a++) {
    let sum = 0;
    for (let i = 0; i < head; i++) sum += scaled[a]![i] ?? 0;
    if (sum > bestStart) {
      bestStart = sum;
      current = a;
    }
  }
  cuts.push({ t: 0, angle: current });

  let candidate = -1;
  let candidateFrames = 0;
  let sinceCut = 0;

  for (let i = 0; i < length; i++) {
    sinceCut++;
    let loudest = current;
    for (let a = 0; a < scaled.length; a++) {
      if ((scaled[a]![i] ?? 0) > (scaled[loudest]![i] ?? 0)) loudest = a;
    }
    if (loudest !== current) {
      const ratio =
        (scaled[loudest]![i] ?? 0) / Math.max(1e-6, scaled[current]![i] ?? 0);
      if (ratio >= margin) {
        if (candidate === loudest) candidateFrames++;
        else {
          candidate = loudest;
          candidateFrames = 1;
        }
        if (candidateFrames >= holdFrames && sinceCut >= minFrames) {
          cuts.push({ t: Math.round(i * hop * 1000) / 1000, angle: loudest });
          current = loudest;
          candidate = -1;
          candidateFrames = 0;
          sinceCut = 0;
        }
      } else {
        candidate = -1;
        candidateFrames = 0;
      }
    } else {
      candidate = -1;
      candidateFrames = 0;
    }
  }
  return cuts;
}

/** Shifts an envelope so frame 0 sits on master time 0. */
export function alignEnvelope(
  env: Float32Array,
  offsetSeconds: number,
  hop: number
): Float32Array {
  const shift = Math.round(offsetSeconds / hop);
  if (shift === 0) return env;
  const out = new Float32Array(env.length);
  for (let i = 0; i < env.length; i++) {
    const src = i + shift;
    out[i] = src >= 0 && src < env.length ? env[src] ?? 0 : 0;
  }
  return out;
}
