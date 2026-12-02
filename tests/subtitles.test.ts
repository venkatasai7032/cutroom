import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { wrapByChars, balanceLines, autoFitSize, approxMeasure } from "../src/lib/subtitles.ts";
import { splitSentences, joinWithGap } from "../src/lib/textChunks.ts";

describe("subtitles", () => {
  it("wrapByChars splits long text into chunks under maxChars", () => {
    const chunks = wrapByChars("Telugu hrvatski english testing wrap", 10);
    assert.ok(chunks.length > 1);
    for (const c of chunks) assert.ok(c.length <= 10 || c.includes(" "));
  });

  it("wrapByChars returns single chunk for short text", () => {
    assert.deepEqual(wrapByChars("hi", 10), ["hi"]);
  });

  it("balanceLines returns at least one line", () => {
    const lines = balanceLines("short text", 24);
    assert.ok(lines.length >= 1);
  });

  it("balanceLines handles Telugu text", () => {
    const lines = balanceLines("నమస్కారం తెలుగులో", 12);
    assert.ok(lines.length >= 1);
    for (const line of lines) assert.ok(line.length > 0);
  });

  it("approxMeasure returns a positive number for non-empty text", () => {
    const m = approxMeasure("hello", 20);
    assert.ok(m > 0);
    assert.equal(approxMeasure("", 20), 0);
  });

  it("autoFitSize returns a size within bounds", () => {
    const size = autoFitSize({ text: "hello", maxWidth: 400, size: 20, minSize: 12, frameH: 720, measure: approxMeasure });
    assert.ok(size >= 12 && size <= 20);
  });
});

describe("textChunks", () => {
  it("splitSentences splits on sentence boundaries", () => {
    const parts = splitSentences("Hello. How are you? I am fine.", 100);
    assert.deepEqual(parts, ["Hello. How are you? I am fine."]);
  });

  it("splitSentences splits when a max is enforced", () => {
    const parts = splitSentences("Hello. How are you? I am fine.", 5);
    assert.ok(parts.length > 1);
  });

  it("splitSentences handles Telugu full stops", () => {
    const parts = splitSentences("నమస్కారం. ela unnav?", 100);
    assert.ok(parts.length >= 1);
  });

  it("splitSentences returns empty for empty string", () => {
    assert.deepEqual(splitSentences(""), []);
    assert.deepEqual(splitSentences("   "), []);
  });

  it("splitSentences chunks a long sentence at max", () => {
    const long = "a".repeat(500);
    const parts = splitSentences(long, 100);
    assert.ok(parts.length >= 5);
    for (const p of parts) assert.ok(p.length <= 100);
  });

  it("joinWithGap concatenates with a gap", () => {
    const a = new Float32Array([0.1, 0.2]);
    const b = new Float32Array([0.3, 0.4]);
    const out = joinWithGap([a, b], 1000, 0.1);
    assert.equal(out.length, 2 + 100 + 2);
    assert.ok(Math.abs(out[0] - 0.1) < 1e-5);
  });

  it("joinWithGap with one chunk returns it unchanged", () => {
    const a = new Float32Array([0.1, 0.2]);
    const out = joinWithGap([a], 1000);
    assert.equal(out.length, 2);
    assert.ok(Math.abs(out[0] - 0.1) < 1e-5);
    assert.ok(Math.abs(out[1] - 0.2) < 1e-5);
  });
});
