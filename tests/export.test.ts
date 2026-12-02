import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanRange } from "../src/lib/exportRange.ts";
import { fitSourceRect, fitDestRect, CSS_OBJECT_FIT } from "../src/lib/fit.ts";
import { timelineLength, fitSpeed, planFit, MIN_FIT_SPEED, MAX_FIT_SPEED } from "../src/lib/fitDuration.ts";
import { frameSize, planForSize, estimateSize, MIN_VIDEO_KBPS, MIN_BPP, COMFY_BPP } from "../src/lib/exportSize.ts";
import { EXPORT_PRESETS, presetById } from "../src/lib/exportPresets.ts";

const seg = (id: string, dur: number, speed = 1) => ({
  id,
  clipId: id,
  volume: 1,
  start: 0,
  end: dur * speed,
  speed,
});

describe("exportRange", () => {
  it("cleanRange returns null for null range or non-positive total", () => {
    assert.equal(cleanRange(null, 100), null);
    assert.equal(cleanRange({ start: 0, end: 10 }, 0), null);
    assert.equal(cleanRange({ start: 0, end: 10 }, -5), null);
  });

  it("cleanRange clamps start/end into the project", () => {
    const r = cleanRange({ start: -5, end: 200 }, 100);
    // Clamped to cover everything → treated as no range.
    assert.equal(r, null);
  });

  it("cleanRange returns null when range covers everything", () => {
    assert.equal(cleanRange({ start: 0, end: 100 }, 100), null);
  });

  it("cleanRange enforces a minimum length on short ranges", () => {
    const r = cleanRange({ start: 10, end: 10.01 }, 100);
    assert.ok(r);
    assert.ok(r.end - r.start >= 0.05);
  });
});

describe("fit", () => {
  it("fitSourceRect returns the whole source for non-cover modes", () => {
    const r = fitSourceRect(100, 100, 200, 200, "natural");
    assert.deepEqual(r, { sx: 0, sy: 0, sw: 100, sh: 100 });
    const r2 = fitSourceRect(100, 100, 200, 200, "stretch");
    assert.deepEqual(r2, { sx: 0, sy: 0, sw: 100, sh: 100 });
  });

  it("fitSourceRect letterboxes for cover when source is wider", () => {
    const r = fitSourceRect(200, 100, 100, 100, "cover");
    // source AR 2 > box AR 1 -> crop width
    assert.equal(r.sw, 100);
    assert.equal(r.sh, 100);
    assert.equal(r.sx, 50);
  });

  it("fitDestRect returns whole box for non-contain modes", () => {
    const r = fitDestRect(100, 100, 200, 200, "natural");
    assert.deepEqual(r, { dx: 0, dy: 0, dw: 200, dh: 200 });
  });

  it("CSS_OBJECT_FIT maps all fit modes", () => {
    assert.equal(CSS_OBJECT_FIT.natural, "fill");
    assert.equal(CSS_OBJECT_FIT.cover, "cover");
    assert.equal(CSS_OBJECT_FIT.contain, "contain");
    assert.equal(CSS_OBJECT_FIT.stretch, "fill");
  });
});

describe("fitDuration", () => {
  it("timelineLength sums segment durations", () => {
    const tl = [seg("a", 10, 2), seg("b", 5, 1)];
    assert.equal(timelineLength(tl), 10 + 5);
  });

  it("timelineLength is 0 for empty timeline", () => {
    assert.equal(timelineLength([]), 0);
  });

  it("fitSpeed clamps to [MIN_FIT_SPEED, MAX_FIT_SPEED]", () => {
    // current 100 -> target 1 needs speed 100, clamped to MAX_FIT_SPEED
    const fast = fitSpeed(100, 1);
    assert.equal(fast.speed, MAX_FIT_SPEED);
    assert.ok(fast.clamped);

    // current 1 -> target 100 needs speed 0.01, clamped to MIN_FIT_SPEED
    const slow = fitSpeed(1, 100);
    assert.equal(slow.speed, MIN_FIT_SPEED);
    assert.ok(slow.clamped);
  });

  it("fitSpeed returns clamped for invalid inputs", () => {
    const bad = fitSpeed(0, 10);
    assert.ok(bad.clamped);
    assert.equal(bad.speed, 1);
  });

  it("planFit returns null for empty timeline", () => {
    assert.equal(planFit([], 10), null);
  });

  it("planFit returns a plan with applyTo ids", () => {
    const tl = [seg("a", 10, 1), seg("b", 10, 1)];
    const plan = planFit(tl, 10);
    assert.ok(plan);
    assert.deepEqual(plan.applyTo, ["a", "b"]);
  });
});

describe("exportSize", () => {
  it("frameSize returns even dimensions", () => {
    const r = frameSize(1080, 16 / 9);
    assert.equal(r.w % 2, 0);
    assert.equal(r.h % 2, 0);
    assert.equal(r.h, 1080);
  });

  it("planForSize returns ok for a comfortable budget", () => {
    const plan = planForSize({ sizeMb: 500, duration: 10, fps: 30, shortSide: 1080, ratio: 16 / 9 });
    assert.ok(plan.ok);
    assert.ok(plan.videoBitrate > 0);
  });

  it("planForSize marks too-low bitrate as not ok", () => {
    const plan = planForSize({ sizeMb: 0.1, duration: 600, fps: 30, shortSide: 2160, ratio: 16 / 9 });
    assert.ok(!plan.ok);
  });

  it("estimateSize returns megabytes", () => {
    const mb = estimateSize(5_000_000, 10, 128);
    assert.ok(mb > 0);
    assert.ok(mb < 100);
  });

  it("MIN_VIDEO_KBPS, MIN_BPP, COMFY_BPP are sane", () => {
    assert.equal(MIN_VIDEO_KBPS, 180);
    assert.equal(MIN_BPP, 0.05);
    assert.equal(COMFY_BPP, 0.08);
  });
});

describe("exportPresets", () => {
  it("EXPORT_PRESETS contains reels, youtube, square", () => {
    const ids = EXPORT_PRESETS.map((p) => p.id);
    assert.ok(ids.includes("reels"));
    assert.ok(ids.includes("youtube"));
    assert.ok(ids.includes("square"));
  });

  it("presetById returns undefined for unknown id", () => {
    assert.equal(presetById("nope"), undefined);
  });

  it("reels preset is 9:16 at 30fps", () => {
    const p = presetById("reels");
    assert.ok(p);
    assert.equal(p.aspect, "9:16");
    assert.equal(p.fps, 30);
    assert.ok(p.labelTe.length > 0);
  });
});
