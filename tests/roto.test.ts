import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ROTO_TAU,
  combineMask,
  defaultRoto,
  featherRadiusPx,
  normalizeStroke,
  rasterizeStrokes,
  rotoActive,
  strokeWeightAt,
  type RotoStroke,
} from "../src/lib/roto.ts";

const fgStroke: RotoStroke = {
  sign: 1,
  size: 0.25,
  t: 2,
  points: [
    { x: 0.1, y: 0.5 },
    { x: 0.9, y: 0.5 },
  ],
};

describe("strokeWeightAt", () => {
  it("is 1 at the painted moment and decays symmetrically", () => {
    assert.equal(strokeWeightAt(fgStroke, 2), 1);
    const near = strokeWeightAt(fgStroke, 2 + ROTO_TAU);
    const nearBefore = strokeWeightAt(fgStroke, 2 - ROTO_TAU);
    assert.ok(Math.abs(near - Math.exp(-0.5)) < 1e-9);
    assert.equal(near, nearBefore);
    assert.ok(strokeWeightAt(fgStroke, 2 + 12) < 0.01);
  });
});

describe("normalizeStroke", () => {
  it("clamps points/size and drops non-finite points", () => {
    const s = normalizeStroke({
      sign: 1,
      size: 5,
      t: -3,
      points: [
        { x: 1.4, y: -0.2 },
        { x: Number.NaN, y: 0.5 },
      ],
    });
    assert.ok(s);
    assert.deepEqual(s!.points, [{ x: 1, y: 0 }]);
    assert.equal(s!.size, 0.5);
    assert.equal(s!.t, 0);
    assert.equal(
      normalizeStroke({ sign: 1, size: 0.1, t: 0, points: [] }),
      null,
    );
  });
});

describe("rasterizeStrokes", () => {
  it("paints a soft brush band for subject (+) strokes", () => {
    const { fg, bg } = rasterizeStrokes([fgStroke], 64, 64, 2);
    assert.ok(fg[32 * 64 + 32] > 0.9, "center of band is strong");
    assert.equal(fg[2 * 64 + 2], 0, "far corner untouched");
    assert.ok(bg.every((v) => v === 0), "no background paint");
  });

  it("paints into the background field for − strokes", () => {
    const bgStroke: RotoStroke = { ...fgStroke, sign: -1 };
    const { fg, bg } = rasterizeStrokes([bgStroke], 64, 64, 2);
    assert.ok(bg[32 * 64 + 32] > 0.9);
    assert.ok(fg.every((v) => v === 0));
  });

  it("fades out away from the painted moment", () => {
    const { fg } = rasterizeStrokes([fgStroke], 64, 64, 2 + 12);
    assert.ok(Math.max(...fg) < 0.05);
  });

  it("single tap paints a dot", () => {
    const tap: RotoStroke = {
      sign: 1,
      size: 0.3,
      t: 0,
      points: [{ x: 0.5, y: 0.5 }],
    };
    const { fg } = rasterizeStrokes([tap], 64, 64, 0);
    assert.ok(fg[32 * 64 + 32] > 0.9);
    assert.equal(fg[2 * 64 + 2], 0);
  });
});

describe("combineMask", () => {
  const fill = (n: number, v: number) => new Float32Array(n).fill(v);

  it("full subject paint forces 1, full background paint forces 0", () => {
    const ones = fill(16, 1);
    const zeros = fill(16, 0);
    assert.ok(combineMask(zeros, ones, zeros, 4, 4, 0).every((v) => v === 1));
    assert.ok(combineMask(ones, zeros, ones, 4, 4, 0).every((v) => v === 0));
  });

  it("blends proportionally over a 0.5 base", () => {
    const base = fill(16, 0.5);
    const half = fill(16, 0.5);
    const zeros = fill(16, 0);
    const out = combineMask(base, half, zeros, 4, 4, 0);
    assert.ok(Math.abs(out[0] - 0.75) < 1e-6);
    const out2 = combineMask(base, zeros, half, 4, 4, 0);
    assert.ok(Math.abs(out2[0] - 0.25) < 1e-6);
  });

  it("feather softens a hard step edge", () => {
    const w = 16;
    const h = 4;
    const base = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 8; x < w; x++) base[y * w + x] = 1;
    const zeros = fill(w * h, 0);
    const hard = combineMask(base, zeros, zeros, w, h, 0);
    assert.equal(hard[1 * w + 7], 0);
    const soft = combineMask(base, zeros, zeros, w, h, 3);
    const edge = soft[1 * w + 7];
    assert.ok(edge > 0 && edge < 0.5, `edge pixel softened (got ${edge})`);
  });
});

describe("config helpers", () => {
  it("featherRadiusPx scales with the smaller side", () => {
    assert.equal(featherRadiusPx(0, 320, 180), 0);
    assert.equal(featherRadiusPx(100, 320, 180), 9);
    assert.ok(featherRadiusPx(50, 320, 180) < featherRadiusPx(100, 320, 180));
  });

  it("defaultRoto + rotoActive gate on strokes", () => {
    const d = defaultRoto();
    assert.equal(d.enabled, true);
    assert.equal(rotoActive(d), false);
    assert.equal(rotoActive({ ...d, strokes: [fgStroke] }), true);
    assert.equal(rotoActive({ ...d, enabled: false, strokes: [fgStroke] }), false);
    assert.equal(rotoActive(undefined), false);
    assert.equal(rotoActive(null), false);
  });
});
