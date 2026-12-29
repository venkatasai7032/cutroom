import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  LOUDNESS_PRESETS,
  SOCIAL_LUFS,
  clampLufs,
  loudnessPresetForLufs,
} from "../src/lib/loudnessPresets";
import { splitAudioItem, splitTextOverlay } from "../src/lib/splitItems";
import { segOpacity } from "../src/lib/timeline";
import { transitionStyles } from "../src/lib/transition";
import { textAnimState } from "../src/lib/animation";
import { useEditorStore, type TextOverlay } from "../src/store/editorStore";

describe("loudnessPresets", () => {
  it("social default is -14 LUFS", () => {
    assert.equal(SOCIAL_LUFS, -14);
    assert.equal(loudnessPresetForLufs(-14)?.id, "social");
    assert.equal(loudnessPresetForLufs(-16)?.id, "podcast");
    assert.equal(loudnessPresetForLufs(-99), undefined);
  });

  it("clamps into the store range and survives NaN", () => {
    assert.equal(clampLufs(-14.4), -14);
    assert.equal(clampLufs(0), -8);
    assert.equal(clampLufs(-60), -30);
    assert.equal(clampLufs(Number.NaN), SOCIAL_LUFS);
    assert.ok(LOUDNESS_PRESETS.length >= 4);
  });
});

describe("segOpacity", () => {
  it("defaults to opaque and clamps", () => {
    assert.equal(segOpacity({}), 1);
    assert.equal(segOpacity(null), 1);
    assert.equal(segOpacity({ opacity: 0.5 }), 0.5);
    assert.equal(segOpacity({ opacity: 2 }), 1);
    assert.equal(segOpacity({ opacity: -1 }), 0);
  });
});

describe("new transitions", () => {
  it("zoom-out shrinks the outgoing clip over a settling incoming one", () => {
    const s = transitionStyles("zoom-out", 0.5);
    assert.equal(s.aOnTop, true);
    assert.match(String(s.a.transform), /scale\(0\.875\)/);
    assert.equal(s.a.opacity, 0.5);
    assert.match(String(s.b.transform), /scale\(1\.09\d*\)/);
  });

  it("wipe-left reveals from the right", () => {
    const s = transitionStyles("wipe-left", 0.25);
    assert.match(String(s.b.clipPath), /inset\(0 0 0 75%\)/);
  });

  it("slide-up/down move on Y", () => {
    assert.match(String(transitionStyles("slide-up", 0.5).a.transform ?? ""), /translateY\(-50%\)/);
    assert.match(String(transitionStyles("slide-up", 0.5).b.transform ?? ""), /translateY\(50%\)/);
    assert.match(String(transitionStyles("slide-down", 0.5).b.transform ?? ""), /translateY\(-50%\)/);
  });
});

describe("new text animations", () => {
  const base = { start: 0, duration: 4, animDur: 0.5 };
  it("bounce starts small and lands at full size", () => {
    const at0 = textAnimState({ ...base, animIn: "bounce" }, 0);
    assert.ok(at0.scale < 0.5, `scale ${at0.scale}`);
    const settled = textAnimState({ ...base, animIn: "bounce" }, 1);
    assert.equal(settled.scale, 1);
  });
  it("rotate-in / blur-in / slide-left start displaced", () => {
    assert.equal(textAnimState({ ...base, animIn: "rotate-in" }, 0).rotation, -9);
    assert.equal(textAnimState({ ...base, animIn: "blur-in" }, 0).blur, 14);
    assert.equal(textAnimState({ ...base, animIn: "slide-left" }, 0).dx, -8);
    const mid = textAnimState({ ...base, animIn: "rotate-in" }, 0.25);
    assert.ok(mid.rotation > -9 && mid.rotation < 0);
  });
});

