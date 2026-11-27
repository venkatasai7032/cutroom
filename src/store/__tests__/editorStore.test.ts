import { beforeEach, describe, expect, it } from "vitest";
import { useEditorStore } from "../editorStore";
import { TEMPLATES } from "../../lib/templates";

const reset = () =>
  useEditorStore.setState({
    clips: [],
    timeline: [],
    texts: [],
    audioClips: [],
    audio: [],
    overlays: [],
    overlayAssets: [],
    selectedSegmentId: null,
    selectedTextId: null,
    selectedAudioId: null,
    selectedOverlayId: null,
    playhead: 0,
    isPlaying: false,
    isRecording: false,
    duck: false,
    master: 1,
    magnet: true,
    past: [],
    future: [],
  });

function importTestClip(name = "clip.mp4", duration = 5) {
  useEditorStore.getState().addClip({
    id: "clip-1",
    name,
    url: "blob:test",
    width: 1920,
    height: 1080,
    duration,
  });
}

describe("editorStore power actions", () => {
  beforeEach(reset);

  it("newProject-state guard: addClip clamps zero-duration media", () => {
    useEditorStore.getState().addClip({
      id: "bad",
      name: "bad.mp4",
      url: "blob:bad",
      width: 640,
      height: 360,
      duration: 0,
    });
    const st = useEditorStore.getState();
    expect(st.timeline[0].end).toBeGreaterThan(0);
    expect(st.clips[0].duration).toBeGreaterThan(0);
  });

  it("removeClip is undoable and restores the timeline", () => {
    importTestClip();
    expect(useEditorStore.getState().timeline).toHaveLength(1);
    useEditorStore.getState().removeClip("clip-1");
    expect(useEditorStore.getState().timeline).toHaveLength(0);
    expect(useEditorStore.getState().clips).toHaveLength(0);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().timeline).toHaveLength(1);
    expect(useEditorStore.getState().clips).toHaveLength(1);
  });

  it("duplicateSelected clones a segment right after itself", () => {
    importTestClip();
    const id = useEditorStore.getState().timeline[0].id;
    useEditorStore.getState().selectSegment(id);
    useEditorStore.getState().duplicateSelected();
    const st = useEditorStore.getState();
    expect(st.timeline).toHaveLength(2);
    expect(st.timeline[0].clipId).toBe(st.timeline[1].clipId);
    expect(st.timeline[1].id).not.toBe(id);
  });

  it("undo/redo round trips and stays capped at 50 entries", () => {
    importTestClip();
    for (let i = 0; i < 60; i++) {
      useEditorStore.getState().setVolume(useEditorStore.getState().timeline[0].id, (i % 10) / 10);
    }
    const past = useEditorStore.getState().past;
    expect(past.length).toBeLessThanOrEqual(50);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().future.length).toBeGreaterThan(0);
  });

  it("setDuck / setMaster mutate mix state", () => {
    useEditorStore.getState().setDuck(true);
    useEditorStore.getState().setMaster(0.4);
    expect(useEditorStore.getState().duck).toBe(true);
    expect(useEditorStore.getState().master).toBeCloseTo(0.4);
    useEditorStore.getState().setMaster(2);
    expect(useEditorStore.getState().master).toBe(1);
  });

  it("applyTemplate adds texts + look + transitions", () => {
    importTestClip();
    importTestClip("clip2.mp4", 4);
    // second import adds a second segment
    const reel = TEMPLATES.find((t) => t.id === "reel-hook")!;
    useEditorStore.getState().applyTemplate(reel);
    const st = useEditorStore.getState();
    expect(st.texts.length).toBeGreaterThanOrEqual(reel.texts.length);
    expect(st.timeline[0].fx?.saturation).toBeCloseTo(1.35);
    expect(st.timeline[1].transition?.type).toBe("fade");
    // Undo restores previous state in one step
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().texts).toHaveLength(0);
    expect(useEditorStore.getState().timeline[0].fx).toBeUndefined();
  });

  it("applyTemplate is a single undo step even with many changes", () => {
    importTestClip();
    const before = useEditorStore.getState().past.length;
    useEditorStore.getState().applyTemplate(TEMPLATES[0]);
    expect(useEditorStore.getState().past.length).toBe(before + 1);
  });
});
