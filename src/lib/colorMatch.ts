/**
 * Auto colour match: compare the average colour of two frames and work out the
 * temperature / tint / brightness / saturation nudges that bring the second one
 * in line with the first. Pure maths so it can be tested without a canvas.
 */
import type { Fx } from "../store/editorStore";
import { sanitizeFx } from "./plugins";

export type FrameStats = {
  /** Average channel values, 0 - 255. */
  r: number;
  g: number;
  b: number;
  /** Perceived brightness, 0 - 255. */
  luma: number;
  /** Colourfulness proxy, 0 - 255. */
  chroma: number;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function frameStats(data: ArrayLike<number>, stride = 4): FrameStats {
  const count = Math.max(1, Math.floor(data.length / stride));
  let r = 0;
  let g = 0;
  let b = 0;
  let chroma = 0;
  for (let i = 0; i < count; i++) {
    const o = i * stride;
    const rr = data[o] ?? 0;
    const gg = data[o + 1] ?? 0;
    const bb = data[o + 2] ?? 0;
    r += rr;
    g += gg;
    b += bb;
    chroma += Math.max(rr, gg, bb) - Math.min(rr, gg, bb);
  }
  r /= count;
  g /= count;
  b /= count;
  chroma /= count;
  return { r, g, b, luma: 0.299 * r + 0.587 * g + 0.114 * b, chroma };
}

/** Stats from a flat grey frame are useless as a reference. */
export function statsUsable(stats: FrameStats): boolean {
  return stats.luma > 3 && Number.isFinite(stats.luma);
}

/** Warm/cool bias: positive means the reds sit above the blues. */
export function temperatureBias(stats: FrameStats): number {
  const luma = Math.max(1, stats.luma);
  return (stats.r - stats.b) / luma;
}

/** Green/magenta bias: positive means green sits above the red/blue average. */
export function tintBias(stats: FrameStats): number {
  const luma = Math.max(1, stats.luma);
  return (stats.g - (stats.r + stats.b) / 2) / luma;
}

/**
 * Returns the effect patch that moves `src` towards `ref`, applied on top of
 * whatever look the clip already has.
 */
export function matchLook(
  src: FrameStats,
  ref: FrameStats,
  current: Partial<Fx> = {}
): { fx: Partial<Fx>; strength: number } {
  const base = sanitizeFx(current);
  if (!statsUsable(src) || !statsUsable(ref)) {
    return { fx: {}, strength: 0 };
  }

  const lumaRatio = clamp(ref.luma / Math.max(1, src.luma), 0.6, 1.7);
  const brightness = clamp((base.brightness ?? 1) * lumaRatio, 0.2, 2);

  const baseTemp = base.temperature ?? 0;
  const tempDelta = (temperatureBias(ref) - temperatureBias(src)) * 140;
  const temperature = clamp(baseTemp + tempDelta, -100, 100);

  const baseTint = base.tint ?? 0;
  const tintDelta = (tintBias(ref) - tintBias(src)) * 120;
  const tint = clamp(baseTint + tintDelta, -100, 100);

  const chromaRatio = clamp(
    ref.chroma / Math.max(1, src.chroma),
    0.6,
    1.7
  );
  const saturation = clamp((base.saturation ?? 1) * chromaRatio, 0, 3);

  const fx: Partial<Fx> = {};
  if (Math.abs(brightness - (base.brightness ?? 1)) > 0.01) fx.brightness = brightness;
  if (Math.abs(temperature - baseTemp) > 0.5) fx.temperature = temperature;
  if (Math.abs(tint - baseTint) > 0.5) fx.tint = tint;
  if (Math.abs(saturation - (base.saturation ?? 1)) > 0.01) fx.saturation = saturation;

  // How much work the match had to do, 0 - 1, for a friendly message.
  const strength = clamp(
    Math.abs(Math.log(lumaRatio)) * 2 +
      Math.abs(tempDelta) / 100 +
      Math.abs(tintDelta) / 100 +
      Math.abs(Math.log(chromaRatio)),
    0,
    1
  );
  return { fx, strength };
}
