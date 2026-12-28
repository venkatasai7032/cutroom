import type { EditorState, Clip, Segment, Adjustment } from "./types";
import type { StateCreator } from "zustand";
import {
  uid,
  withHistory,
  noSel,
  total,
  MIN_SEG,
  freeRow,
} from "./helpers";
import { pruneClips, replaceRun } from "../../lib/sequenceLink";

type Set = Parameters<StateCreator<EditorState>>[0];

export function clipboardActions(set: Set) {
  return {
    copySelected: () =>
      set((s) => {
        const text = s.texts.find((x) => x.id === s.selectedTextId);
        if (text) return { clipboard: { kind: "text", item: text } };
        const audio = s.audio.find((x) => x.id === s.selectedAudioId);
        if (audio) return { clipboard: { kind: "audio", item: audio } };
        const overlay = s.overlays.find((x) => x.id === s.selectedOverlayId);
        if (overlay) return { clipboard: { kind: "overlay", item: overlay } };
        const seg = s.timeline.find((x) => x.id === s.selectedSegmentId);
        if (seg) return { clipboard: { kind: "segment", item: seg } };
        const adj = s.adjustments.find((x) => x.id === s.selectedAdjustmentId);
        if (adj) return { clipboard: { kind: "adjustment", item: adj } };
        return {};
      }),

    pasteClipboard: () =>
      set((s) => {
        const cb = s.clipboard;
        if (!cb) return {};
        const totalNow = total(s.timeline);
        if (cb.kind === "text") {
          const start = Math.max(
            0,
            Math.min(s.playhead, Math.max(0, totalNow - 0.2))
          );
          const duration = Math.max(
            MIN_SEG,
            Math.min(cb.item.duration, Math.max(MIN_SEG, totalNow - start))
          );
          const item: EditorState["texts"][number] = {
            ...cb.item,
            id: uid(),
            start,
            duration,
          };
          return {
            ...withHistory(s),
            texts: [...s.texts, item],
            ...noSel,
            selectedTextId: item.id,
          };
        }
        if (cb.kind === "audio") {
          const clip = s.audioClips.find((c) => c.id === cb.item.audioId);
          if (!clip) return {};
          const start = Math.max(0, s.playhead);
          const maxDur = Math.max(MIN_SEG, clip.duration - cb.item.offset);
          const item: EditorState["audio"][number] = {
            ...cb.item,
            id: uid(),
            start,
            duration: Math.min(cb.item.duration, maxDur),
          };
          return {
            ...withHistory(s),
            audio: [...s.audio, item],
            ...noSel,
            selectedAudioId: item.id,
          };
        }
        if (cb.kind === "overlay") {
          const asset = s.overlayAssets.find((a) => a.id === cb.item.assetId);
          if (!asset) return {};
          const start = Math.max(0, s.playhead);
          const duration = Math.max(MIN_SEG, cb.item.duration);
          const item: EditorState["overlays"][number] = {
            ...cb.item,
            id: uid(),
            start,
            duration,
            row: freeRow(s.overlays, start, duration, null),
          };
          return {
            ...withHistory(s),
            overlays: [...s.overlays, item],
            ...noSel,
            selectedOverlayId: item.id,
          };
        }
        if (cb.kind === "adjustment") {
          const start = Math.max(0, s.playhead);
          const copy: Adjustment = { ...cb.item, id: uid(), start };
          return {
            ...withHistory(s),
            adjustments: [...s.adjustments, copy],
            ...noSel,
            selectedAdjustmentId: copy.id,
          };
        }
        const src = cb.item;
        const copy: Segment = { ...src, id: uid() };
        const idx = s.timeline.findIndex((x) => x.id === s.selectedSegmentId);
        const at = idx >= 0 ? idx + 1 : s.timeline.length;
        const timeline = [
          ...s.timeline.slice(0, at),
          copy,
          ...s.timeline.slice(at),
        ];
        return {
          ...withHistory(s),
          timeline,
          ...noSel,
          selectedSegmentId: copy.id,
        };
      }),

    duplicateSelected: () =>
      set((s) => {
        const totalNow = total(s.timeline);
        const text = s.texts.find((x) => x.id === s.selectedTextId);
        if (text) {
          const start = Math.min(
            text.start + text.duration,
            Math.max(0, totalNow - Math.min(text.duration, totalNow))
          );
          const item: EditorState["texts"][number] = { ...text, id: uid(), start };
          return {
            ...withHistory(s),
            texts: [...s.texts, item],
            ...noSel,
            selectedTextId: item.id,
          };
        }
        const audio = s.audio.find((x) => x.id === s.selectedAudioId);
        if (audio) {
          const clip = s.audioClips.find((c) => c.id === audio.audioId);
          const item: EditorState["audio"][number] = {
            ...audio,
            id: uid(),
            start: audio.start + audio.duration,
            duration: clip
              ? Math.min(audio.duration, Math.max(MIN_SEG, clip.duration - audio.offset))
              : audio.duration,
          };
          return {
            ...withHistory(s),
            audio: [...s.audio, item],
            ...noSel,
            selectedAudioId: item.id,
          };
        }
        const overlay = s.overlays.find((x) => x.id === s.selectedOverlayId);
        if (overlay) {
          const start = overlay.start + overlay.duration;
          const item: EditorState["overlays"][number] = {
            ...overlay,
            id: uid(),
            start,
            row: freeRow(s.overlays, start, overlay.duration, null),
          };
          return {
            ...withHistory(s),
            overlays: [...s.overlays, item],
            ...noSel,
            selectedOverlayId: item.id,
          };
        }
        const adj = s.adjustments.find((x) => x.id === s.selectedAdjustmentId);
        if (adj) {
          const start = Math.min(
            adj.start + adj.duration,
            Math.max(0, total(s.timeline) - MIN_SEG)
          );
          const copy: Adjustment = { ...adj, id: uid(), start };
          return {
            ...withHistory(s),
            adjustments: [...s.adjustments, copy],
            ...noSel,
            selectedAdjustmentId: copy.id,
          };
        }
        const ids = new Set(s.selectedSegmentIds);
        if (s.selectedSegmentId) ids.add(s.selectedSegmentId);
        const picked = s.timeline.filter((x) => ids.has(x.id));
        if (picked.length === 0) return {};
        const lastIdx = s.timeline.reduce(
          (last, x, i) => (ids.has(x.id) ? i : last),
          -1
        );
        const copies: Segment[] = picked.map((seg) => ({ ...seg, id: uid() }));
        const timeline = [
          ...s.timeline.slice(0, lastIdx + 1),
          ...copies,
          ...s.timeline.slice(lastIdx + 1),
        ];
        return {
          ...withHistory(s),
          timeline,
          ...noSel,
          selectedSegmentId: copies[0]?.id ?? null,
          selectedSegmentIds: copies.length > 1 ? copies.map((c) => c.id) : [],
        };
      }),

    replaceTimeline: (timeline: Segment[]) =>
      set((s) => ({
        ...withHistory(s),
        timeline,
        ...noSel,
        playhead: Math.min(s.playhead, total(timeline)),
      })),

    insertSequence: (clips: Clip[], segments: Segment[]) =>
      set((s) => ({
        ...withHistory(s),
        clips: [...s.clips, ...clips],
        timeline: [...s.timeline, ...segments],
        selectedSegmentId: segments[0]?.id ?? s.selectedSegmentId,
        playhead: s.playhead,
      })),

    applySequenceRun: (opts: {
      groupId: string;
      segments: Segment[];
      clips: Clip[];
    }) => {
      let counts = { removed: 0, added: 0, dropped: 0 };
      set((s) => {
        const oldClipIds = s.timeline
          .filter((x) => x.groupId === opts.groupId)
          .map((x) => x.clipId);
        const run = replaceRun(s.timeline, opts.groupId, opts.segments);
        const withNew = [...s.clips];
        for (const clip of opts.clips) {
          if (!withNew.some((c) => c.id === clip.id)) withNew.push(clip);
        }
        const pruned = pruneClips(withNew, run.timeline, oldClipIds);
        counts = {
          removed: run.removed.length,
          added: opts.segments.length,
          dropped: pruned.removed.length,
        };
        const t = total(run.timeline);
        return {
          ...withHistory(s),
          clips: pruned.clips,
          timeline: run.timeline,
          selectedSegmentId: run.timeline.some((x) => x.id === s.selectedSegmentId)
            ? s.selectedSegmentId
            : null,
          selectedSegmentIds: s.selectedSegmentIds.filter((id) =>
            run.timeline.some((x) => x.id === id)
          ),
          isPlaying: t === 0 ? false : s.isPlaying,
          playhead: Math.min(s.playhead, t),
        };
      });
      return counts;
    },
  };
}
