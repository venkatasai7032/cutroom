import type { EditorState } from "./types";
import type { StateCreator } from "zustand";
import { snap, restore } from "./helpers";

type Set = Parameters<StateCreator<EditorState>>[0];
type Get = Parameters<StateCreator<EditorState>>[1];

export function undoActions(set: Set, get: Get) {
  return {
    travelTo: (index: number) => {
      const target = Math.max(0, Math.min(index, get().past.length));
      let diff = get().past.length - target;
      while (diff > 0) {
        get().undo();
        diff--;
      }
      while (diff < 0) {
        get().redo();
        diff++;
      }
    },

    undo: () =>
      set((s) => {
        if (s.past.length === 0) return {};
        const prev = s.past[s.past.length - 1];
        return {
          past: s.past.slice(0, -1),
          future: [snap(s), ...s.future],
          ...restore(s, prev),
        };
      }),

    redo: () =>
      set((s) => {
        if (s.future.length === 0) return {};
        const next = s.future[0];
        return {
          past: [...s.past, snap(s)],
          future: s.future.slice(1),
          ...restore(s, next),
        };
      }),
  };
}
