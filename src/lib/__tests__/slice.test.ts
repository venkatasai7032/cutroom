import { describe, expect, it } from "vitest";
import { sliceRange, sliceTotal } from "../slice";
import type { Segment, TextOverlay, AudioItem, OverlayItem } from "../../store/editorStore";

const seg = (id: string, start: number, end: number, speed = 1): Segment => ({
  id,
  clipId: "c" + id,
  start,
  end,
  speed,
} as unknown as Segment);
const text = (id: string, start: number, duration: number): TextOverlay =>
  ({ id, text: id, start, duration, x: 50, y: 80, size: 6, color: "#fff", bold: true, font: "Arial" }) as TextOverlay;
const aud = (id: string, start: number, duration: number): AudioItem =>
  ({ id, audioId: "a" + id, start, offset: 0, duration, volume: 1 }) as AudioItem;
const ovl = (id: string, start: number, duration: number): OverlayItem =>
  ({ id, assetId: "v" + id, start, offset: 0, duration, x: 50, y: 50, scale: 0.5, rotation: 0, opacity: 1, row: 0 }) as OverlayItem;

describe("sliceRange", () => {
  const timeline = [seg("1", 0, 4), seg("2", 0, 4), seg("3", 0, 4)]; // 12 s total

  it("drops fully-outside segments and re-zeroes", () => {
    const r = sliceRange(timeline, [], [], [], 5, 8);
    expect(r.timeline).toHaveLength(1);
    expect(r.timeline[0].id).toBe("2");
    expect(r.timeline[0].start).toBeCloseTo(1, 5);
    expect(r.timeline[0].end).toBeCloseTo(4, 5);
  });

  it("clips a boundary segment in source time at constant speed", () => {
    const r = sliceRange(timeline, [], [], [], 2, 6);
    expect(r.timeline.map((s) => s.id)).toEqual(["1", "2"]);
    expect(r.timeline[0].start).toBeCloseTo(2, 5); // cut into source of seg 1
    expect(r.timeline[1].start).toBeCloseTo(0, 5);
    expect(r.timeline[1].end).toBeCloseTo(2, 5);
  });

  it("clips and shifts texts, audio and overlays with offset tracking", () => {
    const r = sliceRange(
      timeline,
      [text("t1", 1, 3), text("t2", 100, 2)],
      [aud("a1", 2, 6)],
      [ovl("o1", 3, 10)],
      2.5,
      8
    );
    expect(r.texts).toHaveLength(1);
    expect(r.texts[0].start).toBe(0);
    expect(r.texts[0].duration).toBeCloseTo(1.5, 5);
    expect(r.audio[0].start).toBe(0);
    expect(r.audio[0].duration).toBeCloseTo(5.5, 5);
    expect(r.audio[0].offset).toBeCloseTo(0.5, 5);
    expect(r.overlays[0].start).toBeCloseTo(0.5, 5);
    expect(r.overlays[0].offset).toBe(0); // overlay starts after inT — source untouched
    expect(r.overlays[0].duration).toBeCloseTo(5, 5);
  });

  it("rebases overlay pose keyframes when head-clipped", () => {
    const ov = {
      ...ovl("k1", 3, 10),
      keys: [
        { t: 0, x: 10, y: 10, scale: 1, rotation: 0, opacity: 1 },
        { t: 4, x: 90, y: 10, scale: 1.4, rotation: 0, opacity: 1 },
      ],
    } as OverlayItem;
    const r = sliceRange(timeline, [], [], [ov], 4, 8);
    expect(r.overlays).toHaveLength(1);
    expect(r.overlays[0].offset).toBeCloseTo(1, 5);
    expect(r.overlays[0].keys?.map((k) => k.t)).toEqual([-1, 3]);
  });

  it("rebases gain-automation keys when an audio item is head-clipped", () => {
    const auto = {
      ...aud("g1", 1, 6),
      volumeKeys: [
        { t: 0, gain: 0.2 },
        { t: 2, gain: 1.4 },
        { t: 5, gain: 0.8 },
      ],
    } as AudioItem;
    const r = sliceRange(timeline, [], [auto], [], 2.5, 8);
    expect(r.audio).toHaveLength(1);
    expect(r.audio[0].offset).toBeCloseTo(1.5, 5);
    expect(r.audio[0].volumeKeys?.[0].t).toBeCloseTo(-1.5, 5); // kept for interpolation
    expect(r.audio[0].volumeKeys?.map((k) => k.t)).toEqual([-1.5, 0.5, 3.5]);
  });

  it("rebases xf keyframes and trims fades on head/tail clipping", () => {
    const rich = {
      ...seg("9", 0, 8),
      fadeIn: 1.5,
      fadeOut: 1.5,
      xf: {
        scale: 1,
        x: 0,
        y: 0,
        rotation: 0,
        keys: [
          { t: 0, scale: 1, x: 0, y: 0, rotation: 0 },
          { t: 6, scale: 1.5, x: 10, y: 0, rotation: 0 },
        ],
      },
    } as unknown as Segment;
    const r = sliceRange([rich], [], [], [], 2, 6); // trims 2 s off head, 2 s off tail
    expect(r.timeline).toHaveLength(1);
    expect(r.timeline[0].fadeIn).toBeCloseTo(0, 5); // head fully consumed
    expect(r.timeline[0].fadeOut).toBeCloseTo(0, 5); // tail fully consumed
    expect(r.timeline[0].xf?.keys?.[0].t).toBeCloseTo(-2, 5); // key shifted back
    expect(r.timeline[0].xf?.keys?.[1].t).toBeCloseTo(4, 5);
  });

  it("rebases karaoke word timings when a caption is head-clipped", () => {
    const cap = {
      ...text("w1", 1, 4),
      karaoke: true,
      words: [
        { text: "a", offset: 0, duration: 0.4 },
        { text: "b", offset: 0.5, duration: 0.4 },
        { text: "c", offset: 3.2, duration: 0.4 },
      ],
    } as TextOverlay;
    const r = sliceRange(timeline, [cap], [], [], 2.5, 8);
    expect(r.texts).toHaveLength(1);
    expect(r.texts[0].start).toBe(0);
    expect(r.texts[0].words?.map((w) => w.text)).toEqual(["c"]);
    expect(r.texts[0].words?.[0].offset).toBeCloseTo(1.7, 5);
  });
});

describe("sliceTotal", () => {
  it("returns null with no points or inverted range", () => {
    expect(sliceTotal(null, null, 10)).toBeNull();
    expect(sliceTotal(8, 2, 10)).toBeNull();
  });
  it("clamps to the timeline", () => {
    expect(sliceTotal(-1, 99, 10)).toEqual({ inT: 0, outT: 10 });
    expect(sliceTotal(2, 6, 10)).toEqual({ inT: 2, outT: 6 });
  });
});
