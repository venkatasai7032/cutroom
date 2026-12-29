import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { advancePlayhead, loopBounds } from "../src/lib/loop.ts";

describe("loopBounds", () => {
  it("uses full timeline without a range", () => {
    assert.deepEqual(loopBounds(10, null), { start: 0, end: 10 });
  });

  it("clamps range into the timeline", () => {
    assert.deepEqual(loopBounds(10, { start: -2, end: 99 }), { start: 0, end: 10 });
    assert.deepEqual(loopBounds(10, { start: 3, end: 6 }), { start: 3, end: 6 });
  });

  it("falls back to full timeline for a degenerate range", () => {
    assert.deepEqual(loopBounds(10, { start: 5, end: 5 }), { start: 0, end: 10 });
    assert.deepEqual(loopBounds(0, { start: 1, end: 2 }), { start: 0, end: 0 });
  });
});

describe("advancePlayhead", () => {
  it("stops at the end when looping is off", () => {
    assert.deepEqual(advancePlayhead(9.5, 1, 10, null, false), {
      next: 10,
      ended: true,
    });
    assert.deepEqual(advancePlayhead(1, 0.5, 10, null, false), {
      next: 1.5,
      ended: false,
    });
  });

  it("loops the whole timeline, carrying overshoot", () => {
    const a = advancePlayhead(9.8, 0.5, 10, null, true);
    assert.equal(a.ended, false);
    assert.ok(Math.abs(a.next - 0.3) < 1e-9, `next ${a.next}`);
  });

  it("loops inside a marked range", () => {
    const range = { start: 2, end: 5 };
    assert.deepEqual(advancePlayhead(4.5, 0.25, 10, range, true), {
      next: 4.75,
      ended: false,
    });
    const wrapped = advancePlayhead(4.9, 0.3, 10, range, true);
    assert.ok(Math.abs(wrapped.next - 2.2) < 1e-9, `next ${wrapped.next}`);
  });

  it("plays into the range from before it, and wraps from after it", () => {
    const range = { start: 2, end: 5 };
    assert.equal(advancePlayhead(0.5, 0.5, 10, range, true).next, 1);
    const after = advancePlayhead(7, 0.2, 10, range, true);
    assert.ok(Math.abs(after.next - 2.2) < 1e-9, `next ${after.next}`);
  });

  it("handles huge steps and empty timelines", () => {
    const big = advancePlayhead(9, 25, 10, null, true);
    assert.equal(big.next, 4); // 34 % 10
    assert.deepEqual(advancePlayhead(0, 1, 0, null, true), {
      next: 0,
      ended: true,
    });
  });
});
