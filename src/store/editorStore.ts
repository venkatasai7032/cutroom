import { create } from "zustand";

export type Clip = {
  id: string;
  name: string;
  url: string;
  duration: number;
};

export type Segment = {
  id: string;
  clipId: string;
  start: number;
  end: number;
};

type EditorState = {
  clips: Clip[];
  timeline: Segment[];
  selectedSegmentId: string | null;
  playhead: number;
  isPlaying: boolean;
  addClip: (clip: Clip) => void;
  addToTimeline: (clipId: string) => void;
  removeClip: (id: string) => void;
  selectSegment: (id: string | null) => void;
  setPlayhead: (t: number) => void;
  setPlaying: (p: boolean) => void;
  togglePlay: () => void;
  splitAtPlayhead: () => void;
  deleteSelected: () => void;
};

const uid = () => crypto.randomUUID();
const total = (tl: Segment[]) => tl.reduce((a, s) => a + (s.end - s.start), 0);

export const useEditorStore = create<EditorState>((set, get) => ({
  clips: [],
  timeline: [],
  selectedSegmentId: null,
  playhead: 0,
  isPlaying: false,

  addClip: (clip) =>
    set((s) => ({
      clips: [...s.clips, clip],
      timeline: [
        ...s.timeline,
        { id: uid(), clipId: clip.id, start: 0, end: clip.duration },
      ],
    })),

  addToTimeline: (clipId) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    set((s) => ({
      timeline: [
        ...s.timeline,
        { id: uid(), clipId, start: 0, end: clip.duration },
      ],
    }));
  },

  removeClip: (id) =>
    set((s) => {
      const target = s.clips.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.url);
      const timeline = s.timeline.filter((seg) => seg.clipId !== id);
      const t = total(timeline);
      return {
        clips: s.clips.filter((c) => c.id !== id),
        timeline,
        selectedSegmentId: timeline.some((x) => x.id === s.selectedSegmentId)
          ? s.selectedSegmentId
          : null,
        playhead: Math.min(s.playhead, t),
        isPlaying: t === 0 ? false : s.isPlaying,
      };
    }),

  selectSegment: (id) => set({ selectedSegmentId: id }),
  setPlayhead: (t) => set({ playhead: t }),
  setPlaying: (p) => set({ isPlaying: p }),

  togglePlay: () =>
    set((s) => {
      const t = total(s.timeline);
      if (t === 0) return {};
      if (s.isPlaying) return { isPlaying: false };
      return {
        isPlaying: true,
        playhead: s.playhead >= t - 0.05 ? 0 : s.playhead,
      };
    }),

  splitAtPlayhead: () =>
    set((s) => {
      let acc = 0;
      for (let i = 0; i < s.timeline.length; i++) {
        const seg = s.timeline[i];
        const dur = seg.end - seg.start;
        if (s.playhead > acc + 0.05 && s.playhead < acc + dur - 0.05) {
          const cut = seg.start + (s.playhead - acc);
          const left = { ...seg, id: uid(), end: cut };
          const right = { ...seg, id: uid(), start: cut };
          return {
            timeline: [
              ...s.timeline.slice(0, i),
              left,
              right,
              ...s.timeline.slice(i + 1),
            ],
            selectedSegmentId: right.id,
          };
        }
        acc += dur;
      }
      return {};
    }),

  deleteSelected: () =>
    set((s) => {
      if (!s.selectedSegmentId) return {};
      const timeline = s.timeline.filter((x) => x.id !== s.selectedSegmentId);
      return {
        timeline,
        selectedSegmentId: null,
        playhead: Math.min(s.playhead, total(timeline)),
      };
    }),
}));