import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeVolumeKeys, gainAt, addVolumeKey, removeVolumeKey, nearestKey, curveSamples, curvePath, MAX_VOLUME_KEYS } from "../src/lib/volumeCurve.ts";
import { VOLUME_PRESETS, presetKeys } from "../src/lib/volumePresets.ts";
import { buildDuckCurve, duckAt, curveForRange } from "../src/lib/duck.ts";
import { duckLine } from "../src/lib/duckLine.ts";

describe("volumeCurve", () => {
  it("normalizeVolumeKeys returns undefined for non-array", () => {
    assert.equal(normalizeVolumeKeys(null), undefined);
    assert.equal(normalizeVolumeKeys("nope"), undefined);
    assert.equal(normalizeVolumeKeys([]), undefined);
  });

  it("normalizeVolumeKeys clamps u and gain to [0,1]", () => {
    const out = normalizeVolumeKeys([
      { u: -0.5, gain: 2 },
      { u: 0.5, gain: 0.5 },
      { u: 1.5, gain: -1 },
    ]);
    assert.ok(out);
    assert.equal(out[0].u, 0);
    assert.equal(out[0].gain, 1);
    assert.equal(out[2].u, 1);
    assert.equal(out[2].gain, 0);
  });

  it("gainAt returns fallback when no keys", () => {
    assert.equal(gainAt(undefined, 0.5), 1);
    assert.equal(gainAt([], 0.5, 0.3), 0.3);
  });

  it("gainAt interpolates between keys", () => {
    const keys = normalizeVolumeKeys([
      { u: 0, gain: 1 },
      { u: 1, gain: 0 },
    ]);
    assert.ok(keys);
    assert.equal(gainAt(keys, 0.5), 0.5);
    assert.equal(gainAt(keys, 0), 1);
    assert.equal(gainAt(keys, 1), 0);
  });

  it("addVolumeKey appends and sorts", () => {
    const out = addVolumeKey([], 0.5, 0.5);
    assert.equal(out.length, 1);
    assert.equal(out[0].u, 0.5);
  });

  it("addVolumeKey caps at MAX_VOLUME_KEYS", () => {
    let keys: { u: number; gain: number }[] = [];
    for (let i = 0; i < MAX_VOLUME_KEYS + 5; i++) {
      keys = addVolumeKey(keys, i / 1000, 0.5);
    }
    assert.equal(keys.length, MAX_VOLUME_KEYS);
  });

  it("removeVolumeKey removes by index", () => {
    const keys = normalizeVolumeKeys([
      { u: 0, gain: 1 },
      { u: 0.5, gain: 0.5 },
      { u: 1, gain: 0 },
    ]);
    assert.ok(keys);
    const out = removeVolumeKey(keys, 1);
    assert.ok(out);
    assert.equal(out.length, 2);
  });

  it("nearestKey returns -1 for empty", () => {
    assert.equal(nearestKey(undefined, 0.5), -1);
  });

  it("curveSamples returns a Float32Array of requested length", () => {
    const samples = curveSamples(undefined, 1, 16);
    assert.equal(samples.length, 16);
    for (let i = 0; i < samples.length; i++) {
      assert.equal(samples[i], 1);
    }
  });

  it("curvePath returns a non-empty SVG path string", () => {
    const p = curvePath(undefined, 0.5);
    assert.ok(p.startsWith("M0"));
    assert.ok(p.includes("L100"));
  });
});

describe("volumePresets", () => {
  it("VOLUME_PRESETS is non-empty and each has presetKeys", () => {
    assert.ok(VOLUME_PRESETS.length > 0);
    for (const preset of VOLUME_PRESETS) {
      const keys = presetKeys(preset.id);
      assert.ok(keys);
      assert.ok(keys.length > 0);
    }
  });

  it("presetKeys returns undefined for unknown id", () => {
    assert.equal(presetKeys("does-not-exist"), undefined);
  });
});

describe("duck", () => {
  it("buildDuckCurve returns Float32Array of envelope length", () => {
    const env = { values: new Float32Array([0.01, 0.05, 0.01]), hop: 0.02 };
    const curve = buildDuckCurve(env);
    assert.equal(curve.length, 3);
    assert.ok(curve[0] <= 1);
    assert.ok(curve[1] <= 1);
  });

  it("duckAt clamps to curve bounds", () => {
    const curve = new Float32Array([1, 0.5, 0.2]);
    assert.ok(Math.abs(duckAt(curve, 0.1, -1) - 1) < 1e-5);
    assert.ok(Math.abs(duckAt(curve, 0.1, 100) - 0.2) < 1e-5);
    assert.equal(duckAt(new Float32Array([]), 0.1, 0), 1);
  });

  it("curveForRange returns requested number of points", () => {
    const curve = new Float32Array([1, 1, 0.5, 0.5, 1]);
    const out = curveForRange(curve, 0.1, 0, 0.4, 8);
    assert.equal(out.length, 8);
  });
});

describe("duckLine", () => {
  it("duckLine returns empty for empty envelope", () => {
    assert.equal(duckLine(new Float32Array([]), 0.1, 0, 1).length, 0);
  });

  it("duckLine returns VolumeKey[] for a silent envelope", () => {
    const env = new Float32Array(10).fill(0.01);
    const keys = duckLine(env, 0.1, 0, 1);
    assert.ok(keys.length > 0);
    assert.ok(keys.every((k) => k.u >= 0 && k.u <= 1 && k.gain >= 0 && k.gain <= 1));
  });
});
