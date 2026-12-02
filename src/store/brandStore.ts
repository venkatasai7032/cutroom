"use client";

import { create } from "zustand";
import type { Fx } from "./editorStore";

export type BrandKit = {
  name: string;
  logoUrl: string;
  primary: string;
  secondary: string;
  accent: string;
  headingFont: string;
  bodyFont: string;
  /** Saved house look — the grade every clip should start from. */
  look?: Partial<Fx>;
};

const KEY = "cutroom-brand-v1";

const DEFAULT_KIT: BrandKit = {
  name: "My brand",
  logoUrl: "",
  primary: "#ffffff",
  secondary: "#111111",
  accent: "#22d3ee",
  headingFont: "'Arial Black', Arial, sans-serif",
  bodyFont: "Poppins, 'Segoe UI', sans-serif",
};

function load(): BrandKit {
  if (typeof window === "undefined") return DEFAULT_KIT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_KIT;
    const parsed = JSON.parse(raw) as Partial<BrandKit>;
    return { ...DEFAULT_KIT, ...parsed };
  } catch {
    return DEFAULT_KIT;
  }
}

function save(kit: BrandKit) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(kit));
  } catch {
    // storage full or blocked
  }
}

type BrandState = {
  kit: BrandKit;
  setKit: (patch: Partial<BrandKit>) => void;
  resetKit: () => void;
};

export const useBrandStore = create<BrandState>((set) => ({
  kit: load(),
  setKit: (patch) =>
    set((s) => {
      const kit = { ...s.kit, ...patch };
      save(kit);
      return { kit };
    }),
  resetKit: () => {
    save(DEFAULT_KIT);
    set({ kit: DEFAULT_KIT });
  },
}));
