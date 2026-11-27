/**
 * Audio effects rack — EQ (low/mid/high), compressor, convolver reverb and
 * tape-style pitch shift. Shared by preview playback (MediaElementAudioSource)
 * and offline export (OfflineAudioContext), so both paths sound the same.
 *
 * Honest caveats:
 * - Pitch is tape-style: shifting it also re-times the clip (it does not
 *   preserve duration/formants like CapCut's pitch algorithm).
 * - Reverb uses a generated noise-decay impulse (no external IR files).
 * - EQ is a fixed 220 Hz / 1 kHz / 5.5 kHz three-band.
 */

export type AudioFx = {
  /** dB, -12..+12 at 220 Hz (lowshelf). */
  eqLow?: number;
  /** dB, -12..+12 at 1 kHz (peaking). */
  eqMid?: number;
  /** dB, -12..+12 at 5.5 kHz (highshelf). */
  eqHigh?: number;
  /** 0..1 — maps to compressor threshold/ratio. */
  compress?: number;
  /** 0..1 wet mix of generated-impulse reverb. */
  reverb?: number;
  /** Semitones, -12..+12. Tape-style: re-times the clip. */
  pitch?: number;
};

export const VOICE_PRESETS: { id: string; label: string; fx?: AudioFx }[] = [
  { id: "normal", label: "Normal" },
  { id: "chipmunk", label: "Chipmunk", fx: { pitch: 5, eqHigh: 4, compress: 0.35 } },
  { id: "deep", label: "Deep", fx: { pitch: -5, eqLow: 5, compress: 0.2 } },
  { id: "radio", label: "Radio", fx: { eqLow: -9, eqMid: 5, eqHigh: -10, compress: 0.6 } },
  { id: "telephone", label: "Telephone", fx: { eqLow: -12, eqMid: 7, eqHigh: -6, compress: 0.7 } },
  { id: "hall", label: "Hall reverb", fx: { reverb: 0.4 } },
  { id: "robot", label: "Robot", fx: { pitch: 3, eqMid: 6, eqLow: -6, eqHigh: -4, compress: 0.5 } },
];

export const pitchRate = (fx?: AudioFx) =>
  fx?.pitch ? Math.pow(2, fx.pitch / 12) : 1;

export const fxSignature = (fx?: AudioFx) =>
  fx ? JSON.stringify(fx, Object.keys(fx).sort()) : "off";

export const hasAudioFx = (fx?: AudioFx) =>
  !!fx &&
  ((fx.eqLow ?? 0) !== 0 ||
    (fx.eqMid ?? 0) !== 0 ||
    (fx.eqHigh ?? 0) !== 0 ||
    (fx.compress ?? 0) > 0 ||
    (fx.reverb ?? 0) > 0 ||
    (fx.pitch ?? 0) !== 0);

// Deterministic noise-decay impulse, cached per audio context.
const impulseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function impulse(ctx: BaseAudioContext): AudioBuffer {
  const cached = impulseCache.get(ctx);
  if (cached) return cached;
  const seconds = 1.9;
  const decay = 2.6;
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const rand = mulberry32(1337);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      d[i] = (rand() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  impulseCache.set(ctx, buf);
  return buf;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Build the rack: input → lowshelf → peaking → highshelf → (compressor) →
 * (dry | convolver wet) → destination. Returns { input, terminal } so the
 * caller can disconnect the terminal when rebuilding the chain.
 */
export function applyRack(
  ctx: BaseAudioContext,
  destination: AudioNode,
  fx?: AudioFx
): { input: AudioNode; terminal: AudioNode } {
  const input = ctx.createGain();
  const low = ctx.createBiquadFilter();
  low.type = "lowshelf";
  low.frequency.value = 220;
  low.gain.value = fx?.eqLow ?? 0;
  const mid = ctx.createBiquadFilter();
  mid.type = "peaking";
  mid.frequency.value = 1000;
  mid.Q.value = 0.9;
  mid.gain.value = fx?.eqMid ?? 0;
  const high = ctx.createBiquadFilter();
  high.type = "highshelf";
  high.frequency.value = 5500;
  high.gain.value = fx?.eqHigh ?? 0;
  input.connect(low);
  low.connect(mid);
  mid.connect(high);

  let node: AudioNode = high;
  const c = fx?.compress ?? 0;
  if (c > 0.001) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = lerp(-8, -42, c);
    comp.knee.value = 12;
    comp.ratio.value = lerp(1.5, 12, c);
    comp.attack.value = 0.005;
    comp.release.value = 0.18;
    node.connect(comp);
    node = comp;
  }

  const wet = fx?.reverb ?? 0;
  if (wet > 0.001) {
    const out = ctx.createGain();
    const dry = ctx.createGain();
    const wetG = ctx.createGain();
    dry.gain.value = 1 - 0.65 * wet;
    wetG.gain.value = wet * 0.85;
    const conv = ctx.createConvolver();
    conv.buffer = impulse(ctx);
    node.connect(dry);
    node.connect(conv);
    conv.connect(wetG);
    dry.connect(out);
    wetG.connect(out);
    out.connect(destination);
    return { input, terminal: out };
  }

  node.connect(destination);
  return { input, terminal: node };
}

// Shared preview AudioContext (created lazily on the first play gesture).
let previewCtx: AudioContext | null = null;

export function getPreviewAudioContext(): AudioContext {
  if (!previewCtx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    previewCtx = new Ctor();
  }
  if (previewCtx.state === "suspended") void previewCtx.resume();
  return previewCtx;
}
