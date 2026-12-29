import type { EditorState, TextOverlay } from "./types";
import type { StateCreator } from "zustand";
import { uid, withHistory, noSel, total, MIN_SEG, refuseLocked } from "./helpers";
import { useProjectStore } from "../projectStore";
import { splitTextOverlay } from "../../lib/splitItems";

type Set = Parameters<StateCreator<EditorState>>[0];

export function textActions(set: Set) {
  return {
    selectText: (id: string | null) =>
      set({ ...noSel, selectedTextId: id }),

    /** Split the selected (or playhead) text into two overlays. */
    splitTextAtPlayhead: () =>
      set((s) => {
        if (useProjectStore.getState().locks.text) return refuseLocked("text");
        const at = s.playhead;
        const inRange = (t: TextOverlay) =>
          at > t.start + 0.05 && at < t.start + t.duration - 0.05;
        const target =
          (s.selectedTextId
            ? s.texts.find((x) => x.id === s.selectedTextId && inRange(x))
            : undefined) ?? s.texts.find(inRange);
        if (!target) return {};
        const pair = splitTextOverlay(target, at, uid(), uid());
        if (!pair) return {};
        const texts = s.texts.flatMap((x) =>
          x.id === target.id ? [pair[0], pair[1]] : [x],
        );
        return {
          ...withHistory(s),
          texts,
          ...noSel,
          selectedTextId: pair[1].id,
        };
      }),

    addText: () =>
      set((s) => {
        const t = total(s.timeline);
        if (t === 0) return {};
        const start = Math.min(s.playhead, Math.max(0, t - 0.5));
        const duration = Math.max(0.5, Math.min(3, t - start));
        const item = {
          id: uid(),
          text: "Your text",
          start,
          duration,
          x: 50,
          y: 80,
          size: 7,
          color: "#ffffff",
          bold: true,
          font: "Arial, sans-serif",
        };
        return {
          ...withHistory(s),
          texts: [...s.texts, item],
          ...noSel,
          selectedTextId: item.id,
        };
      }),

    addCaptions: (items: Omit<TextOverlay, "id">[]) =>
      set((s) => ({
        ...withHistory(s),
        texts: [...s.texts, ...items.map((it) => ({ ...it, id: uid() }))],
      })),

    translateOverlayTexts: (lines: string[]) =>
      set((s) => ({
        ...withHistory(s),
        texts: s.texts.map((t, i) =>
          typeof lines[i] === "string" && lines[i].trim()
            ? { ...t, text: lines[i] }
            : t
        ),
      })),

    updateText: (id: string, patch: Partial<Omit<EditorState["texts"][number], "id">>) =>
      set((s) => ({
        texts: s.texts.map((x) => {
          if (x.id !== id) return x;
          const next = { ...x, ...patch };
          next.start = Math.max(0, next.start);
          next.duration = Math.max(MIN_SEG, next.duration);
          next.size = Math.max(1, Math.min(40, next.size));
          next.x = Math.max(0, Math.min(100, next.x));
          next.y = Math.max(0, Math.min(100, next.y));
          if (next.strokeWidth !== undefined) {
            next.strokeWidth = Math.max(0, Math.min(20, next.strokeWidth));
          }
          if (next.bgOpacity !== undefined) {
            next.bgOpacity = Math.max(0, Math.min(100, next.bgOpacity));
          }
          if (next.lineHeight !== undefined) {
            next.lineHeight = Math.max(0.8, Math.min(2, next.lineHeight));
          }
          if (next.letterSpacing !== undefined) {
            next.letterSpacing = Math.max(0, Math.min(30, next.letterSpacing));
          }
          if (next.shadow !== undefined) {
            next.shadow = Math.max(0, Math.min(100, next.shadow));
          }
          return next;
        }),
      })),

    setAllTextAnim: (patch: Partial<Pick<EditorState["texts"][number], "animIn" | "animOut" | "animDur">>) =>
      set((s) => ({
        ...withHistory(s),
        texts: s.texts.map((t) => ({ ...t, ...patch })),
      })),

    updateAllText: (patch: Partial<Omit<EditorState["texts"][number], "id">>) =>
      set((s) => ({
        ...withHistory(s),
        texts: s.texts.map((t) => ({ ...t, ...patch })),
      })),
  };
}
