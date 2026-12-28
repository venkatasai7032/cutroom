import type { EditorState, Clip, RelinkPatch, Adjustment } from "./types";
import { DEFAULT_FX } from "./types";
import type { StateCreator } from "zustand";
import { splitLayout, type SplitPreset } from "../../lib/split";
import {
  uid,
  withHistory,
  total,
  MIN_SEG,
  noSel,
} from "./helpers";
import { clampTimeline, clampAudio, clampOverlays } from "../../lib/relink";

type Set = Parameters<StateCreator<EditorState>>[0];

export function clipActions(set: Set) {
  return {
    addClip: (clip: Clip) =>
      set((s) => ({
        ...withHistory(s),
        clips: [...s.clips, clip],
        timeline: [
          ...s.timeline,
          { id: uid(), clipId: clip.id, start: 0, end: clip.duration, volume: 1 },
        ],
      })),

    applyRelink: (patch: RelinkPatch) => {
      let counts = { dropped: 0, trimmed: 0 };
      set((s) => {
        const keepId = (list: { id: string }[], id: string | null) =>
          list.some((x) => x.id === id) ? id : null;

        const clip = s.clips.find((c) => c.id === patch.id);
        if (clip) {
          const duration =
            patch.duration && patch.duration > 0 ? patch.duration : clip.duration;
          const cut = clampTimeline(s.timeline, clip.id, duration);
          counts = { dropped: cut.dropped, trimmed: cut.trimmed };
          const t = total(cut.items);
          return {
            ...withHistory(s),
            clips: s.clips.map((c) =>
              c.id === clip.id
                ? {
                    ...c,
                    url: patch.url,
                    name: patch.name ?? c.name,
                    duration,
                    width: patch.width ?? c.width,
                    height: patch.height ?? c.height,
                    offline: false,
                  }
                : c
            ),
            timeline: cut.items,
            isPlaying: t === 0 ? false : s.isPlaying,
            playhead: Math.min(s.playhead, t),
            selectedSegmentId: keepId(cut.items, s.selectedSegmentId),
          };
        }

        const music = s.audioClips.find((a) => a.id === patch.id);
        if (music) {
          const duration =
            patch.duration && patch.duration > 0 ? patch.duration : music.duration;
          const cut = clampAudio(s.audio, music.id, duration);
          counts = { dropped: cut.dropped, trimmed: cut.trimmed };
          return {
            ...withHistory(s),
            audioClips: s.audioClips.map((a) =>
              a.id === music.id
                ? {
                    ...a,
                    url: patch.url,
                    name: patch.name ?? a.name,
                    duration,
                    offline: false,
                  }
                : a
            ),
            audio: cut.items,
            selectedAudioId: keepId(cut.items, s.selectedAudioId),
          };
        }

        const asset = s.overlayAssets.find((a) => a.id === patch.id);
        if (asset) {
          const duration =
            patch.duration && patch.duration > 0 ? patch.duration : asset.duration;
          const cut =
            asset.kind === "video"
              ? clampOverlays(s.overlays, asset.id, duration)
              : { items: s.overlays, dropped: 0, trimmed: 0 };
          counts = { dropped: cut.dropped, trimmed: cut.trimmed };
          return {
            ...withHistory(s),
            overlayAssets: s.overlayAssets.map((a) =>
              a.id === asset.id
                ? {
                    ...a,
                    url: patch.url,
                    name: patch.name ?? a.name,
                    duration,
                    width: patch.width ?? a.width,
                    height: patch.height ?? a.height,
                    offline: false,
                  }
                : a
            ),
            overlays: cut.items,
            selectedOverlayId: keepId(cut.items, s.selectedOverlayId),
          };
        }

        return {};
      });
      return counts;
    },

    addToTimeline: (clipId: string) =>
      set((s) => {
        const clip = s.clips.find((c) => c.id === clipId);
        if (!clip) return {};
        return {
          ...withHistory(s),
          timeline: [
            ...s.timeline,
            { id: uid(), clipId, start: 0, end: clip.duration, volume: 1 },
          ],
        };
      }),

    removeClip: (id: string) =>
      set((s) => {
        const target = s.clips.find((c) => c.id === id);
        if (target) URL.revokeObjectURL(target.url);
        const timeline = s.timeline.filter((seg) => seg.clipId !== id);
        const t = total(timeline);
        return {
          clips: s.clips.filter((c) => c.id !== id),
          timeline,
          past: [],
          future: [],
          selectedSegmentId: timeline.some((x) => x.id === s.selectedSegmentId)
            ? s.selectedSegmentId
            : null,
          playhead: Math.min(s.playhead, t),
          isPlaying: t === 0 ? false : s.isPlaying,
        };
      }),

    groupSelected: (name?: string) =>
      set((s) => {
        const ids = new Set(s.selectedSegmentIds);
        if (s.selectedSegmentId) ids.add(s.selectedSegmentId);
        if (ids.size < 2) return {};
        const groupId = uid();
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) =>
            ids.has(x.id) ? { ...x, groupId, groupName: name } : x
          ),
          selectedSegmentIds: [...ids],
        };
      }),

    ungroupSelected: () =>
      set((s) => {
        const ids = new Set(s.selectedSegmentIds);
        if (s.selectedSegmentId) ids.add(s.selectedSegmentId);
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) =>
            ids.has(x.id) && x.groupId ? { ...x, groupId: undefined } : x
          ),
        };
      }),

    renameGroup: (name: string) =>
      set((s) => {
        const ids = new Set(s.selectedSegmentIds);
        const gids = new Set(
          s.timeline.filter((x) => ids.has(x.id) && x.groupId).map((x) => x.groupId!)
        );
        if (gids.size === 0) return {};
        return {
          timeline: s.timeline.map((x) =>
            x.groupId && gids.has(x.groupId) ? { ...x, groupName: name } : x
          ),
        };
      }),

    applySplit: (preset: SplitPreset) =>
      set((s) => {
        const idx = s.timeline.findIndex((x) => x.id === s.selectedSegmentId);
        if (idx < 0) return {};
        const live = s.overlays.filter(
          (o) => s.playhead >= o.start && s.playhead < o.start + o.duration
        );
        const partner =
          live[live.length - 1] ?? s.overlays[s.overlays.length - 1] ?? null;
        if (!partner) return {};
        const { clip, overlay } = splitLayout(preset);
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) =>
            x.id === s.selectedSegmentId
              ? {
                  ...x,
                  xf: {
                    scale: clip.scale,
                    x: clip.x,
                    y: clip.y,
                    rotation: 0,
                    keys: undefined,
                  },
                }
              : x
          ),
          overlays: s.overlays.map((o) =>
            o.id === partner.id
              ? {
                  ...o,
                  x: overlay.x,
                  y: overlay.y,
                  scale: overlay.scale,
                  fit: "cover",
                  keys: undefined,
                }
              : o
          ),
        };
      }),

    setFx: (id: string, patch: Partial<EditorState["timeline"][number]["fx"]>) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, fx: { ...DEFAULT_FX, ...x.fx, ...patch } } : x
        ),
      })),

    addAdjustment: (opts?: {
      start?: number;
      duration?: number;
      trackId?: string;
      fx?: Partial<Adjustment["fx"]>;
    }) =>
      set((s) => {
        const at = Math.max(0, opts?.start ?? s.playhead);
        const room = Math.max(MIN_SEG, total(s.timeline) - at);
        const duration = Math.min(room, Math.max(MIN_SEG, opts?.duration ?? 3));
        const layer: Adjustment = {
          id: uid(),
          trackId: opts?.trackId ?? "V2",
          start: at,
          duration,
          enabled: true,
          name: "Adjustment layer",
          opacity: 1,
          blend: "normal",
          fx: { ...DEFAULT_FX, ...(opts?.fx ?? {}) },
        };
        return {
          ...withHistory(s),
          adjustments: [...s.adjustments, layer],
          selectedAdjustmentId: layer.id,
        };
      }),

    updateAdjustment: (
      id: string,
      patch: Partial<Omit<Adjustment, "id" | "fx">> & {
        fx?: Partial<Adjustment["fx"]>;
      }
    ) =>
      set((s) => ({
        ...withHistory(s),
        adjustments: s.adjustments.map((a) => {
          if (a.id !== id) return a;
          const next: Adjustment = {
            ...a,
            ...patch,
            fx: patch.fx ? { ...a.fx, ...patch.fx } : a.fx,
          };
          next.start = Math.max(0, next.start);
          const room = Math.max(0, total(s.timeline) - next.start);
          next.duration = Math.max(
            MIN_SEG,
            Math.min(next.duration, Math.max(MIN_SEG, room))
          );
          return next;
        }),
      })),

    removeAdjustment: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        adjustments: s.adjustments.filter((a) => a.id !== id),
        ...noSel,
      })),

    /** Re-order layers: later entries are composited on top of earlier ones. */
    moveAdjustment: (id: string, toIndex: number) =>
      set((s) => {
        const list = s.adjustments;
        const from = list.findIndex((a) => a.id === id);
        if (from < 0) return {};
        const to = Math.max(0, Math.min(toIndex, list.length - 1));
        if (from === to) return {};
        const next = list.slice();
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return { ...withHistory(s), adjustments: next };
      }),

    /** Trim the start or end edge of an adjustment layer. */
    trimAdjustment: (id: string, edge: "start" | "end", value: number) =>
      set((s) => ({
        ...withHistory(s),
        adjustments: s.adjustments.map((a) => {
          if (a.id !== id) return a;
          const next: Adjustment = { ...a };
          if (edge === "start") {
            const newStart = Math.max(0, a.start + value);
            const lost = newStart - a.start;
            next.start = newStart;
            next.duration = Math.max(MIN_SEG, a.duration - lost);
          } else {
            next.duration = Math.max(MIN_SEG, a.duration + value);
          }
          return next;
        }),
      })),

    duplicateAdjustment: (id: string) =>
      set((s) => {
        const src = s.adjustments.find((a) => a.id === id);
        if (!src) return {};
        const start = Math.min(
          src.start + src.duration,
          Math.max(0, total(s.timeline) - MIN_SEG)
        );
        const copy: Adjustment = {
          ...src,
          id: uid(),
          name: `${src.name} copy`,
          start,
        };
        return {
          ...withHistory(s),
          adjustments: [...s.adjustments, copy],
          selectedAdjustmentId: copy.id,
        };
      }),

    toggleAdjustmentEnabled: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        adjustments: s.adjustments.map((a) =>
          a.id === id ? { ...a, enabled: !a.enabled } : a
        ),
      })),

    selectAdjustment: (id: string | null) =>
      set((s) => ({
        ...noSel,
        selectedAdjustmentId: id,
      })),

    setAllFx: (patch: Partial<EditorState["timeline"][number]["fx"]>) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) => ({
          ...x,
          fx: { ...DEFAULT_FX, ...x.fx, ...patch },
        })),
      })),
  };
}
