import { create } from "zustand";
import type { AspectId } from "../lib/aspect";

type ProjectState = {
  aspect: AspectId;
  setAspect: (a: AspectId) => void;
};

export const useProjectStore = create<ProjectState>((set) => ({
  aspect: "original",
  setAspect: (aspect) => set({ aspect }),
}));