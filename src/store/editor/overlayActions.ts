import type { EditorState, OverlayAsset } from "./types";
import type { StateCreator } from "zustand";
import { uid, withHistory, noSel, total, MIN_SEG, freeRow } from "./helpers";

type Set = Parameters<StateCreator<EditorState>>[0];

export function overlayActions(set: Set) {
  return {
    selectOverlay: (id: string | null) =>
      set((s) => ({ ...s, ...noSel, selectedOverlayId: id })),

    moveOverlayOrder: (id: string, dir: -1 | 1) =>
      set((s) => {
        const item = s.overlays.find((o) => o.id === id);
        if (!item) return {};
        const target = item.row + dir;
        if (target < 0 || target > 7) return {};
        const occupant = s.overlays.find(
          (o) =>
            o.id !== id &&
            o.row === target &&
            o.start < item.start + item.duration &&
            item.start < o.start + o.duration
        );
        const overlays = s.overlays.map((o) => {
          if (o.id === id) return { ...o, row: target };
          if (occupant && o.id === occupant.id) return { ...o, row: item.row };
          return o;
        });
        return { ...withHistory(s), overlays };
      }),

    updateOverlay: (id: string, patch: Partial<Omit<EditorState["overlays"][number], "id">>) =>
      set((s) => ({
        overlays: s.overlays.map((x) => {
          if (x.id !== id) return x;
          const animKeys = ["x", "y", "scale", "rotation", "opacity"] as const;
          const animPatch: Record<string, number> = {};
          const rest: Partial<Omit<EditorState["overlays"][number], "id">> = {
            ...patch,
          };
          for (const k of animKeys) {
            if (patch[k] !== undefined) {
              animPatch[k] = patch[k] as number;
              delete rest[k];
            }
          }
          let n: EditorState["overlays"][number] = { ...x, ...rest };
          const hasAnim = Object.keys(animPatch).length > 0;
          if (hasAnim && x.keys && x.keys.length > 0) {
            const local = Math.min(
              Math.max(0, s.playhead - x.start),
              x.duration
            );
            const merged = { ...x, ...animPatch };
            const keys = [...x.keys];
            const idx = keys.findIndex((k) => Math.abs(k.t - local) < 0.05);
            if (idx >= 0) {
              keys[idx] = { ...keys[idx], ...merged };
            } else {
              keys.push({ t: local, ...merged, ease: "ease" });
              keys.sort((a, b) => a.t - b.t);
            }
            n.keys = keys;
          } else if (hasAnim) {
            n = { ...n, ...animPatch };
          }
          n.start = Math.max(0, n.start);
          n.duration = Math.max(MIN_SEG, n.duration);
          n.scale = Math.min(3, Math.max(0.05, n.scale));
          n.opacity = Math.min(1, Math.max(0, n.opacity));
          if (patch.start !== undefined || patch.duration !== undefined) {
            n.row = freeRow(s.overlays, n.start, n.duration, id);
          }
          return n;
        }),
      })),

    addOverlay: (asset: OverlayAsset, opts?: { fullFrame?: boolean }) =>
      set((s) => {
        const t = total(s.timeline);
        const start = Math.min(s.playhead, Math.max(0, t - 0.5));
        const duration = Math.max(0.5, Math.min(3, t - start));
        const full = opts?.fullFrame ?? false;
        const item: EditorState["overlays"][number] = {
          id: uid(),
          assetId: asset.id,
          start,
          offset: 0,
          duration: full
            ? Math.max(0.5, Math.min(asset.duration, t - start))
            : duration,
          x: 50,
          y: 50,
          scale: full ? 1 : 0.35,
          fit: full ? ("cover" as const) : undefined,
          rotation: 0,
          opacity: 1,
          row: freeRow(
            s.overlays,
            start,
            full
              ? Math.max(0.5, Math.min(asset.duration, t - start))
              : duration,
            null
          ),
        };
        return {
          ...withHistory(s),
          overlayAssets: [...s.overlayAssets, asset],
          overlays: [...s.overlays, item],
          ...noSel,
          selectedOverlayId: item.id,
        };
      }),

    addBroll: (items: EditorState["overlays"], assets: EditorState["overlayAssets"]) =>
      set((s) => {
        if (items.length === 0) return {};
        const known = new Set(s.overlayAssets.map((a) => a.id));
        const added = assets.filter((a) => !known.has(a.id));
        return {
          ...withHistory(s),
          overlayAssets: [...s.overlayAssets, ...added],
          overlays: [...s.overlays, ...items],
          selectedOverlayId: items[0]?.id ?? s.selectedOverlayId,
        };
      }),
  };
}
