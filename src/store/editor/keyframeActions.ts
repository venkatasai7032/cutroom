import type { EditorState } from "./types";
import type { Bezier } from "../../lib/easing";
import type { StateCreator } from "zustand";
import { withHistory } from "./helpers";
import { rescaleKeys } from "../../lib/keyframeClip";
import { resolveOverlay } from "../../lib/animation";
import { normalizeCurve } from "../../lib/easing";
import { segDur } from "../../lib/timeline";

type Set = Parameters<StateCreator<EditorState>>[0];

export function keyframeActions(set: Set) {
  return {
    addKeyframe: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        overlays: s.overlays.map((x) => {
          if (x.id !== id) return x;
          const local = Math.min(
            Math.max(0, s.playhead - x.start),
            x.duration
          );
          const keys = [...(x.keys ?? [])];
          if (keys.some((k) => Math.abs(k.t - local) < 0.05)) return x;
          keys.push({ t: local, ...resolveOverlay(x, local), ease: "ease" });
          keys.sort((a, b) => a.t - b.t);
          return { ...x, keys };
        }),
      })),

    removeKeyframe: (id: string, index: number) =>
      set((s) => ({
        ...withHistory(s),
        overlays: s.overlays.map((x) => {
          if (x.id !== id || !x.keys) return x;
          const keys = x.keys.filter((_, i) => i !== index);
          if (keys.length === 0) {
            const k = x.keys![index];
            return {
              ...x,
              ...(k
                ? { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity }
                : {}),
              keys: undefined,
            };
          }
          return { ...x, keys };
        }),
      })),

    clearKeyframes: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        overlays: s.overlays.map((x) => {
          if (x.id !== id || !x.keys) return x;
          const local = Math.min(
            Math.max(0, s.playhead - x.start),
            x.duration
          );
          return { ...x, ...resolveOverlay(x, local), keys: undefined };
        }),
      })),

    setKeyframes: (id: string, keys: EditorState["overlays"][number]["keys"]) =>
      set((s) => ({
        ...withHistory(s),
        overlays: s.overlays.map((x) =>
          x.id === id ? { ...x, keys: keys?.length ? keys : undefined } : x
        ),
      })),

    setKeyEase: (
      id: string,
      index: number,
      ease: NonNullable<EditorState["overlays"][number]["keys"]>[number]["ease"]
    ) =>
      set((s) => ({
        overlays: s.overlays.map((x) =>
          x.id === id && x.keys
            ? {
                ...x,
                keys: x.keys.map((k, i) =>
                  i === index ? { ...k, ease } : k
                ),
              }
            : x
        ),
      })),

    setKeyCurve: (id: string, index: number, curve: Bezier | null) =>
      set((s) => {
        const clean = normalizeCurve(curve);
        return {
          overlays: s.overlays.map((x) =>
            x.id === id && x.keys
              ? {
                  ...x,
                  keys: x.keys.map((k, i) =>
                    i === index ? { ...k, curve: clean ?? undefined } : k
                  ),
                }
              : x
          ),
        };
      }),

    copyOverlayKeys: (id: string) =>
      set((s) => {
        const o = s.overlays.find((x) => x.id === id);
        if (!o?.keys?.length) return {};
        return {
          animClipboard: {
            kind: "overlay",
            keys: o.keys.map((k) => ({ ...k })),
            duration: o.duration,
          },
        };
      }),

    pasteOverlayKeys: (id: string) =>
      set((s) => {
        const clip = s.animClipboard;
        const o = s.overlays.find((x) => x.id === id);
        if (!clip || clip.kind !== "overlay" || !o) return {};
        const keys = rescaleKeys(clip.keys, clip.duration, o.duration);
        return {
          ...withHistory(s),
          overlays: s.overlays.map((x) =>
            x.id === id ? { ...x, keys } : x
          ),
        };
      }),

    copyClipKeys: (id: string) =>
      set((s) => {
        const seg = s.timeline.find((x) => x.id === id);
        if (!seg?.xf?.keys?.length) return {};
        return {
          animClipboard: {
            kind: "clip",
            keys: seg.xf.keys.map((k) => ({ ...k })),
            duration: segDur(seg),
          },
        };
      }),

    pasteClipKeys: (id: string) =>
      set((s) => {
        const clip = s.animClipboard;
        const seg = s.timeline.find((x) => x.id === id);
        if (!clip || clip.kind !== "clip" || !seg) return {};
        const keys = rescaleKeys(clip.keys, clip.duration, segDur(seg));
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) =>
            x.id === id
              ? {
                  ...x,
                  xf: {
                    scale: x.xf?.scale ?? 1,
                    x: x.xf?.x ?? 0,
                    y: x.xf?.y ?? 0,
                    rotation: x.xf?.rotation ?? 0,
                    ...x.xf,
                    keys,
                  },
                }
              : x
          ),
        };
      }),
  };
}
