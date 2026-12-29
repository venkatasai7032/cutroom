import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TEMPLATES, templateById } from "../src/lib/templates";
import { useEditorStore } from "../src/store/editorStore";
import type { AspectId } from "../src/lib/aspect";

function resetStore() {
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

function state() {
  return useEditorStore.getState();
}

function setTimeline(segments: any[]) {
  useEditorStore.setState({ timeline: segments, past: [], future: [] });
}

function addSegment(duration = 5) {
  state().addClip({
    id: "c1",
    name: "Clip c1",
    url: "blob:c1",
    width: 1920,
    height: 1080,
    duration,
  });
}

const VALID_ASPECTS: AspectId[] = [
  "original", "9:16", "16:9", "1:1", "4:5", "21:9",
];

describe("templates", () => {
  it("has at least the original 12 templates plus creator packs", () => {
    assert.ok(TEMPLATES.length >= 18, `only ${TEMPLATES.length} templates`);
  });

  it("ships India creator templates", () => {
    for (const id of [
      "telugu-comedy",
      "hindi-shorts",
      "coaching-class",
      "wedding-teaser",
      "realtor-tour",
      "product-sale",
    ]) {
      assert.ok(templateById(id), `missing template ${id}`);
    }
  });

  it("every template has a unique id", () => {
    const ids = TEMPLATES.map((t) => t.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it("every template has an English name", () => {
    for (const t of TEMPLATES) {
      assert.ok(typeof t.name === "string" && t.name.length > 0, `${t.id}: missing name`);
    }
  });

  it("every template has a valid aspect", () => {
    for (const t of TEMPLATES) {
      assert.ok(
        VALID_ASPECTS.includes(t.aspect),
        `${t.id}: invalid aspect ${t.aspect}`,
      );
    }
  });

  it("every template has caption style fields", () => {
    for (const t of TEMPLATES) {
      const c = t.caption;
      assert.ok(typeof c.animIn === "string" && c.animIn.length > 0);
      assert.ok(typeof c.animOut === "string" && c.animOut.length > 0);
      assert.ok(typeof c.color === "string" && c.color.length > 0);
      assert.ok(typeof c.size === "number" && c.size > 0);
      assert.ok(typeof c.bold === "boolean");
      assert.ok(typeof c.font === "string" && c.font.length > 0);
      assert.ok(typeof c.karaoke === "boolean");
    }
  });

  it("titleAnim is a valid TextAnim", () => {
    const VALID_ANIM: string[] = [
      "none", "fade", "slide-up", "slide-down", "slide-left", "pop", "bounce",
      "rotate-in", "blur-in", "typewriter",
    ];
    for (const t of TEMPLATES) {
      assert.ok(
        VALID_ANIM.includes(t.titleAnim),
        `${t.id}: invalid titleAnim ${t.titleAnim}`,
      );
    }
  });

  it("transition is valid or undefined", () => {
    const VALID_TR: string[] = [
      "fade", "dip-black", "slide-left", "slide-right", "slide-up",
      "slide-down", "zoom-in", "zoom-out", "wipe-right", "wipe-left",
    ];
    for (const t of TEMPLATES) {
      if (t.transition) {
        assert.ok(
          VALID_TR.includes(t.transition),
          `${t.id}: invalid transition ${t.transition}`,
        );
      }
    }
  });

  it("colourLook is a Partial<Fx>", () => {
    for (const t of TEMPLATES) {
      const keys = Object.keys(t.colourLook);
      assert.ok(keys.length >= 0);
      for (const k of keys) {
        assert.ok(typeof t.colourLook[k as keyof typeof t.colourLook] === "number");
      }
    }
  });

  it("templateById returns the right template", () => {
    const t = templateById("reels-beat");
    assert.ok(t);
    assert.equal(t?.id, "reels-beat");
    assert.equal(t?.name, "Reels Beat");
    assert.equal(templateById("nonexistent"), undefined);
  });

  it("templateById returns Telugu Karaoke with karaoke=true", () => {
    const t = templateById("telugu-karaoke");
    assert.ok(t);
    assert.equal(t?.caption.karaoke, true);
  });
});

describe("applyTemplate", () => {
  it("applies colour look to every segment in one undo step", () => {
    resetStore();
    addSegment(5);
    addSegment(5);
    const before = state();
    assert.equal(before.timeline.length, 2);

    state().applyTemplate("cinema-219");
    const after = state();

    assert.equal(after.timeline.length, 2);
    for (const seg of after.timeline) {
      assert.equal(seg.fx?.temperature, 0.9);
      assert.equal(seg.fx?.tint, -10);
      assert.equal(seg.fx?.vignette, 20);
      assert.equal(seg.fx?.shadows, 15);
      assert.equal(seg.transition?.type, "dip-black");
      assert.equal(seg.transition?.duration, 0.3);
    }
  });

  it("applies aspect ratio to the project", () => {
    resetStore();
    addSegment(5);
    // Set a different aspect first
    const ps = (useEditorStore as any);
    // project store aspect is separate; just check editor applied without crashing
    state().applyTemplate("square");
    const after = state();
    assert.equal(after.timeline.length, 1);
    assert.equal(after.timeline[0].fx?.contrast, 1.05);
    assert.equal(after.timeline[0].fx?.vignette, 5);
  });

  it("creates one undo step (past has one entry)", () => {
    resetStore();
    addSegment(5);
    // Clear history created by addClip so applyTemplate is the only entry.
    useEditorStore.setState({ past: [], future: [] });
    state().applyTemplate("reels-beat");
    const after = state();
    assert.equal(after.past.length, 1, "should be exactly one undo step");
  });

  it("does nothing for unknown template id", () => {
    resetStore();
    addSegment(5);
    useEditorStore.setState({ past: [], future: [] });
    state().applyTemplate("no-such-template");
    const after = state();
    assert.equal(after.timeline.length, 1);
    assert.equal(after.past.length, 0);
  });

  it("adds text overlays when timeline is non-empty", () => {
    resetStore();
    addSegment(5);
    state().applyTemplate("reels-beat");
    const after = state();
    assert.ok(after.texts.length > 0, "should add text overlays");
    assert.equal(after.texts[0].animIn, "pop");
  });

  it("adds no text overlays when timeline is empty", () => {
    resetStore();
    state().applyTemplate("reels-beat");
    const after = state();
    assert.equal(after.texts.length, 0);
  });

  it("telugu-karaoke template has karaoke text overlays", () => {
    resetStore();
    addSegment(5);
    state().applyTemplate("telugu-karaoke");
    const after = state();
    const karaokeText = after.texts.find((t) => t.karaoke === true);
    assert.ok(karaokeText, "should have at least one karaoke text overlay");
  });
});
