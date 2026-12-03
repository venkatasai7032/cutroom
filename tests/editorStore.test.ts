import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { useEditorStore } from "../src/store/editorStore";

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

function addClipToStore(id: string, duration = 10) {
  state().addClip({
    id,
    name: `Clip ${id}`,
    url: `blob:${id}`,
    width: 1920,
    height: 1080,
    duration,
  });
}

function setTimeline(segments: any[]) {
  useEditorStore.setState({ timeline: segments, past: [], future: [] });
}

describe("editorStore characterization", () => {
  describe("addClip", () => {
    it("adds a clip and creates a timeline segment", () => {
      resetStore();
      addClipToStore("c1", 10);
      const after = state();
      assert.equal(after.clips.length, 1);
      assert.equal(after.clips[0].id, "c1");
      assert.equal(after.timeline.length, 1);
      assert.equal(after.timeline[0].clipId, "c1");
      assert.equal(after.timeline[0].start, 0);
      assert.equal(after.timeline[0].end, 10);
      assert.equal(after.timeline[0].volume, 1);
    });
  });

  describe("addToTimeline", () => {
    it("adds a segment for an existing clip", () => {
      resetStore();
      addClipToStore("c2", 5); // already adds 1 segment
      state().addToTimeline("c2"); // adds another segment
      const after = state();
      assert.equal(after.timeline.length, 2);
      assert.equal(after.timeline[1].clipId, "c2");
      assert.equal(after.timeline[1].end, 5);
    });

    it("does nothing for unknown clip id", () => {
      resetStore();
      state().addToTimeline("nonexistent");
      const after = state();
      assert.equal(after.timeline.length, 0);
    });
  });

  describe("splitAtPlayhead", () => {
    it("splits a segment at the playhead", () => {
      resetStore();
      addClipToStore("c3", 10); // adds segment [0, 10]
      state().setPlayhead(5);
      state().splitAtPlayhead();
      const after = state();
      assert.equal(after.timeline.length, 2);
      assert.equal(after.timeline[0].end, 5);
      assert.equal(after.timeline[1].start, 5);
      assert.equal(after.timeline[1].end, 10);
    });

    it("does nothing when playhead is not on a segment", () => {
      resetStore();
      addClipToStore("c4", 5);
      state().setPlayhead(50);
      state().splitAtPlayhead();
      const after = state();
      assert.equal(after.timeline.length, 1);
    });
  });

  describe("trimSegment", () => {
    it("trims the start edge of a segment", () => {
      resetStore();
      addClipToStore("c5", 10);
      const segId = state().timeline[0].id;
      state().trimSegment(segId, "start", 3);
      const after = state();
      assert.equal(after.timeline[0].start, 3);
      assert.equal(after.timeline[0].end, 10);
    });

    it("trims the end edge of a segment", () => {
      resetStore();
      addClipToStore("c6", 10);
      const segId = state().timeline[0].id;
      state().trimSegment(segId, "end", 7);
      const after = state();
      assert.equal(after.timeline[0].start, 0);
      assert.equal(after.timeline[0].end, 7);
    });
  });

  describe("deleteSelected", () => {
    it("deletes the selected segment", () => {
      resetStore();
      addClipToStore("c7", 10);
      state().selectSegment(state().timeline[0].id);
      state().deleteSelected();
      const after = state();
      assert.equal(after.timeline.length, 0);
      assert.equal(after.selectedSegmentId, null);
    });

    it("deletes the selected text overlay", () => {
      resetStore();
      addClipToStore("c8", 10);
      state().addText();
      const textId = state().texts[0].id;
      state().selectText(textId);
      state().deleteSelected();
      const after = state();
      assert.equal(after.texts.length, 0);
      assert.equal(after.selectedTextId, null);
    });

    it("selection is cleared after deleting all segments", () => {
      resetStore();
      addClipToStore("c9", 10);
      state().selectSegment(state().timeline[0].id);
      state().deleteSelected();
      const after = state();
      assert.equal(after.selectedSegmentId, null);
      assert.equal(after.selectedSegmentIds.length, 0);
    });
  });

  describe("undo/redo history snapshots", () => {
    it("undo reverts the last change", () => {
      resetStore();
      addClipToStore("c10", 10);
      assert.equal(state().timeline.length, 1);
      state().undo();
      assert.equal(state().timeline.length, 0);
    });

    it("redo reapplies the undone change", () => {
      resetStore();
      addClipToStore("c11", 10);
      state().undo();
      assert.equal(state().timeline.length, 0);
      state().redo();
      assert.equal(state().timeline.length, 1);
    });

    it("undo does nothing when history is empty", () => {
      resetStore();
      state().undo();
      const after = state();
      assert.equal(after.timeline.length, 0);
      assert.equal(after.past.length, 0);
    });
  });

  describe("overlay add/update", () => {
    it("adds an overlay", () => {
      resetStore();
      state().addOverlay({
        id: "a1",
        name: "Overlay 1",
        url: "blob:overlay",
        kind: "image",
        width: 100,
        height: 100,
        duration: 5,
      });
      const after = state();
      assert.equal(after.overlays.length, 1);
      assert.equal(after.overlays[0].assetId, "a1");
      assert.equal(after.overlayAssets.length, 1);
      assert.ok(after.selectedOverlayId);
    });

    it("updates an overlay position", () => {
      resetStore();
      state().addOverlay({
        id: "a2",
        name: "Overlay 2",
        url: "blob:overlay2",
        kind: "image",
        width: 100,
        height: 100,
        duration: 5,
      });
      const overlayId = state().overlays[0].id;
      state().updateOverlay(overlayId, { x: 75, y: 25 });
      const after = state();
      assert.equal(after.overlays[0].x, 75);
      assert.equal(after.overlays[0].y, 25);
    });
  });

  describe("audio add/update", () => {
    it("adds an audio item", () => {
      resetStore();
      state().addClip({
        id: "c12",
        name: "Audio Clip",
        url: "blob:audio",
        width: 0,
        height: 0,
        duration: 30,
      });
      state().addAudio(state().clips[0]);
      const after = state();
      assert.equal(after.audio.length, 1);
      assert.equal(after.audio[0].audioId, "c12");
      assert.equal(after.audio[0].volume, 1);
      assert.equal(after.selectedAudioId, after.audio[0].id);
    });

    it("updates an audio item duration", () => {
      resetStore();
      state().addClip({
        id: "c13",
        name: "Audio Clip 2",
        url: "blob:audio2",
        width: 0,
        height: 0,
        duration: 30,
      });
      state().addAudio(state().clips[0]);
      state().updateAudio(state().audio[0].id, { duration: 10 });
      const after = state();
      assert.equal(after.audio[0].duration, 10);
    });
  });

  describe("text add/update", () => {
    it("adds a text overlay", () => {
      resetStore();
      addClipToStore("c14", 10);
      state().addToTimeline("c14");
      state().addText();
      const after = state();
      assert.equal(after.texts.length, 1);
      assert.equal(after.texts[0].text, "Your text");
      assert.equal(after.selectedTextId, after.texts[0].id);
    });

    it("updates a text overlay", () => {
      resetStore();
      addClipToStore("c15", 10);
      state().addToTimeline("c15");
      state().addText();
      const textId = state().texts[0].id;
      state().updateText(textId, { text: "Hello world", size: 10 });
      const after = state();
      assert.equal(after.texts[0].text, "Hello world");
      assert.equal(after.texts[0].size, 10);
    });
  });
});
