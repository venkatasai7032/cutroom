import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { easeFactor, MIN_SPEED, MAX_SPEED, normalizeKeys, speedAt, getCurve, sourceProgressAt as sourceProgressAtFn, outputAtSourceProgress as outputAtSourceProgressFn, durationOf, sourceTimeAt, outputLocalAtSource, speedAtSource, averageSpeed, splitSpeedKeys, sliceSpeedKeys } from "../src/lib/speed.ts";

const key = (p: number, v: number) => ({ p, v });

describe("speed", () => {
  it("easeFactor clamps endpoints", () => {
    assert.equal(easeFactor(-1), 0);
    assert.equal(easeFactor(2), 1);
    assert.equal(easeFactor(0.5), 0.5);
  });

  it("MIN_SPEED and MAX_SPEED constants", () => {
    assert.equal(MIN_SPEED, 0.0625);
    assert.equal(MAX_SPEED, 16);
  });

  it("normalizeKeys returns null for too few keys", () => {
    assert.equal(normalizeKeys(undefined), null);
    assert.equal(normalizeKeys([]), null);
    assert.equal(normalizeKeys([{ p: 0, v: 1 }]), null);
  });

  it("normalizeKeys clamps p to [0,1] and v to [MIN,MAX]", () => {
    const out = normalizeKeys([
      { p: -1, v: 100 },
      { p: 2, v: 0 },
    ]);
    assert.ok(out);
    assert.equal(out[0].p, 0);
    assert.equal(out[0].v, MAX_SPEED);
    assert.equal(out[1].p, 1);
    assert.equal(out[1].v, MIN_SPEED);
  });

  it("speedAt returns end value beyond last key", () => {
    const keys = [key(0, 1), key(1, 2)];
    assert.equal(speedAt(keys, 1.5), 2);
    assert.equal(speedAt(keys, -0.5), 1);
  });

  it("durationOf handles single constant speed", () => {
    assert.equal(durationOf(10, null, 2), 5);
  });

  it("getCurve builds LUT with correct endpoints", () => {
    const keys = [key(0, 1), key(1, 1)];
    const curve = getCurve(keys, 10);
    assert.equal(sourceProgressAtFn(curve, 0), 0);
    assert.equal(sourceProgressAtFn(curve, 10), 1);
  });

  it("sourceProgressAt and outputAtSourceProgress are inverses", () => {
    const keys = [key(0, 1), key(0.5, 2), key(1, 1)];
    const curve = getCurve(keys, 10);
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      const t = outputAtSourceProgressFn(curve, p);
      const back = sourceProgressAtFn(curve, t);
      assert.ok(Math.abs(back - p) < 0.05, `${p} -> ${t} -> ${back}`);
    }
  });

  it("sourceTimeAt returns source time for local offset", () => {
    const seg = { start: 0, end: 10, speed: 2 };
    assert.equal(sourceTimeAt(seg, 5), 10);
  });

  it("outputLocalAtSource returns local offset for source time", () => {
    const seg = { start: 0, end: 10, speed: 2 };
    assert.equal(outputLocalAtSource(seg, 2.5), 1.25);
  });

  it("speedAtSource returns segment speed", () => {
    const seg = { start: 0, end: 10, speed: 3 };
    assert.equal(speedAtSource(seg, 5), 3);
  });

  it("averageSpeed for constant speed segment", () => {
    const seg = { start: 0, end: 10, speed: 4 };
    assert.equal(averageSpeed(seg), 4);
  });

  it("splitSpeedKeys splits keys at progress", () => {
    const keys = [key(0, 1), key(0.5, 2), key(1, 1)];
    const [left, right] = splitSpeedKeys(keys, 0.5);
    assert.ok(left && right);
  });

  it("sliceSpeedKeys returns undefined for null input", () => {
    assert.equal(sliceSpeedKeys(null, 0, 1), undefined);
  });

  it("sliceSpeedKeys returns keys for valid range", () => {
    const keys = [key(0, 1), key(0.5, 2), key(1, 1)];
    const out = sliceSpeedKeys(keys, 0, 0.5);
    assert.ok(out);
    assert.ok(out.length > 0);
  });
});
