import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { planShorts, buildShortsTimeline } from "../src/lib/shorts.ts";
import type { Segment } from "../src/store/editor/types.ts";

const seg = (p: Partial<Segment>): Segment => ({
  id: "orig",
  clipId: "clip",
  start: 0,
  end: 10,
  volume: 1,
  ...p,
});

describe("planShorts", () => {
  it("ranks speech-and-scenes-rich moments first", () => {
    const scenes: number[] = [];
    for (let t = 404; t < 470; t += 4) scenes.push(t);
    scenes.push(120, 300);
    const plan = planShorts({
      total: 600,
      length: 45,
      count: 3,
      scenes,
      speech: [{ start: 400, end: 470 }],
    });
    assert.ok(plan.length >= 1 && plan.length <= 3);
    const hot = plan.find((c) => c.start >= 390 && c.start <= 415);
    assert.ok(hot, "a candidate anchors in the busy region");
    assert.ok(hot!.speech > 0.9);
    assert.ok(hot!.scenes >= 5);
    // sorted + non-overlapping
    for (let i = 1; i < plan.length; i++) {
      assert.ok(plan[i]!.start >= plan[i - 1]!.end - 0.5);
    }
  });

  it("picks one moment per strong speech region", () => {
    const plan = planShorts({
      total: 600,
      length: 45,
      count: 3,
      scenes: [90, 230, 430],
      speech: [
        { start: 60, end: 120 },
        { start: 200, end: 260 },
        { start: 400, end: 470 },
      ],
    });
    assert.equal(plan.length, 3);
    for (const regionStart of [60, 200, 400]) {
      assert.ok(
        plan.some((c) => c.start < regionStart + 60 && c.end > regionStart),
        `region ${regionStart} covered`,
      );
    }
  });

  it("falls back to evenly spaced windows for silent static footage", () => {
    const plan = planShorts({
      total: 300,
      length: 45,
      count: 3,
      scenes: [],
      speech: [],
    });
    assert.equal(plan.length, 3);
    assert.equal(plan[0]!.start, 0);
    for (const c of plan) assert.equal(Math.round(c.end - c.start), 45);
    for (let i = 1; i < plan.length; i++) {
      assert.ok(plan[i]!.start >= plan[i - 1]!.end - 0.5);
    }
  });

  it("returns the whole video when it fits in one short", () => {
    const plan = planShorts({
      total: 40,
      length: 45,
      count: 5,
      scenes: [],
      speech: [],
    });
    assert.equal(plan.length, 1);
    assert.deepEqual([plan[0]!.start, plan[0]!.end], [0, 40]);
  });

  it("returns nothing for a too-short video", () => {
    assert.deepEqual(
      planShorts({ total: 5, length: 45, count: 3, scenes: [], speech: [] }),
      [],
    );
  });
});

describe("buildShortsTimeline", () => {
  let n = 0;
  const newId = () => `new-${++n}`;
  // Output: A spans [0,100) (source 10–110 @1x), B spans [100,150) (source 0–100 @2x)
  const timeline: Segment[] = [
    seg({ id: "a1", clipId: "clipA", start: 10, end: 110 }),
    seg({ id: "b1", clipId: "clipB", start: 0, end: 100, speed: 2 }),
  ];

  it("slices windows to source ranges with per-window export ranges", () => {
    const { segments, ranges } = buildShortsTimeline(
      timeline,
      [
        { start: 45, end: 75 },
        { start: 120, end: 140 },
      ],
      newId,
    );
    assert.equal(segments.length, 2);
    assert.equal(segments[0]!.clipId, "clipA");
    assert.deepEqual([segments[0]!.start, segments[0]!.end], [55, 85]);
    assert.equal(segments[1]!.clipId, "clipB");
    assert.deepEqual([segments[1]!.start, segments[1]!.end], [40, 80]);
    assert.equal(segments[1]!.speed, 2, "speed preserved");
    assert.deepEqual(ranges, [
      { start: 0, end: 30 },
      { start: 30, end: 50 },
    ]);
    const ids = segments.map((s) => s.id);
    assert.equal(new Set(ids).size, 2, "fresh unique ids");
    assert.ok(!ids.includes("a1") && !ids.includes("b1"));
  });

  it("splits a window spanning a clip boundary into two segments", () => {
    const { segments, ranges } = buildShortsTimeline(
      timeline,
      [{ start: 90, end: 120 }],
      newId,
    );
    assert.equal(segments.length, 2);
    assert.deepEqual([segments[0]!.start, segments[0]!.end], [100, 110]);
    assert.deepEqual([segments[1]!.start, segments[1]!.end], [0, 40]);
    assert.deepEqual(ranges, [{ start: 0, end: 30 }]);
    assert.ok(segments.every((s) => s.transition === undefined));
  });
});
