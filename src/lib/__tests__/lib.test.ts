import { describe, expect, it } from "vitest";
import { DUCK_GAIN, duckActiveAt, fadeMul, isVoiceName } from "../audio";
import { applySnap, snapPoints } from "../snap";
import { resolveRatio, needsBlurFill } from "../aspect";
import { textAnimState, typedParts } from "../animation";
import { transitionAt, transitionStyles } from "../transition";
import { locate, segDur, totalDuration } from "../timeline";
import type { Segment, TextOverlay } from "../../store/editorStore";

describe("fadeMul", () => {
  it("is 1 without fades", () => {
    expect(fadeMul(0.5, 10, 0, 0)).toBe(1);
  });
  it("ramps up during fade in", () => {
    expect(fadeMul(0, 10, 2, 0)).toBe(0);
    expect(fadeMul(1, 10, 2, 0)).toBeCloseTo(0.5, 5);
    expect(fadeMul(2, 10, 2, 0)).toBe(1);
  });
  it("ramps down during fade out", () => {
    expect(fadeMul(7, 10, 0, 2)).toBe(1);
    expect(fadeMul(9, 10, 0, 2)).toBeCloseTo(0.5, 5);
    expect(fadeMul(10, 10, 0, 2)).toBe(0);
  });
  it("clamps overlapping fades to half the duration", () => {
    // fades longer than half the clip must not cross; output stays in [0,1]
    for (let t = 0; t <= 1; t += 0.05) {
      const v = fadeMul(t, 1, 5, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe("isVoiceName / duckActiveAt", () => {
  it("matches voiceover clip names", () => {
    expect(isVoiceName("Voiceover")).toBe(true);
    expect(isVoiceName("voice_003.wav")).toBe(true);
    expect(isVoiceName("music.mp3")).toBe(false);
    expect(isVoiceName(undefined)).toBe(false);
  });
  it("detects an active voice range", () => {
    const audio = [
      {
        id: "1",
        audioId: "voice-clip",
        start: 2,
        offset: 0,
        duration: 3,
        volume: 1,
      },
    ];
    const isVoice = (id: string) => id === "voice-clip";
    expect(duckActiveAt(1, audio, isVoice)).toBe(false);
    expect(duckActiveAt(2, audio, isVoice)).toBe(true);
    expect(duckActiveAt(4.9, audio, isVoice)).toBe(true);
    expect(duckActiveAt(5, audio, isVoice)).toBe(false);
  });
  it("exposes a sane duck gain", () => {
    expect(DUCK_GAIN).toBeGreaterThan(0);
    expect(DUCK_GAIN).toBeLessThan(1);
  });
});

describe("snap", () => {
  const timeline: Segment[] = [
    { id: "s1", clipId: "c1", start: 0, end: 4, volume: 1 },
    { id: "s2", clipId: "c2", start: 0, end: 3, volume: 1 },
  ];
  it("collects boundaries, total and playhead", () => {
    const pts = snapPoints(
      { timeline, texts: [], audio: [], overlays: [], playhead: 1.5 },
      { kind: "playhead", id: "" }
    );
    expect(pts).toContain(0);
    expect(pts).toContain(4);
    expect(pts).toContain(7);
    expect(pts).not.toContain(1.5);
  });
  it("snaps within threshold only", () => {
    expect(applySnap(3.94, [4, 0, 7], 0.1)).toBe(4);
    expect(applySnap(3.8, [4, 0, 7], 0.1)).toBe(3.8);
  });
});

describe("aspect", () => {
  it("resolveRatio falls back to source dims", () => {
    expect(resolveRatio("original", { width: 1920, height: 1080 })).toBeCloseTo(16 / 9);
    expect(resolveRatio("9:16")).toBeCloseTo(9 / 16);
  });
  it("needsBlurFill only when aspect mismatch + blur enabled", () => {
    expect(needsBlurFill("9:16", "blur", 1920, 1080)).toBe(true);
    expect(needsBlurFill("9:16", "black", 1920, 1080)).toBe(false);
    expect(needsBlurFill("original", "blur", 1920, 1080)).toBe(false);
    expect(needsBlurFill("16:9", "blur", 1920, 1080)).toBe(false);
    expect(needsBlurFill("9:16", "blur", 0, 0)).toBe(false);
  });
});

describe("timeline", () => {
  const tl: Segment[] = [
    { id: "a", clipId: "c", start: 1, end: 3, volume: 1 },
    { id: "b", clipId: "c", start: 0, end: 2, volume: 1, speed: 2 },
  ];
  it("segDur accounts for speed", () => {
    expect(segDur(tl[0])).toBeCloseTo(2);
    expect(segDur(tl[1])).toBeCloseTo(1);
    expect(totalDuration(tl)).toBeCloseTo(3);
  });
  it("locate finds the right segment and offset", () => {
    const l = locate(tl, 2.5);
    expect(l?.index).toBe(1);
    expect(l?.offset).toBeCloseTo(0.5);
    // Beyond the end clamps to the final frame (exporter depends on this).
    const end = locate(tl, 99);
    expect(end?.index).toBe(1);
    expect(locate([], 0)).toBeNull();
  });
});

describe("text anims", () => {
  const base: TextOverlay = {
    id: "t1",
    text: "hello world",
    start: 0,
    duration: 4,
    x: 50,
    y: 50,
    size: 8,
    color: "#fff",
    bold: true,
    font: "Arial",
    animIn: "slam",
    animOut: "none",
    animDur: 0.5,
  };
  it("slam starts big and settles", () => {
    const a0 = textAnimState(base, 0);
    const a1 = textAnimState(base, 4);
    expect(a0.scale).toBeGreaterThan(1);
    expect(a1.scale).toBeCloseTo(1, 1);
    expect(a1.opacity).toBeCloseTo(1, 5);
  });
  it("flicker never produces invalid opacity", () => {
    for (let t = 0; t < 4; t += 0.03) {
      const v = textAnimState({ ...base, animIn: "flicker" }, t).opacity;
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it("typewriter reveals characters progressively", () => {
    const t0 = typedParts({ ...base, animIn: "typewriter" }, 0);
    const t1 = typedParts({ ...base, animIn: "typewriter" }, 0.25);
    const t2 = typedParts({ ...base, animIn: "typewriter" }, 1);
    expect(t0[0].length).toBeLessThanOrEqual(t1[0].length);
    expect(t2[1]).toBe("");
  });
});

describe("transitions", () => {
  const tl: Segment[] = [
    { id: "a", clipId: "c1", start: 0, end: 4, volume: 1 },
    {
      id: "b",
      clipId: "c2",
      start: 0,
      end: 4,
      volume: 1,
      transition: { type: "iris", duration: 1 },
    },
  ];
  it("iris uses a circular clip reveal", () => {
    const st = transitionStyles("iris", 0.5);
    expect(st.b.clipPath).toContain("circle(");
  });
  it("zoom-out scales the incoming clip", () => {
    const st = transitionStyles("zoom-out", 0.5);
    expect(st.b.transform).toContain("scale(");
    expect(st.a.opacity).toBeCloseTo(0.5, 5);
  });
  it("transitionAt picks up a boundary mid-way", () => {
    const t = transitionAt(tl, 3.5);
    expect(t).not.toBeNull();
    expect(t?.type).toBe("iris");
  });
});
