import { create } from "zustand";
import type { AspectId } from "../lib/aspect";

type ProjectState = {
  aspect: AspectId;
  setAspect: (a: AspectId) => void;
  /** Detected beat positions in seconds (on the timeline). */
  beats: number[];
  bpm: number;
  beatSnap: boolean;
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
  setBeats: (beats, bpm) => set({ beats, bpm }),
  clearBeats: () => set({ beats: [], bpm: 0 }),
  setBeatSnap: (beatSnap) => set({ beatSnap }),
}));
