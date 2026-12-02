import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { silentRuns } from "../src/lib/silenceRuns.ts";
import { SNAP_DEFAULTS, boundaryTimes, energyAt, snapToQuiet } from "../src/lib/cutSnap.ts";

describe("silenceRuns", () => {
  it("returns empty for no channels", () => {
    assert.equal(silentRuns({ channels: [], sampleRate: 44100, from: 0, to: 1, threshold: 0.01, minSilence: 0.1 }).length, 0);
  });

  it("returns empty for non-positive span", () => {
    const ch = [new Float32Array([0.001, 0.001])];
    assert.equal(silentRuns({ channels: ch, sampleRate: 44100, from: 1, to: 1, threshold: 0.01, minSilence: 0.1 }).length, 0);
  });

  it("detects a silent run in a mostly-silent channel", () => {
    // 1 second at 1000 Hz, first 0.5s silent then loud
    const sr = 1000;
    const data = new Float32Array(sr);
    for (let i = 0; i < sr / 2; i++) data[i] = 0.001;
    for (let i = sr / 2; i < sr; i++) data[i] = 0.5;
    const runs = silentRuns({
      channels: [data],
      sampleRate: sr,
      from: 0,
      to: 1,
      threshold: 0.01,
      minSilence: 0.05,
      window: 0.02,
    });
    assert.ok(runs.length > 0);
    assert.equal(runs[0].start, 0);
  });

  it("respects minSilence to ignore tiny gaps", () => {
    const sr = 1000;
    const data = new Float32Array(sr).fill(0.5);
    const runs = silentRuns({
      channels: [data],
      sampleRate: sr,
      from: 0,
      to: 1,
      threshold: 0.01,
      minSilence: 10, // longer than the whole clip
    });
    assert.equal(runs.length, 0);
  });
});

describe("cutSnap", () => {
  it("SNAP_DEFAULTS has expected values", () => {
    assert.equal(SNAP_DEFAULTS.radius, 0.16);
    assert.equal(SNAP_DEFAULTS.minGap, 0.24);
  });

  it("boundaryTimes returns internal boundaries", () => {
    const tl = [
      { start: 0, end: 4, speed: 1 },
      { start: 4, end: 8, speed: 1 },
      { start: 8, end: 12, speed: 1 },
    ];
    const bounds = boundaryTimes(tl);
    assert.deepEqual(bounds, [4, 8]);
  });

  it("boundaryTimes respects speed", () => {
    const tl = [
      { start: 0, end: 10, speed: 2 }, // 5s output
      { start: 10, end: 20, speed: 1 }, // 10s output
    ];
    assert.deepEqual(boundaryTimes(tl), [5]);
  });

  it("energyAt clamps to envelope bounds", () => {
    const env = new Float32Array([0.1, 0.5, 0.9]);
    assert.ok(Math.abs(energyAt(env, 0.1, -100) - 0.1) < 1e-5);
    assert.ok(Math.abs(energyAt(env, 0.1, 100) - 0.9) < 1e-5);
    assert.ok(Math.abs(energyAt(env, 0.1, 0.1) - 0.5) < 1e-5);
  });

  it("snapToQuiet returns t when envelope is empty", () => {
    assert.equal(snapToQuiet(5, new Float32Array([]), 0.1), 5);
  });

  it("snapToQuiet returns t when hop is non-positive", () => {
    assert.equal(snapToQuiet(5, new Float32Array([0.1, 0.2]), 0), 5);
  });
});
