"use client";

import { create } from "zustand";

export type MulticamAngle = {
  clipId: string;
  label: string;
  /** Source time in this angle that matches the master's time 0. */
  offset: number;
  /** Audio correlation 0 - 1; 0 means it was not matched. */
  score: number;
};

type MulticamState = {
  angles: MulticamAngle[];
  active: number;
  setAngles: (angles: MulticamAngle[]) => void;
  setActive: (index: number) => void;
  clear: () => void;
};

export const useMulticamStore = create<MulticamState>((set) => ({
  angles: [],
  active: 0,
  setAngles: (angles) => set({ angles, active: 0 }),
  setActive: (active) => set({ active }),
  clear: () => set({ angles: [], active: 0 }),
}));
