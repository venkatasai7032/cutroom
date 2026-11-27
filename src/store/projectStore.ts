import { create } from "zustand";
import type { AspectId } from "../lib/aspect";

export type BgFill = "blur" | "black";

type ProjectState = {
  aspect: AspectId;
  /** Background behind letterboxed content when aspect ≠ original. */
  bgFill: BgFill;
  /** Burn 2.39:1 cinematic bars into preview + export. */
  letterbox: boolean;
  /** Burn HH:MM:SS:FF timecode into preview + export. */
  timecode: boolean;
  setAspect: (a: AspectId) => void;
  setBgFill: (b: BgFill) => void;
  setLetterbox: (on: boolean) => void;
  setTimecode: (on: boolean) => void;
};

export const useProjectStore = create<ProjectState>((set) => ({
  aspect: "original",
  bgFill: "blur",
  letterbox: false,
  timecode: false,
  setAspect: (aspect) => set({ aspect }),
  setBgFill: (bgFill) => set({ bgFill }),
  setLetterbox: (letterbox) => set({ letterbox }),
  setTimecode: (timecode) => set({ timecode }),
}));
