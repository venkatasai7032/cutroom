import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { speedOf, segDur, totalDuration, locate, fmtTime, seekSourceTime } from "../src/lib/timeline.ts";
import { toGray, ncc, findOffset } from "../src/lib/track.ts";
import { splitLayout, describeSplit } from "../src/lib/split.ts";

const baseSeg = { id: "s", clipId: "c", volume: 1, start: 0, end: 10, speed: 1 };

describe("timeline", () => {
  it("speedOf defaults to 1", () => {
    assert.equal(speedOf({ id: "s", clipId: "c", volume: 1, start: 0, end: 5 }), 1);
    assert.equal(speedOf({ id: "s", clipId: "c", volume: 1, start: 0, end: 5, speed: 2 }), 2);
  });

  it("segDur is length/speed", () => {
    assert.equal(segDur({ ...baseSeg, speed: 2 }), 5);
    assert.equal(segDur({ ...baseSeg, speed: 0.5 }), 20);
  });

  it("totalDuration sums segments", () => {
    assert.equal(totalDuration([baseSeg, baseSeg]), 20);
    assert.equal(totalDuration([]), 0);
  });

  it("locate returns null for empty timeline", () => {
    assert.equal(locate([], 5), null);
  });

  it("locate finds segment index and offset", () => {
    const tl = [baseSeg, { id: "s2", clipId: "c2", volume: 1, start: 10, end: 20, speed: 1 }];
    const hit = locate(tl, 12);
    assert.ok(hit);
    assert.equal(hit.index, 1);
    assert.equal(hit.offset, 2);
  });

  it("seekSourceTime reverses when reverse flag set", () => {
    assert.equal(seekSourceTime({ start: 0, end: 10, reverse: false }, 3), 3);
    assert.equal(seekSourceTime({ start: 0, end: 10, reverse: true }, 3), 7);
  });

  it("fmtTime formats seconds", () => {
    assert.equal(fmtTime(0), "0:00.0");
    assert.equal(fmtTime(61.5), "1:01.5");
    assert.equal(fmtTime(3661), "61:01.0");
  });
});

describe("track", () => {
  it("toGray produces a gray frame of correct length", () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]);
    const g = toGray(rgba, 2, 1);
    assert.equal(g.data.length, 2);
    assert.ok(g.data[0] >= 0 && g.data[0] <= 255);
  });

  it("ncc is 1 for identical signals", () => {
    const a = new Float32Array([1, 2, 3, 4, 5]);
    assert.equal(ncc(a, a), 1);
  });

  it("findOffset returns origin for identical content", () => {
    const g = toGray(new Uint8ClampedArray([128, 128, 128, 255, 128, 128, 128, 255]), 2, 1);
    const tmpl = new Float32Array([128, 128]);
    const best = findOffset(g, tmpl, 2, 1, { x: 0, y: 0 }, 0);
    assert.equal(best.x, 0);
    assert.equal(best.y, 0);
  });
});

describe("split", () => {
  it("splitLayout returns a layout for each preset", () => {
    for (const preset of ["side-by-side", "stacked", "pip-corner"] as const) {
      const layout = splitLayout(preset);
      assert.ok(layout.clip.scale > 0);
    }
  });

  it("describeSplit returns a non-empty string", () => {
    assert.ok(describeSplit("side-by-side").length > 0);
  });
});
