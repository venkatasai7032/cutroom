import { describe, expect, it } from "vitest";
import { spectralDenoise } from "../denoise";

// Deterministic PRNG so the test is stable.
let seed = 12345;
const rand = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff - 0.5;
};

const rms = (a: Float32Array) =>
  Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);

describe("spectralDenoise", () => {
  it("reduces steady noise floor energy while keeping length", () => {
    const sr = 44100;
    const n = sr; // 1 second
    const input = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const tone =
        i > 0.55 * sr && i < 0.8 * sr ? 0.35 * Math.sin((2 * Math.PI * 220 * i) / sr) : 0;
      input[i] = 0.08 * rand() + tone; // noise everywhere, tone in the back half
    }
    const out = spectralDenoise(input);
    expect(out.length).toBe(input.length);
    const quietIn = rms(input.slice(0, Math.floor(0.4 * sr)));
    const quietOut = rms(out.slice(0, Math.floor(0.4 * sr)));
    expect(quietOut).toBeLessThan(quietIn * 0.6);
  });

  it("returns a copy for very short inputs", () => {
    const tiny = new Float32Array([0.1, 0.2, 0.3]);
    const out = spectralDenoise(tiny);
    expect(Array.from(out)).toEqual([0.1, 0.2, 0.3].map((v) => Math.fround(v)));
    expect(out).not.toBe(tiny);
  });
});
