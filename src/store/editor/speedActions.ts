import type { EditorState, Segment, Transition, TimeRange } from "./types";
import type { StateCreator } from "zustand";
import { useProjectStore } from "../projectStore";
import {
  uid,
  withHistory,
  noSel,
  total,
  MIN_SEG,
  sliceTimeline,
  refuseLocked,
} from "./helpers";
import { segDur } from "../../lib/timeline";
import { trackFace } from "../../engine/reframe";
import { blurTrack as buildBlurTrack } from "../../lib/faceBlur";
import {
  normalizeKeys,
  splitSpeedKeys,
  sourceTimeAt,
  type SpeedKey,
} from "../../lib/speed";
import {
  normalizeVolumeKeys,
  trimVolumeKeys,
  splitVolumeKeys,
  type VolumeKey,
} from "../../lib/volumeCurve";
import { clampOverlap, applyEverywhere } from "../../lib/jlCut";
import { applySnaps } from "../../lib/cutSnap";
import { splitXf } from "../../lib/xform";
import { splitMask } from "../../lib/mask";
import { rollEdit } from "../../lib/roll";
import { applyFit, planFit } from "../../lib/fitDuration";
import { mergeRanges, inRanges, mapTime } from "../../lib/ranges";

type Set = Parameters<StateCreator<EditorState>>[0];
type Get = Parameters<StateCreator<EditorState>>[1];

