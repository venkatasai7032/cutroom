import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeHook, planAccents } from "../src/lib/retention.ts";

describe("analyzeHook", () => {
  it("measures silence before the first word", () => {
    const r = analyzeHook([{ start: 2.4, end: 5 }], 60);
    assert.equal(r.hasSpeech, true);
    assert.equal(r.firstSpeechAt, 2.4);
    assert.equal(r.introSilence, 2.4);
  });

  it("handles silent footage", () => {
    const r = analyzeHook([], 42);
    assert.equal(r.hasSpeech, false);
    assert.equal(r.firstSpeechAt, null);
    assert.equal(r.introSilence, 42);
  });
});

describe("planAccents", () => {
  it("sorts, dedupes and enforces the minimum gap", () => {
    assert.deepEqual(planAccents([10, 2, 2.5, 5, 5.4, 9], { minGap: 1.2 }), [
      2, 5, 9,
    ]);
    // 2.5 dropped (<1.2 after 2), 5.4 dropped (<1.2 after 5), 10 vs 9: 9 kept first? sorted: 2,5,9,10 → 10 dropped (1.0 gap)
  });

  it("caps count by even stride sampling", () => {
    const times = Array.from({ length: 60 }, (_, i) => i * 2 + 1);
    const out = planAccents(times, { max: 10, minGap: 0.5 });
    assert.equal(out.length, 10);
    assert.equal(out[0], 1);
    for (let i = 1; i < out.length; i++) assert.ok(out[i]! > out[i - 1]!);
  });

  it("respects total duration bounds", () => {
    assert.deepEqual(planAccents([1, 9.95, 12], { total: 10 }), [1]);
  });
});
