import type { EditorState } from "./types";
import type { StateCreator } from "zustand";
import { withHistory } from "./helpers";
import {
  defaultRoto,
  normalizeStroke,
  type RotoConfig,
  type RotoStroke,
} from "../../lib/roto";

type Set = Parameters<StateCreator<EditorState>>[0];

export function rotoActions(set: Set) {
  return {
    setRotoEdit: (id: string | null) => set({ rotoEditId: id }),

    setRotoBrush: (sign: 1 | -1, size: number) =>
      set({
        rotoSign: sign < 0 ? -1 : 1,
        rotoSize: Math.min(0.5, Math.max(0.015, size)),
      }),

    setRotoView: (view: boolean) => set({ rotoView: view }),

    addRotoStroke: (id: string, stroke: RotoStroke) => {
      const clean = normalizeStroke(stroke);
      if (!clean) return;
      set((s) => ({
        timeline: s.timeline.map((x) => {
          if (x.id !== id) return x;
          const roto: RotoConfig = x.roto ?? defaultRoto();
          return {
            ...x,
            roto: { ...roto, enabled: true, strokes: [...roto.strokes, clean] },
          };
        }),
      }));
    },

    undoRotoStroke: (id: string) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id && x.roto?.strokes.length
            ? { ...x, roto: { ...x.roto, strokes: x.roto.strokes.slice(0, -1) } }
            : x
        ),
      })),

    clearRotoStrokes: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id && x.roto
            ? { ...x, roto: { ...x.roto, strokes: [] } }
            : x
        ),
        rotoEditId: s.rotoEditId === id ? null : s.rotoEditId,
      })),

    setRotoMode: (id: string, patch: Partial<RotoConfig>) =>
      set((s) => ({
        timeline: s.timeline.map((x) => {
          if (x.id !== id) return x;
          const roto: RotoConfig = x.roto ?? defaultRoto();
          return { ...x, roto: { ...roto, ...patch } };
        }),
      })),
  };
}
