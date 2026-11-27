import { describe, expect, it } from "vitest";
import { parseSrt, toSrt } from "../srt";
import { sliceRange, sliceTotal } from "../slice";
import { buildXmeml } from "../xmeml";

describe("fuzz robustness", () => {
  it("parseSrt never throws on garbage", () => {
    const samples = [
      "", "\n\n\n", "1\n00:00:01.000 --> 00:00:02.000\nno comma times\n\n",
      "00:00:01,000 --> 00:00:02,000\nno index at all\n\n",
      "a\nb\nc\n\n\n-->\n\n",
      "1\n99:99:99,999 --> 00:00:01,000\nbackwards\n\n",
      "\u0000\u0001\u0002binary junk\n\n",
      "1\n00:00:01,000 --> 00:00:02,000\nmultiline\ncaption\ntext here\n\n",
    ];
    for (const s of samples) {
      expect(() => parseSrt(s)).not.toThrow();
    }
    const cues = parseSrt(samples[7]);
    expect(cues[0].text).toContain("multiline");
  });
  it("sliceRange never throws on degenerate input", () => {
    const seg = { id: "s", clipId: "c", start: 0, end: 0, speed: 1 } as never;
    expect(() => sliceRange([seg], [], [], [], 0, 10)).not.toThrow();
    expect(sliceTotal(NaN, NaN, 10)).toBeNull();
    expect(sliceTotal(Infinity, -Infinity, 10)).toBeNull();
    expect(sliceTotal(2, 6, 0)).toBeNull(); // fullTotal 0 -> nothing to export
  });
  it("buildXmeml never throws on empty tracks", () => {
    const xml = buildXmeml({ fps: 30, width: 1920, height: 1080, timeline: [], clips: [], audio: [], audioClips: [], markers: [] });
    expect(xml).toContain("<xmeml");
    expect(xml).toContain("<duration>0</duration>");
  });
  it("toSrt round-trips its own output", () => {
    const cues = [{ start: 0.5, end: 1.5, text: "hi" }, { start: 2, end: 3, text: "there" }];
    const s = toSrt(cues);
    const back = parseSrt(s);
    expect(back).toHaveLength(2);
    expect(back[0].text).toBe("hi");
    expect(back[1].text).toBe("there");
  });
});
