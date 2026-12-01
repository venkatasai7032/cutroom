import { describe, it } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node --experimental-strip-types requires explicit .ts extension
import { bezierEase, easeWith, normalizeCurve } from "../src/lib/easing.ts";
// @ts-expect-error Node --experimental-strip-types requires explicit .ts extension
import { srtTime } from "../src/lib/srt.ts";

describe("easing", () => {
  it("clamps endpoints to 0 and 1", () => {
    assert.equal(bezierEase(0, [0.42, 0, 0.58, 1]), 0);
    assert.equal(bezierEase(1, [0.42, 0, 0.58, 1]), 1);
  });

  it("normalizes out-of-range control points", () => {
    const c = normalizeCurve([-0.5, -2, 1.5, 3]);
    assert.ok(c !== null);
    assert.equal(c[0], 0);
    assert.equal(c[1], -1);
    assert.equal(c[2], 1);
    assert.equal(c[3], 2);
  });

  it("prefers curve over named ease", () => {
    const linear = easeWith(0.5, "ease-in", [0, 0, 1, 1]);
    assert.ok(Math.abs(linear - 0.5) < 0.01);
  });
});

describe("srt", () => {
  it("formats seconds as SRT timestamps", () => {
    assert.equal(srtTime(0), "00:00:00,000");
    assert.equal(srtTime(65.5), "00:01:05,500");
    assert.equal(srtTime(-2), "00:00:00,000");
  });
});
