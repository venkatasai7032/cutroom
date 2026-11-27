import { describe, expect, it } from "vitest";
import { buildXmeml } from "../xmeml";
import type { AudioItem, Segment } from "../../store/editorStore";

const timeline = [
  { id: "s1", clipId: "c1", start: 2, end: 6, speed: 1 },
  { id: "s2", clipId: "c2", start: 0, end: 2, speed: 2 },
] as unknown as Segment[];

describe("buildXmeml", () => {
  const xml = buildXmeml({
    fps: 30,
    width: 1920,
    height: 1080,
    timeline,
    clips: [
      { id: "c1", name: "A & B.mp4", duration: 10, width: 1920, height: 1080 },
      { id: "c2", name: "C.mp4", duration: 10, width: 1920, height: 1080 },
    ],
    audio: [
      { id: "a1", audioId: "ac1", start: 1, offset: 0, duration: 5, volume: 1 } as AudioItem,
    ],
    audioClips: [{ id: "ac1", name: "Music.wav", duration: 60 }],
    markers: [{ id: "m1", t: 2.5, label: "Hook" }],
  });

  it("is xmeml v4 with rate and dimensions", () => {
    expect(xml).toContain('<xmeml version="4">');
    expect(xml).toContain("<timebase>30</timebase>");
    expect(xml).toContain("<width>1920</width>");
  });
  it("escapes XML entities in clip names", () => {
    expect(xml).toContain("A &amp; B.mp4");
  });
  it("lays segments back-to-back in output frames and keeps source in/out", () => {
    expect(xml).toContain("<start>0</start>");
    expect(xml).toContain("<end>120</end>"); // 4 s @ 30 fps
    expect(xml).toContain("<in>60</in>"); // src start 2 s
    expect(xml).toContain("<out>180</out>"); // src end 6 s
    expect(xml).toContain("<start>120</start>"); // seg2 begins after seg1
  });
  it("writes speed as percent", () => {
    expect(xml).toContain("<speed>200</speed>");
  });
  it("defines each pooled file exactly once", () => {
    for (const id of ["f1", "f2", "f3"]) {
      const defs = xml.match(new RegExp(`<file id="${id}">`, "g")) ?? [];
      expect(defs).toHaveLength(1);
    }
  });
  it("re-uses a file id for repeated clips of the same source", () => {
    const xml2 = buildXmeml({
      fps: 30, width: 1920, height: 1080,
      timeline: [
        { id: "s1", clipId: "c1", start: 0, end: 1, speed: 1 },
        { id: "s2", clipId: "c1", start: 1, end: 2, speed: 1 },
      ] as never,
      clips: [{ id: "c1", name: "A.mp4", duration: 10, width: 1920, height: 1080 }],
      audio: [],
      audioClips: [],
      markers: [],
    });
    expect((xml2.match(/<file id="f1">/g) ?? []).length).toBe(1);
    expect((xml2.match(/<file id="f1"\/>/g) ?? []).length).toBe(1);
  });
  it("includes the marker and the audio clip", () => {
    expect(xml).toContain("<marker>");
    expect(xml).toContain("<name>Hook</name>");
    expect(xml).toContain("Music.wav");
  });
});
