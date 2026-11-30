import { create } from "zustand";
import type { AspectId } from "../lib/aspect";

type ProjectState = {
  aspect: AspectId;
  setAspect: (a: AspectId) => void;
  /** Detected beat positions in seconds (on the timeline). */
  beats: number[];
  bpm: number;
  beatSnap: boolean;
  /** Scene markers (output seconds) from scene detection. */
  markers: number[];
  setMarkers: (markers: number[]) => void;
  clearMarkers: () => void;
  /** Lower the music automatically while the main track has speech. */
  duckMusic: boolean;
  voiceEnhance: boolean;
  /** Low-resolution preview that skips heavy effects, export stays full quality. */
  fastPreview: boolean;
  /** Extra blur applied only to the preview (0 - 3 px); export stays sharp. */
  previewSoftness: number;
  /** Bring the mix to the target loudness on export. */
  normalizeAudio: boolean;
  /** Integrated loudness target in LUFS. */
  targetLufs: number;
  /** Spectral noise reduction strength applied to clip audio on export. */
  denoise: "off" | "mild" | "strong";
  setDuckMusic: (v: boolean) => void;
  /** Broadcast-style dialogue EQ and levelling on clip and overlay audio. */
  setVoiceEnhance: (v: boolean) => void;
  setFastPreview: (v: boolean) => void;
  setPreviewSoftness: (v: number) => void;
  setNormalizeAudio: (v: boolean) => void;
  setTargetLufs: (v: number) => void;
  setDenoise: (v: "off" | "mild" | "strong") => void;
  setBeats: (beats: number[], bpm: number) => void;
  clearBeats: () => void;
  setBeatSnap: (v: boolean) => void;
};

export const useProjectStore = create<ProjectState>((set) => ({
  aspect: "original",
  setAspect: (aspect) => set({ aspect }),
  beats: [],
  bpm: 0,
  beatSnap: true,
  markers: [],
  setMarkers: (markers) => set({ markers }),
  clearMarkers: () => set({ markers: [] }),
  duckMusic: false,
  voiceEnhance: false,
  fastPreview: false,
  previewSoftness: 0,
  normalizeAudio: true,
  targetLufs: -14,
  denoise: "off",
  setDuckMusic: (duckMusic) => set({ duckMusic }),
  setVoiceEnhance: (voiceEnhance) => set({ voiceEnhance }),
  setFastPreview: (fastPreview) => set({ fastPreview }),
  setPreviewSoftness: (previewSoftness) =>
    set({ previewSoftness: Math.max(0, Math.min(3, previewSoftness)) }),
  setNormalizeAudio: (normalizeAudio) => set({ normalizeAudio }),
  setTargetLufs: (targetLufs) =>
    set({ targetLufs: Math.max(-30, Math.min(-8, targetLufs)) }),
  setDenoise: (denoise) => set({ denoise }),
  setBeats: (beats, bpm) => set({ beats, bpm }),
  clearBeats: () => set({ beats: [], bpm: 0 }),
  setBeatSnap: (beatSnap) => set({ beatSnap }),
}));
