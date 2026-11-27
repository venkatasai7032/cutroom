import { describe, expect, it } from "vitest";
import { rampFactor, rampProgress, rampSourceTime } from "../speedramp";

describe("speed ramp curves", () => {
  const N = 1000;
  for (const kind of ["in", "out", "punch"] as const) {
    it(`${kind}: mean rate ≈ 1 over the clip`, () => {
      let sum = 0;
      for (let i = 0; i < N; i++) sum += rampFactor(kind, (i + 0.5) / N);
      expect(sum / N).toBeCloseTo(1, 2);
    });

    it(`${kind}: cumulative progress is monotonic and hits 0→1`, () => {
      expect(rampProgress(kind, 0)).toBeCloseTo(0, 6);
      expect(rampProgress(kind, 1)).toBeCloseTo(1, 3);
      let prev = -1;
      for (let i = 0; i <= 100; i++) {
        const p = rampProgress(kind, i / 100);
        expect(p).toBeGreaterThanOrEqual(prev);
        prev = p;
      }
    });
  }

  it("ramp-in starts slow (source advances less) and ends fast", () => {
    const firstHalf = rampSourceTime("in", 0.5, 0, 10);
    const linear = 5;
    expect(firstHalf).toBeLessThan(linear);
    const end = rampSourceTime("in", 1, 0, 10);
    expect(end).toBeCloseTo(10, 5);
  });

  it("ramp-out starts fast and ends slow", () => {
    const firstHalf = rampSourceTime("out", 0.5, 0, 10);
    expect(firstHalf).toBeGreaterThan(5);
  });

  it("constant speed when no ramp set", () => {
    expect(rampSourceTime(undefined, 0.25, 2, 6)).toBeCloseTo(3);
  });
});