export function speedActions(set: Set, get: Get) {
  return {
    selectSegment: (id: string | null, additive?: boolean) =>
      set((s) => {
        if (!id) return { ...noSel, selectedSegmentId: null };
        const seg = s.timeline.find((x) => x.id === id);
        const groupIds = seg?.groupId
          ? s.timeline.filter((x) => x.groupId === seg.groupId).map((x) => x.id)
          : [id];
        if (additive) {
          const base = s.selectedSegmentIds.length
            ? s.selectedSegmentIds
            : s.selectedSegmentId
              ? [s.selectedSegmentId]
              : [];
          const current = base.includes(id)
            ? base.filter((x) => x !== id)
            : [...new Set([...base, ...groupIds])];
          return {
            ...noSel,
            selectedSegmentIds: current,
            selectedSegmentId: current.includes(id)
              ? id
              : current[current.length - 1] ?? null,
          };
        }
        return {
          ...noSel,
          selectedSegmentId: id,
          selectedSegmentIds: groupIds.length > 1 ? groupIds : [],
        };
      }),

    moveSegment: (id: string, toIndex: number) =>
      set((s) => {
        if (useProjectStore.getState().locks.video) return {};
        const from = s.timeline.findIndex((x) => x.id === id);
        if (from < 0) return {};
        const to = Math.max(0, Math.min(s.timeline.length - 1, toIndex));
        if (from === to) return {};
        const timeline = [...s.timeline];
        const [moved] = timeline.splice(from, 1);
        timeline.splice(to, 0, moved);
        return { ...withHistory(s), timeline };
      }),

    splitAtPlayhead: () =>
      set((s) => {
        if (useProjectStore.getState().locks.video) return {};
        let acc = 0;
        for (let i = 0; i < s.timeline.length; i++) {
          const seg = s.timeline[i];
          const dur = segDur(seg);
          if (s.playhead > acc + 0.05 && s.playhead < acc + dur - 0.05) {
            const cutLocal = s.playhead - acc;
            const cut = sourceTimeAt(seg, cutLocal);
            const [xfL, xfR] = splitXf(seg.xf, cutLocal);
            const [maskL, maskR] = splitMask(seg.mask, cutLocal);
            const { left: volL, right: volR } = splitVolumeKeys(
              seg.volumeKeys,
              dur > 0 ? cutLocal / dur : 0.5
            );
            const keys = normalizeKeys(seg.speedKeys);
            const [keysL, keysR] = keys
              ? splitSpeedKeys(
                  keys,
                  (cut - seg.start) / Math.max(0.0001, seg.end - seg.start)
                )
              : [undefined, undefined];
            const left = {
              ...seg,
              id: uid(),
              end: cut,
              xf: xfL,
              fadeOut: 0,
              speedKeys: keysL,
              mask: maskL,
              volumeKeys: volL,
            };
            const right = {
              ...seg,
              id: uid(),
              start: cut,
              transition: undefined,
              xf: xfR,
              fadeIn: 0,
              speedKeys: keysR,
              mask: maskR,
              volumeKeys: volR,
            };
            return {
              ...withHistory(s),
              timeline: [
                ...s.timeline.slice(0, i),
                left,
                right,
                ...s.timeline.slice(i + 1),
              ],
              ...noSel,
              selectedSegmentId: right.id,
            };
          }
          acc += dur;
        }
        return {};
      }),

    deleteSelected: () =>
      set((s) => {
        const locks = useProjectStore.getState().locks;
        if (s.selectedTextId && locks.text) return refuseLocked("text");
        if (s.selectedAudioId && locks.music) return refuseLocked("music");
        if (
          !s.selectedTextId &&
          !s.selectedAudioId &&
          !s.selectedOverlayId &&
          locks.video
        ) {
          return refuseLocked("video");
        }
        if (s.selectedTextId) {
          return {
            ...withHistory(s),
            texts: s.texts.filter((x) => x.id !== s.selectedTextId),
            selectedTextId: null,
          };
        }
        if (s.selectedAudioId) {
          return {
            ...withHistory(s),
            audio: s.audio.filter((x) => x.id !== s.selectedAudioId),
            selectedAudioId: null,
          };
        }
        if (s.selectedOverlayId) {
          return {
            ...withHistory(s),
            overlays: s.overlays.filter((x) => x.id !== s.selectedOverlayId),
            selectedOverlayId: null,
          };
        }
        const ids = new Set(s.selectedSegmentIds);
        if (s.selectedSegmentId) ids.add(s.selectedSegmentId);
        if (ids.size === 0) return {};
        const timeline = s.timeline.filter((x) => !ids.has(x.id));
        return {
          ...withHistory(s),
          timeline,
          selectedSegmentId: null,
          selectedSegmentIds: [],
          playhead: Math.min(s.playhead, total(timeline)),
        };
      }),

    beginEdit: () => set((s) => withHistory(s)),

    rollTrimSegment: (id: string, edge: "start" | "end", value: number) => {
      if (useProjectStore.getState().locks.video) {
        refuseLocked("video");
        return;
      }
      set((s) => ({ timeline: rollEdit(s.timeline, id, edge, value) }));
    },

    trimSegment: (id: string, edge: "start" | "end", value: number) =>
      set((s) => {
        if (useProjectStore.getState().locks.video) return {};
        const seg = s.timeline.find((x) => x.id === id);
        if (!seg) return {};
        const clip = s.clips.find((c) => c.id === seg.clipId);
        if (!clip) return {};
        let start = seg.start;
        let end = seg.end;
        if (edge === "start") {
          start = Math.max(0, Math.min(value, seg.end - MIN_SEG));
        } else {
          end = Math.min(clip.duration, Math.max(value, seg.start + MIN_SEG));
        }
        const rate = seg.speed ?? 1;
        const oldDur = segDur(seg);
        const trimStart = Math.max(0, (start - seg.start) / rate);
        const trimEnd = Math.max(0, (seg.end - end) / rate);
        const volumeKeys =
          trimStart > 1e-4 || trimEnd > 1e-4
            ? trimVolumeKeys(seg.volumeKeys, oldDur, trimStart, trimEnd)
            : seg.volumeKeys;
        const timeline = s.timeline.map((x) =>
          x.id === id ? { ...x, start, end, volumeKeys } : x
        );
        return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
      }),

    setAudioOverlap: (id: string, patch: { lead?: number; tail?: number }) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((seg) =>
          seg.id === id
            ? {
                ...seg,
                audioLead:
                  patch.lead === undefined ? seg.audioLead : clampOverlap(patch.lead),
                audioTail:
                  patch.tail === undefined ? seg.audioTail : clampOverlap(patch.tail),
              }
            : seg
        ),
      })),

    applyOverlapsToAll: (lead: number, tail: number) =>
      set((s) => ({
        ...withHistory(s),
        timeline: applyEverywhere(s.timeline, lead, tail),
      })),

    setVolumeKeys: (id: string, keys: VolumeKey[] | undefined) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, volumeKeys: normalizeVolumeKeys(keys) } : x
        ),
      })),

    setVolumeKeysAll: (keys: VolumeKey[] | undefined) =>
      set((s) => {
        const clean = normalizeVolumeKeys(keys);
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) => ({ ...x, volumeKeys: clean })),
        };
      }),

    setVolume: (id: string, volume: number) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, volume } : x
        ),
      })),

    toggleCutout: (id: string) =>
      set((s) => ({
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, cutout: !x.cutout } : x
        ),
      })),

    switchSegmentClip: (id: string, clipId: string, start: number, end: number) =>
      set((s) => {
        const seg = s.timeline.find((x) => x.id === id);
        if (!seg || end - start < 0.05) return {};
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) =>
            x.id === id ? { ...x, clipId, start, end } : x
          ),
        };
      }),

    updateSegment: (id: string, patch: Partial<Omit<Segment, "id" | "clipId">>) =>
      set((s) => {
        const timeline = s.timeline.map((x) => {
          if (x.id !== id) return x;
          const n: Segment = { ...x, ...patch };
          n.volume = Math.max(0, Math.min(1, n.volume));
          if (n.speed !== undefined) {
            n.speed = Math.max(0.1, Math.min(8, n.speed));
          }
          const dur = (n.end - n.start) / (n.speed ?? 1);
          const maxFade = Math.max(0, dur / 2);
          n.fadeIn = Math.max(0, Math.min(maxFade, n.fadeIn ?? 0));
          n.fadeOut = Math.max(0, Math.min(maxFade, n.fadeOut ?? 0));
          return n;
        });
        return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
      }),

    cutAtTimes: (times: number[]) =>
      set((s) => {
        if (s.timeline.length === 0) return {};
        const totalNow = total(s.timeline);
        const cuts = [...new Set(times)]
          .filter((t) => Number.isFinite(t) && t > 0.06 && t < totalNow - 0.06)
          .sort((a, b) => a - b);
        if (cuts.length === 0) return {};
        const out = sliceTimeline(s.timeline, cuts);
        return {
          ...withHistory(s),
          timeline: out,
          ...noSel,
          playhead: Math.min(s.playhead, total(out)),
        };
      }),

    deleteRanges: (ranges: TimeRange[]) =>
      set((s) => {
        if (s.timeline.length === 0) return {};
        const totalNow = total(s.timeline);
        const clean = mergeRanges(
          ranges.map((r) => ({
            start: Math.max(0, Math.min(r.start, totalNow)),
            end: Math.max(0, Math.min(r.end, totalNow)),
          }))
        );
        if (clean.length === 0) return {};
        const cuts = clean
          .flatMap((r) => [r.start, r.end])
          .filter((t) => t > 0.02 && t < totalNow - 0.02)
          .sort((a, b) => a - b);
        const sliced =
          cuts.length > 0 ? sliceTimeline(s.timeline, cuts) : s.timeline;

        const kept: Segment[] = [];
        let acc = 0;
        for (const seg of sliced) {
          const dur = segDur(seg);
          if (!inRanges(clean, acc + dur / 2)) kept.push(seg);
          acc += dur;
        }
        const newTotal = total(kept);
        if (kept.length === 0 || newTotal < 0.1) return {};

        const mapT = (t: number) => Math.min(newTotal, mapTime(clean, t));
        const texts = s.texts
          .map((text) => {
            const start = mapT(text.start);
            const end = mapT(text.start + text.duration);
            return { ...text, start, duration: Math.max(0.2, end - start) };
          })
          .filter((text) => text.start < newTotal);
        const audio = s.audio
          .map((item) => {
            const start = mapT(item.start);
            const end = mapT(item.start + item.duration);
            return { ...item, start, duration: Math.max(0.1, end - start) };
          })
          .filter((item) => item.start < newTotal);
        const overlays = s.overlays
          .map((item) => {
            const start = mapT(item.start);
            const end = mapT(item.start + item.duration);
            return { ...item, start, duration: Math.max(0.1, end - start) };
          })
          .filter((item) => item.start < newTotal);

        return {
          ...withHistory(s),
          timeline: kept,
          texts,
          audio,
          overlays,
          ...noSel,
          playhead: mapT(s.playhead),
        };
      }),

    trackFaceBlur: async (segmentId?: string, opts?: { sizeMul?: number }) => {
      const s = get();
      const seg =
        s.timeline.find((x) => x.id === segmentId) ??
        s.timeline.find((x) => x.id === s.selectedSegmentId) ??
        s.timeline[0];
      if (!seg) throw new Error("Add a clip first.");
      const clip = s.clips.find((c) => c.id === seg.clipId);
      if (!clip) throw new Error("Clip not found.");
      const dur = Math.max(0.1, seg.end - seg.start);
      const samples = await trackFace({
        url: clip.url,
        start: seg.start,
        end: seg.start + dur,
        samples: Math.max(8, Math.min(48, Math.ceil(dur / 0.5))),
      });
      const patch = buildBlurTrack(samples, { sizeMul: opts?.sizeMul ?? 1.3 }).map(
        (pt) => ({ ...pt, t: Math.max(0, pt.t - seg.start) }),
      );
      if (!patch.length) {
        throw new Error("No face detected in this clip. Try Subject blur mode instead.");
      }
      set((st) => ({
        ...withHistory(st),
        timeline: st.timeline.map((x) =>
          x.id === seg.id ? { ...x, blurTrack: patch } : x,
        ),
        selectedSegmentId: seg.id,
      }));
      return patch.length;
    },

    clearFaceBlur: (segmentId?: string) =>
      set((s) => {
        const id =
          segmentId ??
          s.timeline.find((x) => x.id === s.selectedSegmentId)?.id ??
          s.timeline[0]?.id;
        if (!id) return {};
        return {
          ...withHistory(s),
          timeline: s.timeline.map((x) =>
            x.id === id ? { ...x, blurTrack: undefined } : x,
          ),
        };
      }),

    setSpeed: (id: string, speed: number) =>
      set((s) => {
        const timeline = s.timeline.map((x) => {
          if (x.id !== id) return x;
          const keys = normalizeKeys(x.speedKeys);
          if (!keys) return { ...x, speed };
          const from = x.speed ?? 1;
          const ratio = speed / (from || 1);
          return {
            ...x,
            speed,
            speedKeys: keys.map((k) => ({
              ...k,
              v: Math.max(0.0625, Math.min(16, k.v * ratio)),
            })),
          };
        });
        return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
      }),

    setSpeedKeys: (id: string, keys: SpeedKey[] | undefined) =>
      set((s) => {
        const clean = normalizeKeys(keys);
        const timeline = s.timeline.map((x) => {
          if (x.id !== id) return x;
          if (!clean) return { ...x, speedKeys: undefined };
          const uniform = clean.every((k) => Math.abs(k.v - clean[0].v) < 0.001);
          return {
            ...x,
            speedKeys: uniform ? undefined : clean,
            speed: uniform ? clean[0].v : x.speed,
          };
        });
        return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
      }),

    speedRamps: (pairs: { id: string; keys: SpeedKey[] }[]) =>
      set((s) => {
        const byId = new Map(pairs.map((p) => [p.id, normalizeKeys(p.keys)]));
        const timeline = s.timeline.map((x) => {
          if (!byId.has(x.id)) return x;
          const clean = byId.get(x.id) ?? null;
          if (!clean) return { ...x, speedKeys: undefined };
          const uniform = clean.every((k) => Math.abs(k.v - clean[0].v) < 0.001);
          return {
            ...x,
            speedKeys: uniform ? undefined : clean,
            speed: uniform ? clean[0].v : x.speed,
          };
        });
        return {
          ...withHistory(s),
          timeline,
          playhead: Math.min(s.playhead, total(timeline)),
        };
      }),

    setTransition: (id: string, tr: Transition | undefined) =>
      set((s) => ({
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, transition: tr } : x
        ),
      })),

    toggleFlip: (id: string) =>
      set((s) => {
        if (useProjectStore.getState().locks.video) return refuseLocked("video");
        const timeline = s.timeline.map((x) =>
          x.id === id ? { ...x, flipX: !x.flipX } : x
        );
        return { ...withHistory(s), timeline };
      }),

    fitToLength: (target: number) => {
      const st = get();
      const picked =
        st.selectedSegmentIds.length > 0
          ? st.selectedSegmentIds
          : st.selectedSegmentId
            ? [st.selectedSegmentId]
            : undefined;
      const plan = planFit(st.timeline, target, picked);
      if (!plan) return { ok: false };
      set((s) => ({
        ...withHistory(s),
        timeline: applyFit(s.timeline, plan, plan.applyTo),
        playhead: Math.min(s.playhead, plan.duration),
      }));
      return { ok: true, speed: plan.speed, duration: plan.duration };
    },

    snapCuts: (moves: { from: number; to: number }[]) =>
      set((s) => ({
        ...withHistory(s),
        timeline: applySnaps(s.timeline, s.clips, moves),
      })),
  };
}
