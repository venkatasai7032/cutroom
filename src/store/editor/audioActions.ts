import type { EditorState, AudioClip } from "./types";
import type { StateCreator } from "zustand";
import { uid, withHistory, noSel, total, MIN_SEG, clampNum } from "./helpers";

type Set = Parameters<StateCreator<EditorState>>[0];

export function audioActions(set: Set) {
  return {
    selectAudio: (id: string | null) =>
      set({ ...noSel, selectedAudioId: id }),

    addAudio: (clip: AudioClip, opts?: { start?: number; fit?: boolean }) =>
      set((s) => {
        const t = total(s.timeline);
        const start = Math.max(0, opts?.start ?? s.playhead);
        const room = t - start;
        const fit = opts?.fit ?? true;
        const duration =
          fit && room > 0.5 ? Math.min(clip.duration, room) : clip.duration;
        const item = {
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
          ...noSel,
          selectedAudioId: item.id,
        };
      }),

    updateAudio: (id: string, patch: Partial<Omit<EditorState["audio"][number], "id">>) =>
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
          const half = Math.max(0, next.duration / 2);
          next.fadeIn = clampNum(next.fadeIn ?? 0, 0, half);
          next.fadeOut = clampNum(next.fadeOut ?? 0, 0, half);
          return next;
        }),
      })),
  };
}
