"use client";

import { create } from "zustand";

export type AiStatus = "idle" | "loading" | "ready" | "error";

type AiState = {
  status: AiStatus;
  progress: number;
  device: string;
  error: string;
  set: (patch: Partial<Omit<AiState, "set">>) => void;
};

/** Shared state for the on-device AI models (currently background removal). */
export const useAiStore = create<AiState>((set) => ({
  status: "idle",
  progress: 0,
  device: "",
  error: "",
  set: (patch) => set(patch),
}));
