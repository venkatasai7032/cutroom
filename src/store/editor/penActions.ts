import type { EditorState } from "./types";
import type { StateCreator } from "zustand";
import { withHistory } from "./helpers";
import { normalizePoint } from "../../lib/pen";
import { normalizeEraseKeys, type EraseKey } from "../../lib/erase";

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

    setEraseEdit: (id: string | null) => set({ eraseEditId: id }),

    // Editing the static polygon invalidates any tracked keyframes.
    addErasePoint: (id: string, point: { x: number; y: number }) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id
            ? {
                ...x,
                erase: [...(x.erase ?? []), normalizePoint(point)],
                eraseKeys: undefined,
              }
            : x
        ),
      })),

    undoErasePoint: (id: string) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id && x.erase?.length
            ? { ...x, erase: x.erase.slice(0, -1), eraseKeys: undefined }
            : x
        ),
      })),

    clearErase: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, erase: undefined, eraseKeys: undefined } : x
        ),
        eraseEditId: s.eraseEditId === id ? null : s.eraseEditId,
      })),

    setEraseKeys: (id: string, keys: EraseKey[]) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) => {
          if (x.id !== id) return x;
          const dur = Math.max(0, (x.end - x.start) / (x.speed ?? 1));
          const clean = normalizeEraseKeys(keys, dur);
          return { ...x, eraseKeys: clean.length ? clean : undefined };
        }),
      })),

    clearEraseKeys: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, eraseKeys: undefined } : x
        ),
      })),
  };
}
