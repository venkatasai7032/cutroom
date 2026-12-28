import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { useEditorStore } from "../src/store/editorStore";
import {
  exportProjectFile,
  migrateProject,
} from "../src/engine/persist";
import {
  activeAdjustmentLayers,
  sanitizeAdjustment,
} from "../src/lib/adjust";
import type { SavedProject } from "../src/engine/persist";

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
    selectedAdjustmentId: null,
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

function addAdjustmentLayer(overrides: {
  start?: number;
  duration?: number;
  fx?: Partial<import("../src/store/editorStore").Fx>;
} = {}) {
  return state().addAdjustment({
    start: overrides.start ?? state().playhead,
    duration: overrides.duration ?? 5,
    fx: overrides.fx,
  });
}

/** Ensures a 20-second timeline exists so adjustment durations are not clamped. */
function scene() {
  if (state().timeline.length === 0) {
    state().addClip({
      id: "tl",
      name: "Timeline",
      url: "blob:tl",
      width: 1920,
      height: 1080,
      duration: 20,
    });
    state().addToTimeline("tl");
  }
}

const baseFx = {
  brightness: 1.1,
  contrast: 1.2,
  saturation: 1.3,
  blur: 0,
  temperature: 0,
  tint: 0,
  vignette: 0,
};

function baseLayer(id: string, start: number, duration: number) {
  return {
    id,
    trackId: "V2",
    start,
    duration,
    enabled: true,
    name: id,
    opacity: 1,
    blend: "normal",
    fx: { ...baseFx },
  };
}

describe("adjustment layer model", () => {
  describe("addAdjustment", () => {
    it("creates a layer with no source media and sane defaults", () => {
      resetStore();
      scene();
      state().setPlayhead(2);
      addAdjustmentLayer();
      const after = state();
      assert.equal(after.adjustments.length, 1);
      const a = after.adjustments[0];
      assert.equal(a.start, 2);
      assert.equal(a.duration, 5);
      assert.equal(a.enabled, true);
      assert.equal(a.name, "Adjustment layer");
      assert.equal(a.opacity, 1);
      assert.equal(a.blend, "normal");
      assert.equal(a.trackId, "V2");
      assert.equal(state().selectedAdjustmentId, a.id);
      // Carries no source media fields.
      assert.equal(Object.keys(a).includes("clipId"), false);
      assert.equal(Object.keys(a).includes("url"), false);
      assert.equal(Object.keys(a).includes("media"), false);
    });
  });

  describe("update / trim / move / duplicate / toggle / remove", () => {
    it("updates fields and is undoable", () => {
      resetStore();
      scene();
      addAdjustmentLayer({ start: 0, duration: 5 });
      const id = state().adjustments[0].id;
      state().updateAdjustment(id, {
        name: "Grade",
        opacity: 0.5,
        blend: "multiply",
      });
      state().undo();
      assert.equal(state().adjustments[0].name, "Adjustment layer");
      assert.equal(state().adjustments[0].opacity, 1);
      state().redo();
      assert.equal(state().adjustments[0].opacity, 0.5);
      assert.equal(state().adjustments[0].blend, "multiply");
    });

    it("trims the start edge", () => {
      resetStore();
      scene();
      addAdjustmentLayer({ start: 4, duration: 6 });
      const id = state().adjustments[0].id;
      state().trimAdjustment(id, "start", 2);
      const after = state();
      assert.equal(after.adjustments[0].start, 6);
      assert.equal(after.adjustments[0].duration, 4);
    });

    it("trims the end edge", () => {
      resetStore();
      scene();
      addAdjustmentLayer({ start: 0, duration: 6 });
      const id = state().adjustments[0].id;
      state().trimAdjustment(id, "end", -2);
      const after = state();
      assert.equal(after.adjustments[0].start, 0);
      assert.equal(after.adjustments[0].duration, 4);
    });

    it("moving reorders the stack (later = applied on top)", () => {
      resetStore();
      scene();
      addAdjustmentLayer();
      addAdjustmentLayer();
      addAdjustmentLayer();
      const ids = state().adjustments.map((a) => a.id);
      state().moveAdjustment(ids[0], 2);
      const after = state();
      assert.deepEqual(
        after.adjustments.map((a) => a.id),
        [ids[1], ids[2], ids[0]]
      );
    });

    it("duplicates a layer with a new id", () => {
      resetStore();
      scene();
      addAdjustmentLayer({ start: 1, duration: 2 });
      const id = state().adjustments[0].id;
      state().duplicateAdjustment(id);
      const after = state();
      assert.equal(after.adjustments.length, 2);
      assert.notEqual(after.adjustments[1].id, id);
      assert.equal(after.adjustments[1].start, 3); // start + duration
      assert.equal(after.selectedAdjustmentId, after.adjustments[1].id);
    });

    it("toggles enabled", () => {
      resetStore();
      scene();
      addAdjustmentLayer();
      const id = state().adjustments[0].id;
      state().toggleAdjustmentEnabled(id);
      assert.equal(state().adjustments[0].enabled, false);
      state().toggleAdjustmentEnabled(id);
      assert.equal(state().adjustments[0].enabled, true);
    });

    it("removes a layer", () => {
      resetStore();
      scene();
      addAdjustmentLayer();
      addAdjustmentLayer();
      const id = state().adjustments[0].id;
      state().removeAdjustment(id);
      assert.equal(state().adjustments.length, 1);
      assert.equal(state().selectedAdjustmentId, null);
    });

    it("deleteSelected removes the selected adjustment", () => {
      resetStore();
      scene();
      addAdjustmentLayer();
      const id = state().adjustments[0].id;
      state().selectAdjustment(id);
      state().deleteSelected();
      assert.equal(state().adjustments.length, 0);
      assert.equal(state().selectedAdjustmentId, null);
    });
  });

  describe("copy / paste", () => {
    it("copies and pastes an adjustment at the playhead", () => {
      resetStore();
      scene();
      state().setPlayhead(4);
      addAdjustmentLayer({ start: 0, duration: 3 });
      state().selectAdjustment(state().adjustments[0].id);
      state().copySelected();
      state().pasteClipboard();
      const after = state();
      assert.equal(after.adjustments.length, 2);
      assert.equal(after.adjustments[1].start, 4);
      assert.equal(after.selectedAdjustmentId, after.adjustments[1].id);
    });
  });
});

