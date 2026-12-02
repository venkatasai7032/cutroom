"use client";

import { create } from "zustand";
import type { Lang } from "../lib/i18n";
import { DEFAULT_BINDINGS, type ActionId, type Bindings } from "../lib/shortcuts";

const KEY = "cutroom-lang";
const KEYS = "cutroom-keys";

function readBindings(): Bindings {
  try {
    const raw = localStorage.getItem(KEYS);
    if (!raw) return DEFAULT_BINDINGS;
    const parsed = JSON.parse(raw) as Partial<Bindings>;
    return { ...DEFAULT_BINDINGS, ...parsed };
  } catch {
    return DEFAULT_BINDINGS;
  }
}

function writeBindings(bindings: Bindings) {
  try {
    localStorage.setItem(KEYS, JSON.stringify(bindings));
  } catch {
    // storage is optional
  }
}

type UiState = {
  lang: Lang;
  /** True once the stored language has been read on the client. */
  ready: boolean;
  setLang: (lang: Lang) => void;
  /** Composition guides drawn over the preview. */
  guides: "none" | "thirds" | "safe" | "both";
  setGuides: (g: "none" | "thirds" | "safe" | "both") => void;
  /** Name of the project that is open in the editor. */
  projectName: string;
  setProjectName: (name: string) => void;
  /** Short-lived message shown bottom-centre (lock refusals, hints). */
  notice: string;
  notify: (message: string) => void;
  clearNotice: () => void;
  bindings: Bindings;
  setBinding: (action: ActionId, combo: string) => void;
  resetBindings: () => void;
  hydrate: () => void;
};

let noticeTimer: ReturnType<typeof setTimeout> | null = null;

export const useUiStore = create<UiState>((set) => ({
  lang: "en",
  ready: false,
  setLang: (lang) => {
    set({ lang });
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // storage is optional
    }
  },
  guides: "none",
  setGuides: (guides) => {
    set({ guides });
    try {
      localStorage.setItem("cutroom-guides", guides);
    } catch {
      // storage is optional
    }
  },
  projectName: "",
  setProjectName: (projectName) => set({ projectName }),
  notice: "",
  notify: (message) => {
    set({ notice: message });
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => set({ notice: "" }), 3200);
  },
  clearNotice: () => {
    if (noticeTimer) clearTimeout(noticeTimer);
    set({ notice: "" });
  },
  bindings: DEFAULT_BINDINGS,
  setBinding: (action, combo) =>
    set((s) => {
      const bindings = { ...s.bindings, [action]: combo };
      writeBindings(bindings);
      return { bindings };
    }),
  resetBindings: () => {
    writeBindings(DEFAULT_BINDINGS);
    set({ bindings: DEFAULT_BINDINGS });
  },
  hydrate: () => {
    try {
      const stored = localStorage.getItem(KEY);
      const bindings = readBindings();
      const g = localStorage.getItem("cutroom-guides");
      const guides =
        g === "thirds" || g === "safe" || g === "both" ? g : "none";
      if (stored === "te" || stored === "en") set({ lang: stored, ready: true, bindings, guides });
      else set({ ready: true, bindings, guides });
    } catch {
      set({ ready: true });
    }
  },
}));
