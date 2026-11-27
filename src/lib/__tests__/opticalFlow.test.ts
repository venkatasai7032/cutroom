import { describe, expect, it } from "vitest";
import {
  downscaleGray,
  estimateFlow,
  interpolateFrame,
  toGray,
} from "../opticalFlow";

// 128x128 — the square must span several 2px estimation blocks for SAD
// search and confidence weighting to behave like they do on real footage.
const W = 128;
const H = 128;

// Smooth object-space shading inside the square (correlated over the shift).
const tex = (u: number, v: number) =>
  Math.round(150 + 105 * (0.5 + 0.5 * Math.sin(u * 0.15 + v * 0.21)));

function frameWithSquare(boxX: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let i = 3; i < px.length; i += 4) px[i] = 255;
  for (let y = 48; y < 80; y++) {
    for (let x = boxX; x < boxX + 32; x++) {
      const v = tex(x - boxX, y - 48);
      const o = (y * W + x) * 4;
      px[o] = v;
      px[o + 1] = v;
      px[o + 2] = v;
    }
  }
  return px;
}

const a = frameWithSquare(8);
const b = frameWithSquare(24); // shifted +16 (half the square width)

const flow = estimateFlow(
  downscaleGray(toGray(a, W, H), W, H, 4),
  downscaleGray(toGray(b, W, H), W, H, 4),
  { block: 2, radius: 6, scale: 0.25 }
);

describe("opticalFlow (block-matching MCFI)", () => {
  it("recovers the translation between frames", () => {
    const good: number[] = [];
    for (let k = 0; k < flow.cost.length; k++) {
      if (flow.cost[k] < 25 && flow.act[k] > 8) good.push(flow.vx[k]);
    }
    expect(good.length).toBeGreaterThanOrEqual(4);
    good.sort((x, y) => x - y);
    const median = good[Math.floor(good.length / 2)];
    // +16 full-res px = +4 estimation px
    expect(median).toBeCloseTo(4, 0);
  });

  it("midpoint frame beats crossfade inside the motion path", () => {
    const mid = interpolateFrame(a, b, W, H, flow, 0.5);
    // Midpoint square: x 16..48, y 48..80. MCFI must leave fewer dark
    // pixels inside the path than a naive blend. Absolute sharpness can't
    // be asserted (bilinear flow + disocclusion), but MCFI is strictly
    // superior to crossfade there.
    let darkInside = 0;
    let crossfadeDark = 0;
    let brightOutside = 0;
    for (let y = 48; y < 80; y++) {
      for (let x = 0; x < W; x++) {
        const v = mid[(y * W + x) * 4];
        const cf = (a[(y * W + x) * 4] + b[(y * W + x) * 4]) / 2;
        const inside = x >= 16 && x < 48;
        if (inside && v < 120) darkInside++;
        if (inside && cf < 120) crossfadeDark++;
        if (!inside && v > 200) brightOutside++;
      }
    }
    expect(darkInside).toBeLessThan(crossfadeDark);
    expect(brightOutside).toBeLessThan(10);
  });

  it("beats plain crossfade on average brightness inside the motion path", () => {
    const mid = interpolateFrame(a, b, W, H, flow, 0.5);
    let mcfi = 0;
    let crossfade = 0;
    let n = 0;
    for (let y = 50; y < 78; y++) {
      for (let x = 18; x < 46; x++) {
        const o = (y * W + x) * 4;
        crossfade += (a[o] + b[o]) / 2;
        mcfi += mid[o];
        n++;
      }
    }
    // The moving texture must be reconstructed more faithfully than a blend.
    expect(mcfi / n).toBeGreaterThan(crossfade / n);
  });

  it("uniform frames interpolate to the same pixels", () => {
    const flatA = new Uint8ClampedArray(W * H * 4);
    const flatB = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < flatA.length; i += 4) {
      flatA[i] = 90; flatA[i + 1] = 90; flatA[i + 2] = 90; flatA[i + 3] = 255;
      flatB[i] = 140; flatB[i + 1] = 140; flatB[i + 2] = 140; flatB[i + 3] = 255;
    }
    const ga = toGray(flatA, W, H);
    const gb = toGray(flatB, W, H);
    const f = estimateFlow(
      downscaleGray(ga, W, H, 4),
      downscaleGray(gb, W, H, 4),
      { block: 2, radius: 6, scale: 0.25 }
    );
    const mid = interpolateFrame(flatA, flatB, W, H, f, 0.5);
    expect(mid[0]).toBeGreaterThan(100);
    expect(mid[0]).toBeLessThan(125);
    expect(mid[3]).toBe(255);
  });
});
