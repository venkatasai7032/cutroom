import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  collectWords,
  fillerRanges,
  groupSentences,
  mergeRanges,
  rangesForWords,
  silenceRanges,
  sentenceText,
  type TWord,
} from "../src/lib/transcript.ts";
import type { TextOverlay } from "../src/store/editor/types.ts";

const tx = (p: Partial<TextOverlay>): TextOverlay =>
  ({
    id: "t1",
    text: "",
    start: 0,
    duration: 1,
    x: 50,
    y: 50,
    size: 5,
    color: "#fff",
    bold: true,
    font: "Inter",
    ...p,
  }) as TextOverlay;

const w = (text: string, start: number, end: number, textId = "t1"): TWord => ({
  text,
  start,
  end,
  textId,
});

describe("collectWords", () => {
  it("gathers caption words sorted by time, tagged by text", () => {
    const words = collectWords([
      tx({
        id: "b",
        words: [
          { text: "second", start: 5, end: 5.4 },
          { text: "first", start: 1, end: 1.4 },
        ],
      }),
      tx({ id: "a", words: [{ text: "zero", start: 0, end: 0.4 }] }),
      tx({ id: "plain", words: undefined }),
    ]);
    assert.deepEqual(
      words.map((x) => x.text),
      ["zero", "first", "second"],
    );
    assert.equal(words[0]!.textId, "a");
  });
});

describe("mergeRanges", () => {
  it("merges overlapping and adjacent, keeps disjoint sorted", () => {
    assert.deepEqual(
      mergeRanges([
        { start: 4, end: 5 },
        { start: 1, end: 2 },
        { start: 1.9, end: 3 },
        { start: 10, end: 11 },
      ]),
      [
        { start: 1, end: 3 },
        { start: 4, end: 5 },
        { start: 10, end: 11 },
      ],
    );
  });
});

describe("fillerRanges", () => {
  it("matches fillers ignoring case/punctuation", () => {
    const words = [w("Um,", 1, 1.3), w("hello", 1.4, 1.9), w("UH", 2, 2.25)];
    assert.deepEqual(fillerRanges(words), [
      { start: 1, end: 1.3 },
      { start: 2, end: 2.25 },
    ]);
  });
});

describe("silenceRanges", () => {
  it("shortens only gaps longer than minGap+keep, centred", () => {
    const words = [w("a", 0, 0.5), w("b", 1.0, 1.5), w("c", 4.0, 4.5)];
    // gap1 = 0.5 (kept), gap2 = 2.5 → cut 2.5-0.25=2.25 centred: [1.625, 3.875]
    const ranges = silenceRanges(words, 1.0, 0.25);
    assert.equal(ranges.length, 1);
    assert.ok(Math.abs(ranges[0]!.start - 1.625) < 1e-9);
    assert.ok(Math.abs(ranges[0]!.end - 3.875) < 1e-9);
  });
});

describe("rangesForWords + groupSentences", () => {
  it("turns selected words into merged cut ranges", () => {
    const words = [w("a", 0, 0.4), w("b", 0.42, 0.8), w("c", 2, 2.4)];
    assert.deepEqual(rangesForWords(words.slice(0, 2)), [
      { start: 0, end: 0.8 },
    ]);
  });

  it("splits sentences on punctuation and caption boundaries", () => {
    const words = [
      w("Hello", 0, 0.4),
      w("world.", 0.5, 0.9),
      w("Next", 1.2, 1.6, "t2"),
      w("one?", 1.7, 2.1, "t2"),
      w("tail", 2.4, 2.8, "t2"),
    ];
    const sentences = groupSentences(words);
    assert.equal(sentences.length, 3);
    assert.equal(sentenceText(sentences[0]!), "Hello world.");
    assert.equal(sentenceText(sentences[2]!), "tail");
    assert.equal(sentences[1]!.textId, "t2");
  });
});
