import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasTeluguScript, toTenglish } from "../src/lib/tenglish.ts";

describe("toTenglish", () => {
  it("transliterates whole Telugu sentences", () => {
    assert.equal(toTenglish("హలో"), "halo");
    assert.equal(toTenglish("మీరు ఎలా ఉన్నారు"), "miru ela unnaru");
    assert.equal(toTenglish("నా పేరు రామ్"), "na peru ram");
    assert.equal(toTenglish("నమస్కారం"), "namaskaram");
  });

  it("handles clusters, virama and anusvara", () => {
    assert.equal(toTenglish("అందం"), "andam");
    assert.equal(toTenglish("కృష్ణ"), "krushna");
    assert.equal(toTenglish("క్షమించండి"), "kshaminchandi");
  });

  it("leaves English, numbers and punctuation untouched (mixed Tenglish)", () => {
    assert.equal(
      toTenglish("hello నమస్కారం world, welcome!"),
      "hello namaskaram world, welcome!",
    );
    assert.equal(toTenglish("video 2026 లో వచ్చింది"), "video 2026 lo vachchindi");
    assert.equal(toTenglish("already english text."), "already english text.");
  });

  it("maps Telugu digits", () => {
    assert.equal(toTenglish("౧౦౦"), "100");
  });
});

describe("hasTeluguScript", () => {
  it("detects Telugu runs only", () => {
    assert.equal(hasTeluguScript("హలో world"), true);
    assert.equal(hasTeluguScript("pure english"), false);
    assert.equal(hasTeluguScript(""), false);
  });
});
