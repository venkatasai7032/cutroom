import type { EditorState } from "./types";
import type { StateCreator } from "zustand";
import { withHistory } from "./helpers";
import { normalizePoint } from "../../lib/pen";

type Set = Parameters<StateCreator<EditorState>>[0];

export function penActions(set: Set) {
  return {
    setPenEdit: (id: string | null) => set({ penEditId: id }),

    addPenPoint: (id: string, point: { x: number; y: number }) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id
            ? { ...x, pen: [...(x.pen ?? []), normalizePoint(point)] }
            : x
        ),
      })),

    undoPenPoint: (id: string) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id && x.pen?.length
            ? { ...x, pen: x.pen.slice(0, -1) }
            : x
        ),
      })),

    clearPen: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, pen: undefined } : x
        ),
        penEditId: s.penEditId === id ? null : s.penEditId,
      })),
  };
}
