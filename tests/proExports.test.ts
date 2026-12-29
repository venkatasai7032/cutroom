import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildChapters,
  formatChapters,
  chapterTime,
  cleanTitle,
  captionTitle,
} from "../src/lib/chapters.ts";
import {
  findCensorSpans,
  isCensorWord,
  normalizeCensorWord,
} from "../src/lib/censor.ts";
import { segmentsToEdl, timecode, reelName } from "../src/lib/edl.ts";
import { toAss, assTime, parseSrt } from "../src/lib/srt.ts";

describe("chapters", () => {
  it("formats times YouTube-style", () => {
    assert.equal(chapterTime(0), "0:00");
    assert.equal(chapterTime(65), "1:05");
    assert.equal(chapterTime(3723), "1:02:03");
    assert.equal(chapterTime(59.9), "0:59");
  });

  it("prepends Intro and snaps a near-zero first chapter to 0", () => {
    const ch = buildChapters(60, [
      { time: 12, title: "Main topic" },
      { time: 30, title: "Outro" },
    ]);
    assert.deepEqual(ch[0], { time: 0, title: "Intro" });

    const snapped = buildChapters(60, [{ time: 0.3, title: "Cold open" }]);
    assert.deepEqual(snapped, [{ time: 0, title: "Cold open" }]);
  });

  it("dedupes within a second, keeping the higher-priority entry", () => {
    const ch = buildChapters(60, [
      { time: 10, title: "Clip 2", priority: 2 },
      { time: 10.6, title: "My bookmark", priority: 3 },
      { time: 20, title: "Next", priority: 1 },
    ]);
    assert.equal(ch.length, 3); // Intro + winner at ~10 + Next
    assert.equal(ch[1].title, "My bookmark");
    assert.ok(Math.abs(ch[1].time - 10.6) < 1e-9);
  });

  it("cleans titles and builds paste-ready text", () => {
    assert.equal(cleanTitle("  <b>Hello</b>\n  world  "), "Hello world");
    assert.equal(captionTitle("one two three four five six seven"), "one two three four five six");
    const text = formatChapters([
      { time: 0, title: "Intro" },
      { time: 75, title: "Demo" },
    ]);
    assert.equal(text, "0:00 Intro\n1:15 Demo");
  });

  it("drops out-of-range entries and always returns at least Intro", () => {
    assert.deepEqual(buildChapters(10, [{ time: 99, title: "Late" }]), [
      { time: 0, title: "Intro" },
    ]);
    assert.deepEqual(buildChapters(10, []), [{ time: 0, title: "Intro" }]);
  });
});

describe("censor", () => {
  it("normalizes case and punctuation", () => {
    assert.equal(normalizeCensorWord("Fuck,"), "fuck");
    assert.equal(isCensorWord("Fuck,"), true);
    assert.equal(isCensorWord("SHIT!"), true);
    assert.equal(isCensorWord("hello"), false);
  });

  it("matches stretched spellings but not innocent lookalikes", () => {
    assert.equal(isCensorWord("fuuuck"), true);
    assert.equal(isCensorWord("shiiit"), true);
    assert.equal(isCensorWord("shiitake"), false);
    assert.equal(isCensorWord("class"), false);
    assert.equal(isCensorWord("passage"), false);
  });

  it("finds absolute spans with padding and merges close ones", () => {
    const spans = findCensorSpans([
      {
        start: 10,
        words: [
          { text: "this", start: 0, end: 0.3 },
          { text: "shit", start: 0.4, end: 0.7 },
          { text: "is", start: 0.8, end: 0.95 },
          { text: "fucked", start: 1.0, end: 1.3 },
        ],
      },
    ]);
    // "fucked" is not in the default set/stems — only "shit" beeps.
    assert.equal(spans.length, 1);
    assert.ok(Math.abs(spans[0].start - 10.35) < 1e-9, `${spans[0].start}`);
    assert.ok(Math.abs(spans[0].end - 10.8) < 1e-9, `${spans[0].end}`);
    assert.equal(spans[0].word, "shit");
  });

  it("merges overlapping profanity into one beep", () => {
    const spans = findCensorSpans([
      {
        start: 0,
        words: [
          { text: "fucking", start: 0, end: 0.5 },
          { text: "shit", start: 0.55, end: 0.9 },
        ],
      },
    ]);
    assert.equal(spans.length, 1);
    assert.ok(Math.abs(spans[0].end - 1.0) < 1e-9);
    assert.ok(spans[0].word.includes("fucking"));
  });

  it("returns nothing without word timings", () => {
    assert.deepEqual(findCensorSpans([{ start: 0 }]), []);
    assert.deepEqual(findCensorSpans([]), []);
  });
});

