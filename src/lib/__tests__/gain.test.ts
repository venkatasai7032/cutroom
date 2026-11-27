import { describe, expect, it } from "vitest";
import { resolveGainAt, sampleGainCurve } from "../gain";

describe("resolveGainAt", () => {
  it("returns 1 with no keys", () => {
    expect(resolveGainAt(undefined, 3)).toBe(1);
    expect(resolveGainAt([], 3)).toBe(1);
  });
  it("holds first/last key outside range", () => {
    const keys = [
      { t: 2, gain: 0.5 },
      { t: 6, gain: 1.4 },
    ];
    expect(resolveGainAt(keys, 0)).toBe(0.5);
    expect(resolveGainAt(keys, 9)).toBe(1.4);
  });
  it("smoothsteps between keys and is monotonic", () => {
    const keys = [
      { t: 0, gain: 0 },
      { t: 4, gain: 1 },
    ];
    expect(resolveGainAt(keys, 2)).toBeCloseTo(0.5, 5);
    const mids = [1, 2, 3].map((t) => resolveGainAt(keys, t));
    expect(mids[0]).toBeLessThan(mids[1]);
    expect(mids[1]).toBeLessThan(mids[2]);
  });
  it("sorts unordered keys", () => {
    const keys = [
      { t: 4, gain: 1 },
      { t: 0, gain: 0 },
    ];
    expect(resolveGainAt(keys, 0)).toBe(0);
  });
});
describe("sampleGainCurve", () => {
  it("returns samples spanning duration", () => {
    const s = sampleGainCurve([{ t: 0, gain: 0.5 }], 10, 10);
    expect(s).toHaveLength(11);
    expect(s[0].gain).toBe(0.5);
    expect(s[10].t).toBe(10);
  });
});