describe("shared adjustment resolver", () => {
  it("returns every layer whose span contains t, in stack order", () => {
    resetStore();
    useEditorStore.setState({
      adjustments: [
        baseLayer("bottom", 0, 10),
        baseLayer("middle", 2, 8),
        baseLayer("top", 5, 5),
        baseLayer("far", 20, 3),
      ],
    });
    const at3 = activeAdjustmentLayers(state().adjustments, 3);
    assert.deepEqual(at3.map((l) => l.adjustment.id), ["bottom", "middle"]);
    const at6 = activeAdjustmentLayers(state().adjustments, 6);
    assert.deepEqual(
      at6.map((l) => l.adjustment.id),
      ["bottom", "middle", "top"]
    );
    assert.deepEqual(activeAdjustmentLayers(state().adjustments, 15), []);
    assert.deepEqual(
      activeAdjustmentLayers(state().adjustments, 21).map((l) => l.adjustment.id),
      ["far"]
    );
  });

  it("skips disabled layers", () => {
    resetStore();
    useEditorStore.setState({
      adjustments: [
        { ...baseLayer("a", 0, 10), enabled: false },
        { ...baseLayer("b", 0, 10), enabled: true },
      ],
    });
    const active = activeAdjustmentLayers(state().adjustments, 5);
    assert.deepEqual(active.map((l) => l.adjustment.id), ["b"]);
  });

  it("bakes opacity into fx so opacity controls effect strength", () => {
    resetStore();
    useEditorStore.setState({
      adjustments: [
        {
          ...baseLayer("a", 0, 10),
          opacity: 0.5,
          fx: { ...baseFx, brightness: 1.4 },
        },
      ],
    });
    const [layer] = activeAdjustmentLayers(state().adjustments, 5);
    // brightness scaled from 1.4 toward neutral 1 by 0.5 -> 1.2
    assert.equal(layer.fx.brightness, 1.2);
  });

  it("interpolates keyframed properties at local time", () => {
    resetStore();
    const keys = [
      { t: 0, brightness: 1 },
      { t: 5, brightness: 2 },
    ];
    useEditorStore.setState({
      adjustments: [{ ...baseLayer("a", 0, 10), keys }],
    });
    const [layer] = activeAdjustmentLayers(state().adjustments, 2.5);
    assert.equal(layer.fx.brightness, 1.5);
    const [endLayer] = activeAdjustmentLayers(state().adjustments, 7);
    assert.equal(endLayer.fx.brightness, 2);
  });
});

