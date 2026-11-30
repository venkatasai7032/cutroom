"use client";

import { create } from "zustand";

const KEY = "cutroom-onboarding";

type OnboardingState = {
  /** True when the user closed the checklist (or finished it). */
  dismissed: boolean;
  hydrate: () => void;
  dismiss: () => void;
  reset: () => void;
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  dismissed: false,
  hydrate: () => {
    try {
      set({ dismissed: localStorage.getItem(KEY) === "done" });
    } catch {
      // storage is optional
    }
  },
  dismiss: () => {
    try {
      localStorage.setItem(KEY, "done");
    } catch {
      // storage is optional
    }
    set({ dismissed: true });
  },
  reset: () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // storage is optional
    }
    set({ dismissed: false });
  },
}));
