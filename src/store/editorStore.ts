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
  volume: number;
};

const MIN_SEG = 0.2;
const uid = () => crypto.randomUUID();
const total = (tl: Segment[]) => tl.reduce((a, s) => a + (s.end - s.start), 0);

type EditorState = {
  clips: Clip[];
  timeline: Segment[];
  selectedSegmentId: string | null;
  playhead: number;
  isPlaying: boolean;
  past: Segment[][];
  future: Segment[][];
  addClip: (clip: Clip) => void;
  addToTimeline: (clipId: string) => void;
  removeClip: (id: string) => void;
  selectSegment: (id: string | null) => void;
  setPlayhead: (t: number) => void;
  setPlaying: (p: boolean) => void;
  togglePlay: () => void;
  splitAtPlayhead: () => void;
  deleteSelected: () => void;
  beginTrim: () => void;
  trimSegment: (id: string, edge: "start" | "end", value: number) => void;
  setVolume: (id: string, volume: number) => void;
  undo: () => void;
  redo: () => void;
};

const withHistory = (s: EditorState) => ({
  past: [...s.past.slice(-49), s.timeline],
  future: [] as Segment[][],
});

export const useEditorStore = create<EditorState>((set) => ({
  clips: [],
  timeline: [],
  selectedSegmentId: null,
  playhead: 0,
  isPlaying: false,
  past: [],
  future: [],

  addClip: (clip) =>
    set((s) => ({
      ...withHistory(s),
      clips: [...s.clips, clip],
      timeline: [
        ...s.timeline,
        { id: uid(), clipId: clip.id, start: 0, end: clip.duration, volume: 1 },
      ],
    })),

  addToTimeline: (clipId) =>
    set((s) => {
      const clip = s.clips.find((c) => c.id === clipId);
      if (!clip) return {};
      return {
        ...withHistory(s),
        timeline: [
          ...s.timeline,
          { id: uid(), clipId, start: 0, end: clip.duration, volume: 1 },
        ],
      };
    }),

  removeClip: (id) =>
    set((s) => {
      const target = s.clips.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.url);
      const timeline = s.timeline.filter((seg) => seg.clipId !== id);
      const t = total(timeline);
      return {
        clips: s.clips.filter((c) => c.id !== id),
        timeline,
        past: [],
        future: [],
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
            ...withHistory(s),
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
        ...withHistory(s),
        timeline,
        selectedSegmentId: null,
        playhead: Math.min(s.playhead, total(timeline)),
      };
    }),

  beginTrim: () => set((s) => withHistory(s)),

  trimSegment: (id, edge, value) =>
    set((s) => {
      const seg = s.timeline.find((x) => x.id === id);
      if (!seg) return {};
      const clip = s.clips.find((c) => c.id === seg.clipId);
      if (!clip) return {};
      let start = seg.start;
      let end = seg.end;
      if (edge === "start") {
        start = Math.max(0, Math.min(value, seg.end - MIN_SEG));
      } else {
        end = Math.min(clip.duration, Math.max(value, seg.start + MIN_SEG));
      }
      const timeline = s.timeline.map((x) =>
        x.id === id ? { ...x, start, end } : x
      );
      return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
    }),

  setVolume: (id, volume) =>
    set((s) => ({
      timeline: s.timeline.map((x) => (x.id === id ? { ...x, volume } : x)),
    })),

  undo: () =>
    set((s) => {
      if (s.past.length === 0) return {};
      const prev = s.past[s.past.length - 1];
      return {
        past: s.past.slice(0, -1),
        future: [s.timeline, ...s.future],
        timeline: prev,
        selectedSegmentId: prev.some((x) => x.id === s.selectedSegmentId)
          ? s.selectedSegmentId
          : null,
        playhead: Math.min(s.playhead, total(prev)),
        isPlaying: false,
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return {};
      const next = s.future[0];
      return {
        past: [...s.past, s.timeline],
        future: s.future.slice(1),
        timeline: next,
        selectedSegmentId: next.some((x) => x.id === s.selectedSegmentId)
          ? s.selectedSegmentId
          : null,
        playhead: Math.min(s.playhead, total(next)),
        isPlaying: false,
      };
    }),
}));