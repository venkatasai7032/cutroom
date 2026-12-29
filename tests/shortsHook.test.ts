import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hookScore, planShorts } from "../src/lib/shorts.ts";

const W = (text: string, start: number) => ({ text, start, end: start + 0.4 });

describe("hookScore", () => {
  const words = [
    W("the", 1), W("cat", 1.5), W("sat", 2),
    W("how", 20), W("did", 20.4), W("you", 20.8), W("save", 21.2),
    W("3", 22), W("lakhs", 22.4), W("in", 22.8), W("30", 23.2), W("days", 23.6),
    W("second", 24),
  ];

  it("ranks a question+numbers window above neutral chatter", () => {
    const hooky = hookScore(words, 19, 30);
    const dull = hookScore(words, 0, 10);
    assert.ok(hooky > dull);
    assert.ok(hooky > 0.3);
    assert.equal(dull, 0);
  });

  it("is 0 without words", () => {
    assert.equal(hookScore(undefined, 0, 10), 0);
    assert.equal(hookScore([], 0, 10), 0);
  });
});

describe("planShorts with transcript", () => {
  it("boosts the hooky window when words are supplied", () => {
    const speech = [
      { start: 0, end: 40 },
      { start: 100, end: 140 },
    ];
    const words = [
      ...Array.from({ length: 20 }, (_, i) => W("filler", 100 + i * 1.5)),
      W("how", 0.2), W("secret", 2), W("3", 4), W("mistakes", 6),
    ];
    const plain = planShorts({
      total: 200, length: 35, count: 1, scenes: [], speech,
    });
    const hooked = planShorts({
      total: 200, length: 35, count: 1, scenes: [], speech, words,
    });
    assert.equal(plain.length, 1);
    assert.equal(hooked.length, 1);
    assert.ok(hooked[0]!.hook > 0);
    assert.ok(hooked[0]!.start < 40, "hooky opening window should win");
  });
});
