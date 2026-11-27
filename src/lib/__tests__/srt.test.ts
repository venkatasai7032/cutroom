import { describe, expect, it } from "vitest";
import { formatSrtTime, parseSrt, parseSrtTime, toSrt } from "../srt";

describe("parseSrtTime / formatSrtTime", () => {
  it("round-trips", () => {
    expect(parseSrtTime("00:01:02,500")).toBe(62.5);
    expect(formatSrtTime(62.5)).toBe("00:01:02,500");
    expect(formatSrtTime(0)).toBe("00:00:00,000");
  });
  it("accepts dots as ms separator", () => {
    expect(parseSrtTime("00:00:01.250")).toBe(1.25);
  });
  it("rejects garbage", () => {
    expect(parseSrtTime("hello")).toBeNull();
  });
});

describe("parseSrt", () => {
  it("parses cues incl. multiline text and CRLF", () => {
    const raw = "1\r\n00:00:01,000 --> 00:00:03,000\r\nHello\r\nworld\r\n\r\n2\r\n00:00:04,500 --> 00:00:05,000\r\nNext\r\n";
    const cues = parseSrt(raw);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toMatchObject({ start: 1, end: 3, text: "Hello\nworld" });
    expect(cues[1].start).toBe(4.5);
  });
  it("ignores blocks without a time line", () => {
    expect(parseSrt("garbage\n\nnothing here\n")).toEqual([]);
  });
});

describe("toSrt", () => {
  it("never emits block-breaking blank lines inside a cue", () => {
    const s = toSrt([{ start: 1, end: 2, text: "line one\n\n\nline two" }]);
    const blocks = s.trim().split(/\n\n+/);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].split("\n")).toHaveLength(3); // index, timing, single text line
  });
  it("serializes sorted cues with numbering", () => {
    const s = toSrt([
      { start: 5, end: 6, text: "b" },
      { start: 0, end: 2, text: "a" },
    ]);
    expect(s.indexOf("a")).toBeLessThan(s.indexOf("b"));
    expect(s).toContain("1\n00:00:00,000 --> 00:00:02,000\na");
  });
});