describe("edl export", () => {
  it("formats timecode", () => {
    assert.equal(timecode(0, 30), "00:00:00:00");
    assert.equal(timecode(3661.5, 30), "01:01:01:15");
    assert.equal(timecode(60, 24), "00:01:00:00");
  });

  it("sanitizes reel names", () => {
    assert.equal(reelName("my-clip_01.mp4"), "MYCLIP01");
    assert.equal(reelName("!!!.mov"), "AX");
  });

  it("builds events with accumulating record time", () => {
    const timeline = [
      { id: "s1", clipId: "c1", start: 5, end: 15, volume: 1 },
      { id: "s2", clipId: "c2", start: 0, end: 4, volume: 1 },
    ] as never[];
    const clips = new Map([
      ["c1", { id: "c1", name: "intro.mp4", url: "", width: 0, height: 0, duration: 60 }],
      ["c2", { id: "c2", name: "b-roll.mp4", url: "", width: 0, height: 0, duration: 60 }],
    ]);
    const edl = segmentsToEdl(timeline as never, clips as never, 30, "My Video");
    assert.match(edl, /^TITLE: My Video$/m);
    assert.match(edl, /001\s+INTRO\s+V\s+C\s+00:00:05:00 00:00:15:00 00:00:00:00 00:00:10:00/);
    assert.match(edl, /002\s+BROLL\s+V\s+C\s+00:00:00:00 00:00:04:00 00:00:10:00 00:00:14:00/);
    assert.match(edl, /\* FROM CLIP NAME: intro\.mp4/);
  });
});

describe("ass export + vtt timestamps", () => {
  it("formats ASS time", () => {
    assert.equal(assTime(0), "0:00:00.00");
    assert.equal(assTime(65.25), "0:01:05.25");
    assert.equal(assTime(3661), "1:01:01.00");
  });

  it("emits a valid ASS document with escaped braces", () => {
    const ass = toAss(
      [
        {
          id: "t1",
          text: "Hello {world}",
          start: 1,
          duration: 2,
          x: 50, y: 84, size: 6, color: "#ffffff", bold: true, font: "Arial",
        },
      ] as never,
      "Demo",
    );
    assert.match(ass, /\[Script Info\]/);
    assert.match(ass, /Dialogue: 0,0:00:01\.00,0:00:03\.00,Default,,0,0,0,,Hello \(world\)/);
  });

  it("emits karaoke sweep tags for word-timed captions", () => {
    const ass = toAss(
      [
        {
          id: "t1",
          text: "hi there",
          start: 0,
          duration: 1,
          x: 50, y: 84, size: 6, color: "#ffffff", bold: true, font: "Arial",
          words: [
            { text: "hi", start: 0, end: 0.4 },
            { text: "there", start: 0.4, end: 1 },
          ],
        },
      ] as never,
    );
    assert.match(ass, /Dialogue:.*\{\\kf40\}hi \{\\kf60\}there/);
  });

  it("parses short WebVTT timestamps (MM:SS.mmm)", () => {
    const cues = parseSrt("WEBVTT\n\n1\n01:02.500 --> 01:04.000\nHello there\n\n02:00.000 --> 02:01.500\nSecond");
    assert.equal(cues.length, 2);
    assert.ok(Math.abs(cues[0].start - 62.5) < 1e-9);
    assert.ok(Math.abs(cues[1].end - 121.5) < 1e-9);
  });
});
