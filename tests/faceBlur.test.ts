import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { blurTrack, patchAt } from "../src/lib/faceBlur.ts";

const s = (t: number, cx: number, cy: number, coverage: number) => ({
  t,
  cx,
  cy,
  coverage,
});

describe("blurTrack", () => {
  it("returns empty when no face was ever detected", () => {
    assert.deepEqual(blurTrack([s(0, 0.5, 0.5, 0), s(1, 0.5, 0.5, 0)]), []);
  });

  it("sizes the patch from face coverage and smooths jitter", () => {
    const patch = blurTrack(
      [s(0, 0.5, 0.4, 0.09), s(0.5, 0.56, 0.4, 0.09), s(1, 0.5, 0.4, 0.09)],
      { sizeMul: 1 },
    );
    assert.equal(patch.length, 3);
    // sqrt(0.09)=0.3 side → r = 0.15
    assert.ok(Math.abs(patch[0]!.r - 0.15) < 1e-9);
    // middle x smoothed toward neighbours: (0.5+0.56+0.5)/3 ≈ 0.52
    assert.ok(Math.abs(patch[1]!.cx - 0.52) < 0.01);
  });

  it("holds position across missed detections", () => {
    const patch = blurTrack([
      s(0, 0.4, 0.5, 0.16),
      s(0.5, 0.5, 0.5, 0),
      s(1, 0.6, 0.5, 0.16),
    ]);
    assert.equal(patch[1]!.present, false);
    assert.ok(Math.abs(patch[1]!.cx - 0.4) < 1e-9);
  });
});

describe("patchAt", () => {
  it("interpolates between samples and clamps at the ends", () => {
    const patch = blurTrack([s(0, 0.2, 0.5, 0.25), s(2, 0.6, 0.5, 0.25)], {
      sizeMul: 1,
    });
    assert.ok(Math.abs(patchAt(patch, 1)!.cx - 0.4) < 0.01);
    assert.equal(patchAt(patch, -5)!.cx, patch[0]!.cx);
    assert.equal(patchAt(patch, 99)!.cx, patch[patch.length - 1]!.cx);
    assert.equal(patchAt([], 1), null);
  });
});
