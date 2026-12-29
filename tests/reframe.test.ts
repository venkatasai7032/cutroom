import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  faceCentreSample,
  reframeFromSamples,
  type SubjectSample,
} from "../src/lib/reframe";

describe("faceCentreSample", () => {
  it("centres on the landmark bounding box", () => {
    const s = faceCentreSample(1.5, [
      { x: 0.4, y: 0.3 },
      { x: 0.6, y: 0.3 },
      { x: 0.6, y: 0.55 },
      { x: 0.4, y: 0.55 },
    ]);
    assert.equal(s.t, 1.5);
    assert.ok(Math.abs(s.cx - 0.5) < 1e-9, `cx=${s.cx}`);
    assert.ok(Math.abs(s.cy - 0.425) < 1e-9, `cy=${s.cy}`);
    assert.ok(Math.abs(s.coverage - 0.05) < 1e-9, `coverage=${s.coverage}`);
  });

  it("floors coverage so a distant detected face still counts", () => {
    const s = faceCentreSample(0, [
      { x: 0.49, y: 0.49 },
      { x: 0.51, y: 0.5 },
    ]);
    assert.equal(s.coverage, 0.01);
  });

  it("no landmarks means no face (coverage 0, centred fallback)", () => {
    const s = faceCentreSample(2, []);
    assert.equal(s.coverage, 0);
    assert.equal(s.cx, 0.5);
    assert.equal(s.cy, 0.5);
  });

  it("clamps out-of-range landmarks into the frame", () => {
    const s = faceCentreSample(0, [
      { x: -0.2, y: 0.4 },
      { x: 1.3, y: 0.6 },
    ]);
    assert.equal(s.cx, 0.5);
    assert.ok(Math.abs(s.coverage - 0.2) < 1e-9, `coverage=${s.coverage}`);
  });
});

describe("face samples drive reframe pan keys", () => {
  it("pans the crop to follow a face moving across a wide clip", () => {
    const samples: SubjectSample[] = [];
    for (let i = 0; i <= 10; i++) {
      const cx = 0.2 + i * 0.06; // face drifts 0.2 -> 0.8
      samples.push(
        faceCentreSample(i, [
          { x: cx - 0.05, y: 0.3 },
          { x: cx + 0.05, y: 0.55 },
        ]),
      );
    }
    const res = reframeFromSamples(samples, {
      clipAR: 16 / 9,
      stageAR: 9 / 16,
      duration: 10,
    });
    assert.ok(res.keys && res.keys.length >= 2, "expected pan keys");
    assert.ok(res.used >= 8, `used=${res.used}`);
    const first = res.keys[0];
    const last = res.keys[res.keys.length - 1];
    // Face starts left of centre -> crop shifts right (+x); ends right -> -x.
    assert.ok(first.x > 5, `first.x=${first.x}`);
    assert.ok(last.x < -5, `last.x=${last.x}`);
    assert.ok(res.scale > 3, `cover scale ${res.scale}`);
  });

  it("all-missing faces fall back to a centred cover crop", () => {
    const samples: SubjectSample[] = [0, 1, 2, 3].map((t) =>
      faceCentreSample(t, []),
    );
    const res = reframeFromSamples(samples, {
      clipAR: 16 / 9,
      stageAR: 9 / 16,
      duration: 3,
    });
    assert.ok(res.scale > 1);
    assert.equal(res.keys, undefined);
    assert.equal(res.used, 0);
  });
});
