import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bezierEase, easeWith, normalizeCurve, BEZIER_PRESETS } from "../src/lib/easing.ts";
import { srtTime } from "../src/lib/srt.ts";
import { AI_MODELS, isModelReady, markModelReady } from "../src/lib/modelConsent.ts";
import { splitGraphemes } from "../src/engine/textRender.ts";

describe("easing extended", () => {
  it("handles negative and >1 t values by clamping", () => {
    assert.equal(bezierEase(-0.5, [0.42, 0, 0.58, 1]), 0);
    assert.equal(bezierEase(1.5, [0.42, 0, 0.58, 1]), 1);
  });

  it("supports all built-in BEZIER_PRESETS", () => {
    for (const preset of BEZIER_PRESETS) {
      assert.equal(bezierEase(0, preset.curve), 0);
      assert.equal(bezierEase(1, preset.curve), 1);
      const mid = bezierEase(0.5, preset.curve);
      assert.ok(Number.isFinite(mid));
    }
  });

  it("normalizeCurve returns null for invalid input", () => {
    assert.equal(normalizeCurve(undefined), null);
    assert.equal(normalizeCurve([NaN, 0, 1, 1]), null);
  });

  it("easeWith falls back to named ease when curve is undefined", () => {
    assert.equal(easeWith(0, "linear", undefined), 0);
    assert.equal(easeWith(0.5, "linear", undefined), 0.5);
    assert.equal(easeWith(1, "linear", undefined), 1);
  });
});

describe("srt extended", () => {
  it("handles hours, minutes, seconds, milliseconds", () => {
    assert.equal(srtTime(3661.25), "01:01:01,250");
    assert.equal(srtTime(0.9999), "00:00:01,000");
    assert.equal(srtTime(7200), "02:00:00,000");
  });
});

describe("modelConsent", () => {
  it("defines all 5 AI models with sizes", () => {
    const keys = Object.keys(AI_MODELS);
    assert.equal(keys.length, 5);
    for (const k of keys) {
      const m = AI_MODELS[k as keyof typeof AI_MODELS];
      assert.ok(m.name.length > 0);
      assert.ok(m.size.includes("MB"));
    }
  });

  it("isModelReady and markModelReady do not throw when localStorage is absent", () => {
    assert.equal(isModelReady("whisper"), false);
    assert.doesNotThrow(() => markModelReady("whisper"));
  });
});

describe("splitGraphemes", () => {
  it("splits ASCII into single chars", () => {
    assert.deepEqual(splitGraphemes("abc"), ["a", "b", "c"]);
    assert.deepEqual(splitGraphemes(""), []);
  });

  it("round-trips: joining clusters reconstructs the original text", () => {
    for (const text of [
      "క్", // Telugu conjunct: క + virama
      "కా", // Telugu base + aa vowel sign
      "క్ ఖ", // Telugu conjuncts separated by space
      "క్ క", // mixed script conjuncts
      "సూ piccola సూ", // Telugu + Latin mix
      "👨‍👩‍👧‍👦", // ZWJ family emoji
    ]) {
      const clusters = splitGraphemes(text);
      assert.equal(clusters.join(""), text, `round-trip failed for: ${text}`);
      for (const c of clusters) assert.ok(c.length > 0, "empty cluster");
    }
  });

  it("keeps a Telugu conjunct as a single cluster (never splits base+virama)", () => {
    const clusters = splitGraphemes("క్ష");
    assert.equal(clusters.join(""), "క్ష");
    // virama should never appear as its own standalone cluster
    assert.ok(!clusters.includes("్"));
  });
});
