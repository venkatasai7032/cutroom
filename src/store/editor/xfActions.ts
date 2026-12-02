import type { EditorState, SegXf, XfKey, Easing } from "./types";
import type { Bezier } from "../../lib/easing";
import type { StateCreator } from "zustand";
import { withHistory } from "./helpers";
import {
  DEFAULT_XF,
  resolveXf,
  segStartOf,
} from "../../lib/xform";
import { normalizeCurve } from "../../lib/easing";

type Set = Parameters<StateCreator<EditorState>>[0];

type XfPatch = Partial<Pick<NonNullable<SegXf>, "scale" | "x" | "y" | "rotation">>;

export function xfActions(set: Set) {
  return {
    setXf: (id: string, patch: XfPatch) =>
      set((s) => ({
        timeline: s.timeline.map((x) => {
          if (x.id !== id) return x;
          const base: NonNullable<EditorState["timeline"][number]["xf"]> = {
            ...DEFAULT_XF,
            ...x.xf,
          };
          if (!base.keys || base.keys.length === 0) {
            return { ...x, xf: { ...base, ...patch } };
          }
          const start = segStartOf(s.timeline, id);
          const dur = (x.end - x.start) / (x.speed ?? 1);
          const local = Math.min(Math.max(0, s.playhead - start), dur);
          const merged = { ...resolveXf(base, local), ...patch };
          const keys = [...base.keys];
          const idx = keys.findIndex((k) => Math.abs(k.t - local) < 0.05);
          if (idx >= 0) {
            keys[idx] = { ...keys[idx], ...merged };
          } else {
            keys.push({ t: local, ...merged, ease: "ease" });
            keys.sort((a, b) => a.t - b.t);
          }
          return { ...x, xf: { ...base, keys } };
        }),
      })),

    addXfKey: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) => {
          if (x.id !== id) return x;
          const base: NonNullable<EditorState["timeline"][number]["xf"]> = {
            ...DEFAULT_XF,
            ...x.xf,
          };
          const start = segStartOf(s.timeline, id);
          const dur = (x.end - x.start) / (x.speed ?? 1);
          const local = Math.min(Math.max(0, s.playhead - start), dur);
          const keys = [...(base.keys ?? [])];
          if (keys.some((k) => Math.abs(k.t - local) < 0.05)) return x;
          keys.push({ t: local, ...resolveXf(base, local), ease: "ease" });
          keys.sort((a, b) => a.t - b.t);
          return { ...x, xf: { ...base, keys } };
        }),
      })),

    removeXfKey: (id: string, index: number) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) => {
          if (x.id !== id || !x.xf?.keys) return x;
          const keys = x.xf.keys.filter((_, i) => i !== index);
          if (keys.length === 0) {
            const k = x.xf.keys[index];
            return {
              ...x,
              xf: { scale: k.scale, x: k.x, y: k.y, rotation: k.rotation },
            };
          }
          return { ...x, xf: { ...x.xf, keys } };
        }),
      })),

    clearXfKeys: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) => {
          if (x.id !== id || !x.xf?.keys) return x;
          const start = segStartOf(s.timeline, id);
          const dur = (x.end - x.start) / (x.speed ?? 1);
          const local = Math.min(Math.max(0, s.playhead - start), dur);
          return { ...x, xf: resolveXf(x.xf, local) };
        }),
      })),

    setXfKeys: (id: string, keys: XfKey[]) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id
            ? {
                ...x,
                xf: {
                  ...DEFAULT_XF,
                  ...x.xf,
                  keys: keys.length ? keys : undefined,
                },
              }
            : x
        ),
      })),

    setXfEase: (id: string, index: number, ease: Easing) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id && x.xf?.keys
            ? {
                ...x,
                xf: {
                  ...x.xf,
                  keys: x.xf.keys.map((k, i) =>
                    i === index ? { ...k, ease } : k
                  ),
                },
              }
            : x
        ),
      })),

    setXfCurve: (id: string, index: number, curve: Bezier | null) =>
      set((s) => {
        const clean = normalizeCurve(curve);
        return {
          timeline: s.timeline.map((x) =>
            x.id === id && x.xf?.keys
              ? {
                  ...x,
                  xf: {
                    ...x.xf,
                    keys: x.xf.keys.map((k, i) =>
                      i === index ? { ...k, curve: clean ?? undefined } : k
                    ),
                  },
                }
              : x
          ),
        };
      }),

    resetXf: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, xf: undefined } : x
        ),
      })),

    applyXfPlan: (pairs: { id: string; keys: XfKey[] }[]) =>
      set((s) => {
        const byId = new Map(pairs.map((p) => [p.id, p.keys]));
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) => {
            const keys = byId.get(x.id);
            if (!keys) return x;
            return {
              ...x,
              xf: {
                scale: x.xf?.scale ?? 1,
                x: x.xf?.x ?? 0,
                y: x.xf?.y ?? 0,
                rotation: x.xf?.rotation ?? 0,
                keys,
              },
            };
          }),
        };
      }),
  };
}
