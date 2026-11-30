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
  setDuckMusic: (v: boolean) => void;
  /** Broadcast-style dialogue EQ and levelling on clip and overlay audio. */
  setVoiceEnhance: (v: boolean) => void;
  setFastPreview: (v: boolean) => void;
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
  setDuckMusic: (duckMusic) => set({ duckMusic }),
  setVoiceEnhance: (voiceEnhance) => set({ voiceEnhance }),
  setFastPreview: (fastPreview) => set({ fastPreview }),
  setBeats: (beats, bpm) => set({ beats, bpm }),
  clearBeats: () => set({ beats: [], bpm: 0 }),
  setBeatSnap: (beatSnap) => set({ beatSnap }),
}));
