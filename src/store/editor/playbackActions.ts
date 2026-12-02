import type { EditorState } from "./types";
import type { StateCreator } from "zustand";
import { total } from "./helpers";

type Set = Parameters<StateCreator<EditorState>>[0];

export function playbackActions(set: Set) {
  return {
    setPlayhead: (t: number) => set({ playhead: t }),
    setPlaying: (p: boolean) => set({ isPlaying: p }),
    setRecording: (r: boolean) => set({ isRecording: r }),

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
  };
}
