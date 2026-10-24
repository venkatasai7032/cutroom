import { create } from "zustand";

export type Clip = {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  duration: number;
};

export type Fx = {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
};

export const DEFAULT_FX: Fx = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  blur: 0,
};

export type Segment = {
  id: string;
  clipId: string;
  start: number;
  end: number;
  volume: number;
  fx?: Fx;
  speed?: number;
};

export type TextOverlay = {
  id: string;
  text: string;
  start: number;
  duration: number;
  x: number;
  y: number;
  size: number;
  color: string;
  bold: boolean;
  font: string;
};

export type AudioClip = {
  id: string;
  name: string;
  url: string;
  duration: number;
};

export type AudioItem = {
  id: string;
  audioId: string;
  start: number;
  offset: number;
  duration: number;
  volume: number;
};

type Snapshot = {
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
};

const MIN_SEG = 0.2;
const uid = () => crypto.randomUUID();
const total = (tl: Segment[]) =>
  tl.reduce((a, s) => a + (s.end - s.start) / (s.speed ?? 1), 0);

type EditorState = {
  clips: Clip[];
  timeline: Segment[];
  texts: TextOverlay[];
  audioClips: AudioClip[];
  audio: AudioItem[];
  selectedSegmentId: string | null;
  selectedTextId: string | null;
  selectedAudioId: string | null;
  playhead: number;
  isPlaying: boolean;
  isRecording: boolean;
  past: Snapshot[];
  future: Snapshot[];
  addClip: (clip: Clip) => void;
  addToTimeline: (clipId: string) => void;
  removeClip: (id: string) => void;
  selectSegment: (id: string | null) => void;
  selectText: (id: string | null) => void;
  selectAudio: (id: string | null) => void;
  setPlayhead: (t: number) => void;
  setPlaying: (p: boolean) => void;
  setRecording: (r: boolean) => void;
  togglePlay: () => void;
  splitAtPlayhead: () => void;
  deleteSelected: () => void;
  beginEdit: () => void;
  trimSegment: (id: string, edge: "start" | "end", value: number) => void;
  setVolume: (id: string, volume: number) => void;
  setFx: (id: string, patch: Partial<Fx>) => void;
  setSpeed: (id: string, speed: number) => void;
  addText: () => void;
  addCaptions: (items: Omit<TextOverlay, "id">[]) => void;
  updateText: (id: string, patch: Partial<Omit<TextOverlay, "id">>) => void;
  addAudio: (clip: AudioClip, opts?: { start?: number; fit?: boolean }) => void;
  updateAudio: (id: string, patch: Partial<Omit<AudioItem, "id">>) => void;
  undo: () => void;
  redo: () => void;
};

const snap = (s: EditorState): Snapshot => ({
  timeline: s.timeline,
  texts: s.texts,
  audio: s.audio,
});

const withHistory = (s: EditorState) => ({
  past: [...s.past.slice(-49), snap(s)],
  future: [] as Snapshot[],
});

const restore = (s: EditorState, p: Snapshot) => ({
  timeline: p.timeline,
  texts: p.texts,
  audio: p.audio,
  selectedSegmentId: p.timeline.some((x) => x.id === s.selectedSegmentId)
    ? s.selectedSegmentId
    : null,
  selectedTextId: p.texts.some((x) => x.id === s.selectedTextId)
    ? s.selectedTextId
    : null,
  selectedAudioId: p.audio.some((x) => x.id === s.selectedAudioId)
    ? s.selectedAudioId
    : null,
  playhead: Math.min(s.playhead, total(p.timeline)),
  isPlaying: false,
});

