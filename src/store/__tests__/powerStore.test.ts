import { beforeEach, describe, expect, it } from "vitest";
import { useEditorStore } from "../editorStore";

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
    past: [],
    future: [],
  });

describe("removeSilences (AI silence removal)", () => {
  beforeEach(reset);

  function setup() {
    const st = useEditorStore.getState();
    st.addClip({
      id: "vid-1",
      name: "vid.mp4",
      url: "blob:vid",
      width: 1920,
      height: 1080,
      duration: 30,
    });
    st.addAudio(
      { id: "vox-1", name: "Voiceover take 1.wav", url: "blob:vox", duration: 10 },
      { start: 5, fit: false }
    );
    // Music after the voiceover — must ripple left when silence is cut.
    st.addAudio(
      { id: "mus-1", name: "music.mp3", url: "blob:mus", duration: 20 },
      { start: 20, fit: false }
    );
  }

  it("rebuilds the item over speech regions and ripples later audio left", () => {
    setup();
    const before = useEditorStore.getState();
    const vox = before.audio.find((a) => a.audioId === "vox-1")!;
    expect(vox.start).toBe(5);
    expect(vox.duration).toBe(10);

    // Silent ranges in clip-source seconds: [2,3) and [6,7.5) → 2.5s removed.
    useEditorStore.getState().removeSilences(vox.id, [
      { start: 2, end: 3 },
      { start: 6, end: 7.5 },
    ]);

    const after = useEditorStore.getState();
    const pieces = after.audio
      .filter((a) => a.audioId === "vox-1")
      .sort((a, b) => a.start - b.start);
    expect(pieces).toHaveLength(3);
    expect(pieces.map((p) => p.offset)).toEqual([0, 3, 7.5]);
    expect(pieces.map((p) => Math.round(p.duration * 100) / 100)).toEqual([
      2, 3, 2.5,
    ]);
    expect(pieces[0].start).toBe(5);
    expect(pieces[1].start).toBe(7);
    expect(pieces[2].start).toBe(10);

    // Music item ripples left by the removed 2.5s.
    const music = after.audio.find((a) => a.audioId === "mus-1")!;
    expect(music.start).toBeCloseTo(17.5, 5);
  });

  it("is a single undo step", () => {
    setup();
    const vox = useEditorStore.getState().audio.find((a) => a.audioId === "vox-1")!;
    const pastBefore = useEditorStore.getState().past.length;
    useEditorStore.getState().removeSilences(vox.id, [{ start: 2, end: 3 }]);
    expect(useEditorStore.getState().past.length).toBe(pastBefore + 1);
    useEditorStore.getState().undo();
    const restored = useEditorStore.getState();
    const item = restored.audio.find((a) => a.audioId === "vox-1")!;
    expect(item.duration).toBe(10);
    expect(restored.audio.find((a) => a.audioId === "mus-1")!.start).toBe(20);
  });

  it("confines cuts to the item window and ignores no-ops", () => {
    setup();
    const vox = useEditorStore.getState().audio.find((a) => a.audioId === "vox-1")!;
    const before = useEditorStore.getState().audio.length;
    // Cut entirely before the item window → no change.
    useEditorStore.getState().removeSilences(vox.id, [{ start: -5, end: -1 }]);
    expect(useEditorStore.getState().audio.length).toBe(before);
  });
});

describe("splitAtTimes (Cut on beat)", () => {
  beforeEach(reset);

  it("splits segments at beat times in one undoable step", () => {
    const st = useEditorStore.getState();
    st.addClip({
      id: "vid-1",
      name: "vid.mp4",
      url: "blob:vid",
      width: 1920,
      height: 1080,
      duration: 12,
    });
    const before = useEditorStore.getState().past.length;
    useEditorStore.getState().splitAtTimes([2, 4, 6, 999]);
    const after = useEditorStore.getState();
    expect(after.timeline.length).toBe(4);
    expect(after.past.length).toBe(before + 1);
    expect(after.timeline[0].end).toBeCloseTo(2);
    expect(after.timeline[1].end).toBeCloseTo(4);
    expect(after.timeline[2].end).toBeCloseTo(6);
    expect(after.timeline[3].end).toBeCloseTo(12);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().timeline.length).toBe(1);
  });
});