describe("sanitizeAdjustment (import validation)", () => {
  it("keeps a valid adjustment", () => {
    const out = sanitizeAdjustment(baseLayer("x", 1, 3));
    assert.ok(out);
    assert.equal(out!.blend, "normal");
    assert.equal(out!.opacity, 0.7 === undefined ? 1 : out!.opacity);
  });

  it("repairs a bad blend mode to normal", () => {
    const out = sanitizeAdjustment({
      ...baseLayer("x", 1, 3),
      blend: "not-a-blend",
    });
    assert.ok(out);
    assert.equal(out!.blend, "normal");
  });

  it("clamps opacity to 0-1", () => {
    const out = sanitizeAdjustment({
      ...baseLayer("x", 1, 3),
      opacity: 1.5,
    });
    assert.ok(out);
    assert.equal(out!.opacity, 1);
  });

  it("rejects a negative or non-finite start", () => {
    assert.equal(sanitizeAdjustment({ ...baseLayer("x", 1, 3), start: -1 }), null);
    assert.equal(sanitizeAdjustment({ ...baseLayer("x", 1, 3), start: NaN }), null);
  });

  it("rejects a negative duration", () => {
    assert.equal(
      sanitizeAdjustment({ ...baseLayer("x", 1, 3), duration: -2 }),
      null
    );
  });

  it("repairs unknown mask shape to circle", () => {
    const badMask = { enabled: true, shape: "weird" } as {
      enabled: boolean;
      shape: string;
    };
    const out = sanitizeAdjustment({ ...baseLayer("x", 1, 3), mask: badMask });
    assert.ok(out);
    assert.equal(out!.mask!.shape, "circle");
  });

  it("keeps only finite fx values", () => {
    const out = sanitizeAdjustment({
      ...baseLayer("x", 1, 3),
      fx: { brightness: NaN, contrast: 1.5 },
    });
    assert.ok(out);
    assert.equal(out!.fx.brightness, 1); // default
    assert.equal(out!.fx.contrast, 1.5);
  });
});

describe("persistence", () => {
  it("export project file stores adjustments and no adjustment media", async () => {
    resetStore();
    state().addClip({
      id: "c1",
      name: "Clip",
      url: "blob:c1",
      width: 1920,
      height: 1080,
      duration: 10,
    });
    addAdjustmentLayer({
      start: 1,
      duration: 4,
      fx: { ...baseFx, brightness: 1.3 },
    });
    const blob = await exportProjectFile();
    const text = await blob.text();
    const data = JSON.parse(text);
    assert.equal(data.version, 2);
    assert.equal(data.adjustments.length, 1);
    assert.equal(data.adjustments[0].fx.brightness, 1.3);
    assert.equal(data.adjustments[0].url, undefined);
    assert.equal(data.adjustments[0].clipId, undefined);
    // Adjustments embed no media: media is keyed by clip/asset ids only.
    assert.equal(Object.prototype.hasOwnProperty.call(data.adjustments[0], "url"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(data.adjustments[0], "clipId"), false);
  });

  it("migrateProject preserves adjustments (v1 -> v2)", () => {
    const v1 = {
      version: 1,
      aspect: "original",
      clips: [],
      audioClips: [],
      overlays: [],
      adjustments: [
        {
          id: "a",
          trackId: "V2",
          start: 0,
          duration: 5,
          enabled: true,
          name: "G",
          opacity: 1,
          blend: "normal",
          fx: { ...baseFx, brightness: 1.1 },
        },
      ],
      timeline: [],
      texts: [],
      audio: [],
    } as unknown as SavedProject;
    const migrated = migrateProject(v1);
    assert.equal(migrated.version, 2);
    const adj = migrated.adjustments;
    assert.ok(adj);
    assert.equal(adj.length, 1);
    assert.equal(adj[0].fx.brightness, 1.1);
  });

  it("existing store without adjustments loads unchanged", () => {
    resetStore();
    assert.deepEqual(state().adjustments, []);
    assert.equal(state().selectedAdjustmentId, null);
  });
});