describe("splitTextOverlay", () => {
  const tx: TextOverlay = {
    id: "t1",
    text: "hello world",
    start: 10,
    duration: 2,
    x: 50,
    y: 80,
    size: 7,
    color: "#fff",
    bold: true,
    font: "Arial, sans-serif",
    words: [
      { text: "hello", start: 0, end: 1 },
      { text: "world", start: 1, end: 2 },
    ],
  };

  it("splits caption words at the cut", () => {
    const pair = splitTextOverlay(tx, 11, "l", "r");
    assert.ok(pair);
    assert.equal(pair[0].duration, 1);
    assert.deepEqual(pair[0].words?.map((w) => w.text), ["hello"]);
    assert.equal(pair[1].start, 11);
    assert.equal(pair[1].duration, 1);
    assert.deepEqual(pair[1].words?.map((w) => w.text), ["world"]);
    assert.equal(pair[1].words?.[0].start, 0);
  });

  it("refuses edge cuts", () => {
    assert.equal(splitTextOverlay(tx, 10.01, "l", "r"), null);
    assert.equal(splitTextOverlay(tx, 11.99, "l", "r"), null);
  });

  it("splits hand-typed text at a word boundary", () => {
    const manual: TextOverlay = { ...tx, words: undefined, text: "hello brave world", duration: 3 };
    const pair = splitTextOverlay(manual, 11, "l", "r");
    assert.ok(pair);
    assert.equal(pair[0].text, "hello");
    assert.equal(pair[1].text, "brave world");
  });
});

describe("splitAudioItem", () => {
  it("advances the source offset on the right piece", () => {
    const item = { id: "a", audioId: "m1", start: 5, offset: 2, duration: 10, volume: 0.8 };
    const pair = splitAudioItem(item, 9, "l", "r");
    assert.ok(pair);
    assert.equal(pair[0].duration, 4);
    assert.equal(pair[1].start, 9);
    assert.equal(pair[1].offset, 6);
    assert.equal(pair[1].duration, 6);
    assert.equal(splitAudioItem(item, 5.01, "l", "r"), null);
  });
});

describe("store split actions", () => {
  function reset() {
    useEditorStore.setState({
      clips: [],
      timeline: [],
      texts: [],
      audioClips: [],
      audio: [],
      overlayAssets: [],
      overlays: [],
      adjustments: [],
      selectedSegmentId: null,
      selectedSegmentIds: [],
      penEditId: null,
      animClipboard: null,
      selectedTextId: null,
      selectedAudioId: null,
      selectedOverlayId: null,
      clipboard: null,
      playhead: 0,
      isPlaying: false,
      isRecording: false,
      past: [],
      future: [],
    });
  }

  it("splitTextAtPlayhead cuts the selected text in one undo step", () => {
    reset();
    useEditorStore.setState({
      texts: [
        {
          id: "t1",
          text: "hello world",
          start: 0,
          duration: 4,
          x: 50,
          y: 80,
          size: 7,
          color: "#ffffff",
          bold: true,
          font: "Arial, sans-serif",
          words: [
            { text: "hello", start: 0, end: 2 },
            { text: "world", start: 2, end: 4 },
          ],
        },
      ],
      selectedTextId: "t1",
      playhead: 2,
    });
    useEditorStore.getState().splitTextAtPlayhead();
    const s = useEditorStore.getState();
    assert.equal(s.texts.length, 2);
    assert.equal(s.texts[1].start, 2);
    assert.equal(s.selectedTextId, s.texts[1].id);
    assert.equal(s.past.length, 1);
  });

  it("splitAudioAtPlayhead cuts the music under the playhead", () => {
    reset();
    useEditorStore.setState({
      audioClips: [{ id: "m1", name: "song", url: "blob:m1", duration: 60 }],
      audio: [{ id: "a1", audioId: "m1", start: 0, offset: 0, duration: 20, volume: 1 }],
      selectedAudioId: "a1",
      playhead: 8,
    });
    useEditorStore.getState().splitAudioAtPlayhead();
    const s = useEditorStore.getState();
    assert.equal(s.audio.length, 2);
    assert.equal(s.audio[1].start, 8);
    assert.equal(s.audio[1].offset, 8);
    assert.equal(s.audio[1].duration, 12);
  });
});
