import { useUiStore } from "../uiStore";
import { segDur } from "../../lib/timeline";
import {
  normalizeKeys,
  sliceSpeedKeys,
  sourceTimeAt,
} from "../../lib/speed";
import { sliceXf } from "../../lib/xform";
import { sliceMask } from "../../lib/mask";
import type { EditorState, Snapshot, Segment, OverlayItem } from "./types";

export const MIN_SEG = 0.2;

export const clampNum = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));

export const uid = () => crypto.randomUUID();

export const total = (tl: Segment[]) =>
  tl.reduce((a, s) => a + segDur(s), 0);

export function freeRow(
  items: OverlayItem[],
  start: number,
  dur: number,
  excludeId: string | null
) {
  for (let r = 0; r < 8; r++) {
    const clash = items.some(
      (o) =>
        o.id !== excludeId &&
        o.row === r &&
        start < o.start + o.duration &&
        o.start < start + dur
    );
    if (!clash) return r;
  }
  return 7;
}

/** Tells the viewer why an edit did nothing, in their language. */
export function refuseLocked(kind: "video" | "music" | "text") {
  const te = useUiStore.getState().lang === "te";
  const track =
    kind === "video" ? (te ? "వీడియో" : "picture") : kind === "music" ? (te ? "మ్యూజిక్" : "music") : te ? "టెక్స్ట్" : "text";
  const chip = kind === "video" ? "V" : kind === "music" ? "A" : "T";
  useUiStore
    .getState()
    .notify(
      te
        ? `${track} ట్రాక్ లాక్ ఉంది — 🔓 ${chip} నొక్కి తెరవండి.`
        : `The ${track} track is locked — unlock ${chip} to edit.`
    );
  return {};
}

export function snap(s: EditorState): Snapshot {
  return {
    timeline: s.timeline,
    texts: s.texts,
    audio: s.audio,
    overlays: s.overlays,
    adjustments: s.adjustments,
  };
}

export function withHistory(s: EditorState) {
  return {
    past: [...s.past.slice(-49), snap(s)],
    future: [] as Snapshot[],
  };
}

export function restore(s: EditorState, p: Snapshot) {
  return {
    timeline: p.timeline,
    texts: p.texts,
    audio: p.audio,
    overlays: p.overlays,
    adjustments: p.adjustments ?? [],
    selectedSegmentId: p.timeline.some((x) => x.id === s.selectedSegmentId)
      ? s.selectedSegmentId
      : null,
    selectedSegmentIds: s.selectedSegmentIds.filter((id) =>
      p.timeline.some((x) => x.id === id)
    ),
    selectedTextId: p.texts.some((x) => x.id === s.selectedTextId)
      ? s.selectedTextId
      : null,
    selectedAudioId: p.audio.some((x) => x.id === s.selectedAudioId)
      ? s.selectedAudioId
      : null,
    selectedOverlayId: p.overlays.some((x) => x.id === s.selectedOverlayId)
      ? s.selectedOverlayId
      : null,
    playhead: Math.min(s.playhead, total(p.timeline)),
    isPlaying: false,
  };
}

export const noSel = {
  selectedSegmentId: null,
  selectedSegmentIds: [] as string[],
  penEditId: null,
  animClipboard: null,
  selectedTextId: null,
  selectedAudioId: null,
  selectedOverlayId: null,
};

export function sliceTimeline(timeline: Segment[], cuts: number[]): Segment[] {
  const out: Segment[] = [];
  let acc = 0;
  let ci = 0;
  for (const seg of timeline) {
    const dur = segDur(seg);
    const localCuts: number[] = [];
    while (ci < cuts.length && cuts[ci] < acc + dur - 0.06) {
      if (cuts[ci] > acc + 0.06) localCuts.push(cuts[ci] - acc);
      ci++;
    }
    const bounds = [0, ...localCuts, dur];
    const srcDur = Math.max(0.0001, seg.end - seg.start);
    const keys = normalizeKeys(seg.speedKeys);
    for (let i = 0; i < bounds.length - 1; i++) {
      const l0 = bounds[i];
      const l1 = bounds[i + 1];
      if (l1 - l0 < 0.02) continue;
      const src0 = sourceTimeAt(seg, l0);
      const src1 = sourceTimeAt(seg, l1);
      const p0 = (src0 - seg.start) / srcDur;
      const p1 = (src1 - seg.start) / srcDur;
      out.push({
        ...seg,
        id: uid(),
        start: src0,
        end: src1,
        speedKeys: keys ? sliceSpeedKeys(keys, p0, p1) : undefined,
        xf: sliceXf(seg.xf, l0, l1),
        mask: sliceMask(seg.mask, l0, l1),
        transition: i === 0 ? seg.transition : undefined,
        fadeIn: i === 0 ? seg.fadeIn : 0,
        fadeOut: i === bounds.length - 2 ? seg.fadeOut : 0,
      });
    }
    acc += dur;
  }
  return out;
}