export const useEditorStore = create<EditorState>((set) => ({
  clips: [],
  timeline: [],
  texts: [],
  audioClips: [],
  audio: [],
  selectedSegmentId: null,
  selectedTextId: null,
  selectedAudioId: null,
  playhead: 0,
  isPlaying: false,
  isRecording: false,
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

  selectSegment: (id) =>
    set({ selectedSegmentId: id, selectedTextId: null, selectedAudioId: null }),
  selectText: (id) =>
    set({ selectedTextId: id, selectedSegmentId: null, selectedAudioId: null }),
  selectAudio: (id) =>
    set({ selectedAudioId: id, selectedSegmentId: null, selectedTextId: null }),
  setPlayhead: (t) => set({ playhead: t }),
  setPlaying: (p) => set({ isPlaying: p }),
  setRecording: (r) => set({ isRecording: r }),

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
        const dur = (seg.end - seg.start) / (seg.speed ?? 1);
        if (s.playhead > acc + 0.05 && s.playhead < acc + dur - 0.05) {
          const cut = seg.start + (s.playhead - acc) * (seg.speed ?? 1);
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
            selectedTextId: null,
            selectedAudioId: null,
          };
        }
        acc += dur;
      }
      return {};
    }),

  deleteSelected: () =>
    set((s) => {
      if (s.selectedTextId) {
        return {
          ...withHistory(s),
          texts: s.texts.filter((x) => x.id !== s.selectedTextId),
          selectedTextId: null,
        };
      }
      if (s.selectedAudioId) {
        return {
          ...withHistory(s),
          audio: s.audio.filter((x) => x.id !== s.selectedAudioId),
          selectedAudioId: null,
        };
      }
      if (!s.selectedSegmentId) return {};
      const timeline = s.timeline.filter((x) => x.id !== s.selectedSegmentId);
      return {
        ...withHistory(s),
        timeline,
        selectedSegmentId: null,
        playhead: Math.min(s.playhead, total(timeline)),
      };
    }),

  beginEdit: () => set((s) => withHistory(s)),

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

  setSpeed: (id, speed) =>
    set((s) => {
      const timeline = s.timeline.map((x) =>
        x.id === id ? { ...x, speed } : x
      );
      return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
    }),

  setFx: (id, patch) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, fx: { ...DEFAULT_FX, ...x.fx, ...patch } } : x
      ),
    })),

  addText: () =>
    set((s) => {
      const t = total(s.timeline);
      if (t === 0) return {};
      const start = Math.min(s.playhead, Math.max(0, t - 0.5));
      const duration = Math.max(0.5, Math.min(3, t - start));
      const item: TextOverlay = {
        id: uid(),
        text: "Your text",
        start,
        duration,
        x: 50,
        y: 80,
        size: 7,
        color: "#ffffff",
        bold: true,
        font: "Arial, sans-serif",
      };
      return {
        ...withHistory(s),
        texts: [...s.texts, item],
        selectedTextId: item.id,
        selectedSegmentId: null,
        selectedAudioId: null,
      };
    }),

  addCaptions: (items) =>
    set((s) => ({
      ...withHistory(s),
      texts: [...s.texts, ...items.map((it) => ({ ...it, id: uid() }))],
    })),

  updateText: (id, patch) =>
    set((s) => ({
      texts: s.texts.map((x) => {
        if (x.id !== id) return x;
        const next = { ...x, ...patch };
        next.start = Math.max(0, next.start);
        next.duration = Math.max(MIN_SEG, next.duration);
        return next;
      }),
    })),

  addAudio: (clip, opts) =>
    set((s) => {
      const t = total(s.timeline);
      const start = Math.max(0, opts?.start ?? s.playhead);
      const room = t - start;
      const fit = opts?.fit ?? true;
      const duration =
        fit && room > 0.5 ? Math.min(clip.duration, room) : clip.duration;
      const item: AudioItem = {
        id: uid(),
        audioId: clip.id,
        start,
        offset: 0,
        duration,
        volume: 1,
      };
      return {
        ...withHistory(s),
        audioClips: [...s.audioClips, clip],
        audio: [...s.audio, item],
        selectedAudioId: item.id,
        selectedSegmentId: null,
        selectedTextId: null,
      };
    }),

  updateAudio: (id, patch) =>
    set((s) => ({
      audio: s.audio.map((x) => {
        if (x.id !== id) return x;
        const clip = s.audioClips.find((c) => c.id === x.audioId);
        const next = { ...x, ...patch };
        next.start = Math.max(0, next.start);
        const maxDur = clip
          ? Math.max(MIN_SEG, clip.duration - next.offset)
          : next.duration;
        next.duration = Math.min(Math.max(MIN_SEG, next.duration), maxDur);
        return next;
      }),
    })),

  undo: () =>
    set((s) => {
      if (s.past.length === 0) return {};
      const prev = s.past[s.past.length - 1];
      return {
        past: s.past.slice(0, -1),
        future: [snap(s), ...s.future],
        ...restore(s, prev),
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return {};
      const next = s.future[0];
      return {
        past: [...s.past, snap(s)],
        future: s.future.slice(1),
        ...restore(s, next),
      };
    }),
}));