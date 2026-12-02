"use client";

/**
 * Voice enhance: a small broadcast-style dialogue chain built from Web Audio
 * biquads, so it runs identically in the preview and in the export without any
 * server round trip.
 *
 * high shelf +2.5 dB @ 9.5 kHz   air
 * peaking     +4.5 dB @ 3.4 kHz  presence
 * peaking     -2.5 dB @ 260 Hz   mud
 * highpass      85 Hz            rumble
 * compressor -22 dB, 3:1         levelling
 */

export type FilterSpec = {
  type: BiquadFilterType;
  freq: number;
  q: number;
  gain: number;
};

export type VoiceSpecs = {
  filters: FilterSpec[];
  comp: { threshold: number; ratio: number; knee: number; attack: number; release: number };
};

/** Filter settings for the given state. Off is a true bypass, not a mute. */
export function voiceEqSpecs(enabled: boolean): VoiceSpecs {
  return {
    filters: [
      { type: "highshelf", freq: 9500, q: 0.707, gain: enabled ? 2.5 : 0 },
      { type: "peaking", freq: 3400, q: 1.1, gain: enabled ? 4.5 : 0 },
      { type: "peaking", freq: 260, q: 1, gain: enabled ? -2.5 : 0 },
      { type: "highpass", freq: enabled ? 85 : 5, q: 0.707, gain: 0 },
    ],
    comp: {
      threshold: enabled ? -22 : 0,
      ratio: enabled ? 3 : 1,
      knee: enabled ? 8 : 0,
      attack: 0.01,
      release: enabled ? 0.25 : 0.1,
    },
  };
}

/** Biquad coefficients in Web Audio's "RBJ cookbook" normalisation. */
export function biquadCoeffs(
  spec: FilterSpec,
  sampleRate: number
): { b0: number; b1: number; b2: number; a1: number; a2: number } {
  const w0 = (2 * Math.PI * Math.min(spec.freq, sampleRate / 2 - 1)) / sampleRate;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const q = Math.max(0.0001, spec.q);
  const A = Math.pow(10, spec.gain / 40);
  const alpha = sin / (2 * q);
  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;
  switch (spec.type) {
    case "highpass":
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = (1 + cos) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
      break;
    case "peaking":
      b0 = 1 + alpha * A;
      b1 = -2 * cos;
      b2 = 1 - alpha * A;
      a0 = 1 + alpha / A;
      a1 = -2 * cos;
      a2 = 1 - alpha / A;
      break;
    case "highshelf": {
      const s = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 + (A - 1) * cos + s);
      b1 = -2 * A * (A - 1 + (A + 1) * cos);
      b2 = A * (A + 1 + (A - 1) * cos - s);
      a0 = A + 1 - (A - 1) * cos + s;
      a1 = 2 * (A - 1 - (A + 1) * cos);
      a2 = A + 1 - (A - 1) * cos - s;
      break;
    }
    case "lowshelf": {
      const s = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 - (A - 1) * cos + s);
      b1 = 2 * A * (A - 1 - (A + 1) * cos);
      b2 = A * (A + 1 - (A - 1) * cos - s);
      a0 = A + 1 + (A - 1) * cos + s;
      a1 = -2 * (A - 1 + (A + 1) * cos);
      a2 = A + 1 + (A - 1) * cos - s;
      break;
    }
    default:
      break;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

/** Magnitude response of one filter at `freq`, in dB. */
export function responseDb(spec: FilterSpec, freq: number, sampleRate = 48000): number {
  const { b0, b1, b2, a1, a2 } = biquadCoeffs(spec, sampleRate);
  const w = (2 * Math.PI * freq) / sampleRate;
  const cr = Math.cos(w);
  const sr = Math.sin(w);
  const c2 = Math.cos(2 * w);
  const s2 = Math.sin(2 * w);
  const nr = b0 + b1 * cr + b2 * c2;
  const ni = -(b1 * sr + b2 * s2);
  const dr = 1 + a1 * cr + a2 * c2;
  const di = -(a1 * sr + a2 * s2);
  const mag = Math.sqrt((nr * nr + ni * ni) / Math.max(1e-12, dr * dr + di * di));
  return 20 * Math.log10(Math.max(1e-6, mag));
}

/** Total chain response (sum of the filters in dB). */
export function chainDb(enabled: boolean, freq: number, sampleRate = 48000): number {
  return voiceEqSpecs(enabled).filters.reduce(
    (sum, spec) => sum + responseDb(spec, freq, sampleRate),
    0
  );
}

type Chain = { input: AudioNode; output: AudioNode; filters: BiquadFilterNode[]; comp: DynamicsCompressorNode };

/** Builds a connected chain; feed audio into `.input`, take audio from `.output`. */
export function buildVoiceChain(ctx: BaseAudioContext, enabled: boolean): Chain {
  const specs = voiceEqSpecs(enabled);
  const filters = specs.filters.map((spec) => {
    const node = ctx.createBiquadFilter();
    node.type = spec.type;
    node.frequency.value = spec.freq;
    node.Q.value = spec.q;
    node.gain.value = spec.gain;
    return node;
  });
  const comp = ctx.createDynamicsCompressor();
  applyComp(comp, specs);
  let prev: AudioNode | null = null;
  for (const f of filters) {
    if (prev) prev.connect(f);
    prev = f;
  }
  const input = filters[0];
  const last = filters[filters.length - 1];
  last.connect(comp);
  return { input, output: comp, filters, comp };
}

function applyComp(comp: DynamicsCompressorNode, specs: VoiceSpecs) {
  comp.threshold.value = specs.comp.threshold;
  comp.ratio.value = specs.comp.ratio;
  comp.knee.value = specs.comp.knee;
  comp.attack.value = specs.comp.attack;
  comp.release.value = specs.comp.release;
}

/** Re-tunes an existing chain when the toggle flips, without re-wiring. */
export function retuneVoiceChain(chain: Chain, enabled: boolean) {
  const specs = voiceEqSpecs(enabled);
  specs.filters.forEach((spec, i) => {
    const node = chain.filters[i];
    node.type = spec.type;
    node.frequency.value = spec.freq;
    node.Q.value = spec.q;
    node.gain.value = spec.gain;
  });
  applyComp(chain.comp, specs);
}

// --- preview plumbing -------------------------------------------------------

let previewCtx: AudioContext | null = null;
type PreviewEntry = { el: HTMLMediaElement; chain: Chain };
const entries: PreviewEntry[] = [];
const attached = new WeakSet<HTMLMediaElement>();

/** Routes a preview <video>/<audio> element through the dialogue chain once. */
export function attachVoiceEq(el: HTMLMediaElement): void {
  if (attached.has(el) || typeof window === "undefined") return;
  try {
    const ctx = previewCtx ?? (previewCtx = new AudioContext());
    const source = ctx.createMediaElementSource(el);
    const chain = buildVoiceChain(ctx, true);
    source.connect(chain.input);
    chain.output.connect(ctx.destination);
    attached.add(el);
    entries.push({ el, chain });
  } catch {
    // Element already captured by another node — leave the native path alone.
  }
}

export function setPreviewVoiceEq(enabled: boolean): void {
  for (const entry of entries) retuneVoiceChain(entry.chain, enabled);
  if (previewCtx?.state === "suspended") void previewCtx.resume();
}

export function previewVoiceCtx(): AudioContext | null {
  return previewCtx;
}
