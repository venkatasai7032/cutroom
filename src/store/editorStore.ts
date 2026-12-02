import { create } from "zustand";
import { useProjectStore } from "./projectStore";
import { useUiStore } from "./uiStore";
import { resolveOverlay, type Pose } from "../lib/animation";
import {
  DEFAULT_XF,
  resolveXf,
  segStartOf,
  sliceXf,
  splitXf,
} from "../lib/xform";
import { segDur } from "../lib/timeline";
import { applyEverywhere, clampOverlap } from "../lib/jlCut";
import { applySnaps } from "../lib/cutSnap";
import { applyFit, planFit } from "../lib/fitDuration";
import {
  normalizeVolumeKeys,
  splitVolumeKeys,
  trimVolumeKeys,
  type VolumeKey,
} from "../lib/volumeCurve";
import { rollEdit } from "../lib/roll";
import {
  normalizeKeys,
  sliceSpeedKeys,
  splitSpeedKeys,
  sourceTimeAt,
} from "../lib/speed";
import { sliceMask, splitMask, type Mask } from "../lib/mask";
import { rescaleKeys } from "../lib/keyframeClip";
import { splitLayout, type SplitPreset } from "../lib/split";
import { normalizePoint, type PenPoint } from "../lib/pen";
import { normalizeCurve, type Bezier } from "../lib/easing";
import {
  inRanges,
  mapTime,
  mergeRanges,
  type TimeRange,
} from "../lib/ranges";
import { clampAudio, clampOverlays, clampTimeline } from "../lib/relink";
import { pruneClips, replaceRun } from "../lib/sequenceLink";

export type Clip = {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  duration: number;
  /** The media is not in this browser yet; relink it from the project check. */
  offline?: boolean;
};

export type Fx = {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  temperature?: number;
  tint?: number;
  highlights?: number;
  shadows?: number;
  vignette?: number;
  sharpen?: number;
};

export const DEFAULT_FX: Fx = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  blur: 0,
};

export type Adjustment = {
  id: string;
  name: string;
  start: number;
  duration: number;
  /** Grade + filter applied to everything under the layer. */
  fx: Fx;
};

export type TransitionType =
  | "fade"
  | "dip-black"
  | "slide-left"
  | "slide-right"
  | "zoom-in"
  | "wipe-right";

export type Transition = { type: TransitionType; duration: number };

export type XfKey = {
  t: number;
  scale: number;
  x: number;
  y: number;
  rotation: number;
  ease?: Easing;
  /** Hand-made easing, which wins over `ease`. */
  curve?: Bezier;
};

export type SegXf = {
  scale: number;
  x: number;
  y: number;
  rotation: number;
  keys?: XfKey[];
};

export type Segment = {
  id: string;
  clipId: string;
  start: number;
  end: number;
  volume: number;
  fadeIn?: number;
  fadeOut?: number;
  fx?: Fx;
  speed?: number;
  /** Variable speed ramp; when present it wins over `speed`. */
  speedKeys?: SpeedKey[];
  transition?: Transition;
  xf?: SegXf;
  /** On-device AI background removal for this clip. */
  cutout?: boolean;
  /** Portrait mode: blur the background behind the subject (0 - 100). */
  portraitBlur?: number;
  /** Shape mask (circle / rectangle / linear) with optional keyframes. */
  mask?: Mask;
  /** Blur the area inside the shape mask (0 - 100): privacy blur. */
  maskBlur?: number;
  /** Freeform pen mask: a closed polygon in percent of the output frame. */
  pen?: PenPoint[];
  /** Plays this clip backwards (audio is muted). */
  reverse?: boolean;
  /** Mirrors the picture left-to-right (selfie footage). */
  flipX?: boolean;
  /** Imported .cube LUT applied to this clip. */
  lutId?: string;
  /** LUT mix 0 - 100; missing means full strength. */
  lutStrength?: number;
  /** Segments sharing a group id select and delete together. */
  groupId?: string;
  /** Optional name shown on the compound clip bar. */
  groupName?: string;
  /** Project this run was inserted from, so it can be refreshed in place. */
  seqFrom?: string;
  /** Hand-drawn volume line inside this clip (see lib/volumeCurve). */
  volumeKeys?: VolumeKey[];
  /** J cut: this clip's sound starts this many output seconds before its picture. */
  audioLead?: number;
  /** L cut: this clip's sound runs this many output seconds past its picture. */
  audioTail?: number;
};

export type TextAnim = "none" | "fade" | "slide-up" | "slide-down" | "pop" | "typewriter";

export type TextAlign = "left" | "center" | "right";
export type KaraokeStyle = "color" | "box" | "underline" | "pop";

/** Word level timing from Whisper, local to the text overlay start. */
export type CaptionWord = { text: string; start: number; end: number };

export type TextOverlay = {
  id: string;
  text: string;
  start: number;
  duration: number;
  x: number;
  y: number;
  size: number;
  color: string;
  bold: boolean;
  font: string;
  animIn?: TextAnim;
  animOut?: TextAnim;
  animDur?: number;
  /** Outline drawn behind the glyphs. */
  strokeColor?: string;
  /** Outline width as a percentage of the font size (0 - 20). */
  strokeWidth?: number;
  /** Solid plate behind each line of text. */
  bgColor?: string;
  /** Plate opacity 0 - 100. */
  bgOpacity?: number;
  align?: TextAlign;
  /** Line height multiplier (0.8 - 2). */
  lineHeight?: number;
  /** Letter spacing as a percentage of the font size. */
  letterSpacing?: number;
  /** Drop shadow strength 0 - 100. */
  shadow?: number;
  uppercase?: boolean;
  /** Word by word highlight (karaoke captions). */
  karaoke?: boolean;
  karaokeColor?: string;
  karaokeStyle?: KaraokeStyle;
  words?: CaptionWord[];
  /** Shrink long lines automatically so captions never leave the frame. */
  autofit?: boolean;
};

export type AudioClip = {
  id: string;
  name: string;
  url: string;
  duration: number;
  /** The media is not in this browser yet; relink it from the project check. */
  offline?: boolean;
};

export type AudioItem = {
  id: string;
  audioId: string;
  start: number;
  offset: number;
  duration: number;
  volume: number;
  fadeIn?: number;
  fadeOut?: number;
  /** Hand-drawn level line for this music / voice-over item. */
  volumeKeys?: VolumeKey[];
};

export type OverlayAsset = {
  id: string;
  name: string;
  url: string;
  kind: "image" | "video";
  width: number;
  height: number;
  duration: number;
  /** The media is not in this browser yet; relink it from the project check. */
  offline?: boolean;
};

export type OverlayFit = "natural" | "cover" | "contain" | "stretch";

export type Chroma = {
  enabled: boolean;
  color: string;
  similarity: number;
  smoothness: number;
};

export type Easing = "ease" | "linear" | "ease-in" | "ease-out";

/** A point on a speed ramp: progress through the source clip and the speed. */
export type SpeedEase = "linear" | "smooth" | "in" | "out";

export type SpeedKey = { p: number; v: number; ease?: SpeedEase };

export type Keyframe = {
  t: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  ease?: Easing;
  /** Hand-made easing, which wins over `ease`. */
  curve?: Bezier;
};

export type OverlayItem = {
  id: string;
  assetId: string;
  start: number;
  offset: number;
  duration: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  row: number;
  /** How the asset is fitted inside its box. `natural` = keep its aspect. */
  fit?: OverlayFit;
  /** On-device AI background removal. */
  cutout?: boolean;
  /** Shape mask with optional keyframes. */
  mask?: Mask;
  /** Blur inside the shape mask (0 - 100). */
  maskBlur?: number;
  volume?: number;
  chroma?: Chroma;
  /** CSS / canvas blend mode, e.g. screen, multiply, overlay. */
  blend?: string;
  keys?: Keyframe[];
};

export type ClipboardData =
  | { kind: "text"; item: TextOverlay }
  | { kind: "audio"; item: AudioItem }
  | { kind: "overlay"; item: OverlayItem }
  | { kind: "segment"; item: Segment };

type Snapshot = {
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  overlays: OverlayItem[];
  adjustments: Adjustment[];
};

const MIN_SEG = 0.2;
const clampNum = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const uid = () => crypto.randomUUID();
const total = (tl: Segment[]) => tl.reduce((a, s) => a + segDur(s), 0);

function freeRow(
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

/** A freshly picked file taking the place of lost media, under the same id. */
export type RelinkPatch = {
  id: string;
  url: string;
  name?: string;
  /** True source length of the new file, in seconds. */
  duration?: number;
  width?: number;
  height?: number;
};

type EditorState = {
  clips: Clip[];
  timeline: Segment[];
  texts: TextOverlay[];
  audioClips: AudioClip[];
  audio: AudioItem[];
  overlayAssets: OverlayAsset[];
  overlays: OverlayItem[];
  adjustments: Adjustment[];
  selectedSegmentId: string | null;
  /** Extra selected clips for multi-select and groups. */
  selectedSegmentIds: string[];
  /** Segment whose pen mask is being drawn right now. */
  penEditId: string | null;
  /** Copied animation, reusable on other clips and layers. */
  animClipboard:
    | { kind: "overlay"; keys: Keyframe[]; duration: number }
    | { kind: "clip"; keys: XfKey[]; duration: number }
    | null;
  selectedTextId: string | null;
  selectedAudioId: string | null;
  selectedOverlayId: string | null;
  clipboard: ClipboardData | null;
  playhead: number;
  isPlaying: boolean;
  isRecording: boolean;
  past: Snapshot[];
  future: Snapshot[];
  addClip: (clip: Clip) => void;
  /**
   * Gives lost media its file back. Anything in the edit that the new file no
   * longer covers is trimmed or dropped in the same undo step.
   */
  applyRelink: (patch: RelinkPatch) => { dropped: number; trimmed: number };
  addToTimeline: (clipId: string) => void;
  removeClip: (id: string) => void;
  selectSegment: (id: string | null, additive?: boolean) => void;
  /** Links the current selection into one group. */
  /** Arranges the selected clip and its neighbour as a split screen. */
  applySplit: (preset: SplitPreset) => void;
  copyOverlayKeys: (id: string) => void;
  pasteOverlayKeys: (id: string) => void;
  copyClipKeys: (id: string) => void;
  pasteClipKeys: (id: string) => void;
  setPenEdit: (id: string | null) => void;
  addPenPoint: (id: string, point: PenPoint) => void;
  undoPenPoint: (id: string) => void;
  clearPen: (id: string) => void;
  groupSelected: (name?: string) => void;
  ungroupSelected: () => void;
  renameGroup: (name: string) => void;
  /** Moves a clip to another index — timeline drag and drop. */
  moveSegment: (id: string, toIndex: number) => void;
  selectText: (id: string | null) => void;
  selectAudio: (id: string | null) => void;
  selectOverlay: (id: string | null) => void;
  setPlayhead: (t: number) => void;
  setPlaying: (p: boolean) => void;
  setRecording: (r: boolean) => void;
  togglePlay: () => void;
  splitAtPlayhead: () => void;
  deleteSelected: () => void;
  beginEdit: () => void;
  trimSegment: (id: string, edge: "start" | "end", value: number) => void;
  /** Roll edit: moves the shared edge with the neighbour clip. */
  rollTrimSegment: (id: string, edge: "start" | "end", value: number) => void;
  setVolume: (id: string, volume: number) => void;
  /** Replaces the clip's volume automation (null clears it). */
  setVolumeKeys: (id: string, keys: VolumeKey[] | undefined) => void;
  /** Same volume line on every clip, in one undoable step. */
  setVolumeKeysAll: (keys: VolumeKey[] | undefined) => void;
  /** J / L cut: shifts the clip's sound against its picture (0 - 2 s each way). */
  setAudioOverlap: (id: string, patch: { lead?: number; tail?: number }) => void;
  /** J / L preset over every cut in one undoable step. */
  applyOverlapsToAll: (lead: number, tail: number) => void;
  updateSegment: (id: string, patch: Partial<Omit<Segment, "id" | "clipId">>) => void;
  /** Multicam: repoints a segment at another angle and its source range. */
  switchSegmentClip: (id: string, clipId: string, start: number, end: number) => void;
  toggleCutout: (id: string) => void;
  setFx: (id: string, patch: Partial<Fx>) => void;
  addAdjustment: (opts?: { start?: number; duration?: number; fx?: Fx }) => void;
  updateAdjustment: (
    id: string,
    patch: Partial<Omit<Adjustment, "id" | "fx">> & { fx?: Partial<Fx> }
  ) => void;
  removeAdjustment: (id: string) => void;
  setAllFx: (patch: Partial<Fx>) => void;
  setSpeed: (id: string, speed: number) => void;
  setSpeedKeys: (id: string, keys: SpeedKey[] | undefined) => void;
  /** Pause ramps for many clips at once — one undoable step. */
  speedRamps: (pairs: { id: string; keys: SpeedKey[] }[]) => void;
  cutAtTimes: (times: number[]) => void;
  /** Removes output ranges from every track and closes the gaps. */
  deleteRanges: (ranges: TimeRange[]) => void;
  setTransition: (id: string, tr: Transition | undefined) => void;
  /** Mirrors the clip's picture without touching its camera move. */
  toggleFlip: (id: string) => void;
  setXf: (
    id: string,
    patch: Partial<Pick<SegXf, "scale" | "x" | "y" | "rotation">>
  ) => void;
  addXfKey: (id: string) => void;
  removeXfKey: (id: string, index: number) => void;
  clearXfKeys: (id: string) => void;
  setXfKeys: (id: string, keys: XfKey[]) => void;
  /** Camera moves for many clips at once (punch every cut) — one undo step. */
  applyXfPlan: (pairs: { id: string; keys: XfKey[] }[]) => void;
  setXfEase: (id: string, index: number, ease: Easing) => void;
  /** Hand-made easing for one camera keyframe (null clears it). */
  setXfCurve: (id: string, index: number, curve: Bezier | null) => void;
  resetXf: (id: string) => void;
  addText: () => void;
  addCaptions: (items: Omit<TextOverlay, "id">[]) => void;
  /** Replaces each overlay's text with the translated line, keeping timings. */
  translateOverlayTexts: (lines: string[]) => void;
  updateText: (id: string, patch: Partial<Omit<TextOverlay, "id">>) => void;
  updateAllText: (patch: Partial<Omit<TextOverlay, "id">>) => void;
  addAudio: (clip: AudioClip, opts?: { start?: number; fit?: boolean }) => void;
  updateAudio: (id: string, patch: Partial<Omit<AudioItem, "id">>) => void;
  addOverlay: (asset: OverlayAsset, opts?: { fullFrame?: boolean }) => void;
  /** Lays auto B-roll cutaways (and any media they brought with them) down. */
  addBroll: (items: OverlayItem[], assets: OverlayAsset[]) => void;
  moveOverlayOrder: (id: string, dir: -1 | 1) => void;
  updateOverlay: (id: string, patch: Partial<Omit<OverlayItem, "id">>) => void;
  addKeyframe: (id: string) => void;
  removeKeyframe: (id: string, index: number) => void;
  clearKeyframes: (id: string) => void;
  setKeyframes: (id: string, keys: Keyframe[]) => void;
  setKeyEase: (id: string, index: number, ease: Easing) => void;
  /** Hand-made easing for one overlay keyframe (null clears it). */
  setKeyCurve: (id: string, index: number, curve: Bezier | null) => void;
  setAllTextAnim: (
    patch: Partial<Pick<TextOverlay, "animIn" | "animOut" | "animDur">>
  ) => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  duplicateSelected: () => void;
  replaceTimeline: (timeline: Segment[]) => void;
  /** Appends a copied sequence (clips + segments) as one undoable step. */
  insertSequence: (clips: Clip[], segments: Segment[]) => void;
  /**
   * Swaps a linked sequence for a freshly read run, in the same place and as
   * one undo step. Clips that only served the old run go with it.
   */
  applySequenceRun: (opts: {
    groupId: string;
    segments: Segment[];
    clips: Clip[];
  }) => { removed: number; added: number; dropped: number };
  /** Nudges cuts into the nearest pause (see lib/cutSnap). */
  snapCuts: (moves: { from: number; to: number }[]) => void;
  /** Retimes the edit (or the picked clips) to a target length, one undo step. */
  fitToLength: (target: number) => { ok: boolean; speed?: number; duration?: number };
  undo: () => void;
  redo: () => void;
  /** Jumps to a point in the undo stack (0 = oldest step, past.length = now). */
  travelTo: (index: number) => void;
};

/** Tells the viewer why an edit did nothing, in their language. */
const refuseLocked = (kind: "video" | "music" | "text") => {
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
};

const snap = (s: EditorState): Snapshot => ({
  timeline: s.timeline,
  texts: s.texts,
  audio: s.audio,
  overlays: s.overlays,
  adjustments: s.adjustments,
});

const withHistory = (s: EditorState) => ({
  past: [...s.past.slice(-49), snap(s)],
  future: [] as Snapshot[],
});

const restore = (s: EditorState, p: Snapshot) => ({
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
});

const noSel = {
  selectedSegmentId: null,
  selectedSegmentIds: [] as string[],
  penEditId: null,
  animClipboard: null,
  selectedTextId: null,
  selectedAudioId: null,
  selectedOverlayId: null,
};

function sliceTimeline(timeline: Segment[], cuts: number[]): Segment[] {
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

export const useEditorStore = create<EditorState>((set, get) => ({
  clips: [],
  timeline: [],
  texts: [],
  audioClips: [],
  audio: [],
  overlayAssets: [],
  overlays: [],
  adjustments: [],
  ...noSel,
  clipboard: null,
  playhead: 0,
  isPlaying: false,
  isRecording: false,
  past: [],
  future: [],

  addClip: (clip) =>
    set((s) => ({
      ...withHistory(s),
      clips: [...s.clips, clip],
      timeline: [
        ...s.timeline,
        { id: uid(), clipId: clip.id, start: 0, end: clip.duration, volume: 1 },
      ],
    })),

  applyRelink: (patch) => {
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
        // A still has no source length, so nothing about the edit has to change.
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

  addToTimeline: (clipId) =>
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

  removeClip: (id) =>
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

  selectSegment: (id, additive) =>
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

  groupSelected: (name) =>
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

  renameGroup: (name) =>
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

  moveSegment: (id, toIndex) =>
    set((s) => {
      if (useProjectStore.getState().locks.video) return refuseLocked("video");
      const from = s.timeline.findIndex((x) => x.id === id);
      if (from < 0) return {};
      const to = Math.max(0, Math.min(s.timeline.length - 1, toIndex));
      if (from === to) return {};
      const timeline = [...s.timeline];
      const [moved] = timeline.splice(from, 1);
      timeline.splice(to, 0, moved);
      return { ...withHistory(s), timeline };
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
  selectText: (id) => set({ ...noSel, selectedTextId: id }),
  selectAudio: (id) => set({ ...noSel, selectedAudioId: id }),
  selectOverlay: (id) => set({ ...noSel, selectedOverlayId: id }),
  setPlayhead: (t) => set({ playhead: t }),
  setPlaying: (p) => set({ isPlaying: p }),
  setRecording: (r) => set({ isRecording: r }),

  togglePlay: () =>
    set((s) => {
      const t = total(s.timeline);
      if (t === 0) return {};
      if (s.isPlaying) return { isPlaying: false };
      return {
        isPlaying: true,
        playhead: s.playhead >= t - 0.05 ? 0 : s.playhead,
      };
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

  rollTrimSegment: (id, edge, value) => {
    if (useProjectStore.getState().locks.video) {
      refuseLocked("video");
      return;
    }
    set((s) => ({ timeline: rollEdit(s.timeline, id, edge, value) }));
  },

  trimSegment: (id, edge, value) =>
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
      // A drawn volume line stays where it was drawn, even after a trim.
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

  setAudioOverlap: (id, patch) =>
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
  applyOverlapsToAll: (lead, tail) =>
    set((s) => ({
      ...withHistory(s),
      timeline: applyEverywhere(s.timeline, lead, tail),
    })),

  setVolumeKeys: (id, keys) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, volumeKeys: normalizeVolumeKeys(keys) } : x
      ),
    })),
  setVolumeKeysAll: (keys) =>
    set((s) => {
      const clean = normalizeVolumeKeys(keys);
      return {
        ...withHistory(s),
        timeline: s.timeline.map((x) => ({ ...x, volumeKeys: clean })),
      };
    }),
  setVolume: (id, volume) =>
    set((s) => ({
      timeline: s.timeline.map((x) => (x.id === id ? { ...x, volume } : x)),
    })),

  toggleCutout: (id) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, cutout: !x.cutout } : x
      ),
    })),

  switchSegmentClip: (id, clipId, start, end) =>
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

  updateSegment: (id, patch) =>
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

  setAllFx: (patch) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) => ({
        ...x,
        fx: { ...DEFAULT_FX, ...x.fx, ...patch },
      })),
    })),

  setSpeed: (id, speed) =>
    set((s) => {
      const timeline = s.timeline.map((x) => {
        if (x.id !== id) return x;
        const keys = normalizeKeys(x.speedKeys);
        if (!keys) return { ...x, speed };
        // Keep the shape of the ramp but change its overall tempo.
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

  cutAtTimes: (times) =>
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

  deleteRanges: (ranges) =>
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

  setSpeedKeys: (id, keys) =>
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

  speedRamps: (pairs) =>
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

  applyXfPlan: (pairs) =>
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

  toggleFlip: (id) =>
    set((s) => {
      if (useProjectStore.getState().locks.video) return refuseLocked("video");
      const timeline = s.timeline.map((x) =>
        x.id === id ? { ...x, flipX: !x.flipX } : x
      );
      return { ...withHistory(s), timeline };
    }),

  setTransition: (id, tr) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, transition: tr } : x
      ),
    })),

  setXf: (id, patch) =>
    set((s) => ({
      timeline: s.timeline.map((x) => {
        if (x.id !== id) return x;
        const base: SegXf = { ...DEFAULT_XF, ...x.xf };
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

  addXfKey: (id) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) => {
        if (x.id !== id) return x;
        const base: SegXf = { ...DEFAULT_XF, ...x.xf };
        const start = segStartOf(s.timeline, id);
        const dur = segDur(x);
        const local = Math.min(Math.max(0, s.playhead - start), dur);
        const keys = [...(base.keys ?? [])];
        if (keys.some((k) => Math.abs(k.t - local) < 0.05)) return x;
        keys.push({ t: local, ...resolveXf(base, local), ease: "ease" });
        keys.sort((a, b) => a.t - b.t);
        return { ...x, xf: { ...base, keys } };
      }),
    })),

  removeXfKey: (id, index) =>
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

  clearXfKeys: (id) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) => {
        if (x.id !== id || !x.xf?.keys) return x;
        const start = segStartOf(s.timeline, id);
        const dur = segDur(x);
        const local = Math.min(Math.max(0, s.playhead - start), dur);
        return { ...x, xf: resolveXf(x.xf, local) };
      }),
    })),

  setXfKeys: (id, keys) =>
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

  setXfEase: (id, index, ease) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id && x.xf?.keys
          ? {
              ...x,
              xf: {
                ...x.xf,
                keys: x.xf.keys.map((k, i) => (i === index ? { ...k, ease } : k)),
              },
            }
          : x
      ),
    })),

  setXfCurve: (id, index, curve) =>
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

  resetXf: (id) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) => (x.id === id ? { ...x, xf: undefined } : x)),
    })),

  setFx: (id, patch) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, fx: { ...DEFAULT_FX, ...x.fx, ...patch } } : x
      ),
    })),

  applySplit: (preset) =>
    set((s) => {
      const idx = s.timeline.findIndex((x) => x.id === s.selectedSegmentId);
      if (idx < 0) return {};
      // The partner is the topmost overlay on screen right now, else the last one.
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
                fit: "cover" as const,
                keys: undefined,
              }
            : o
        ),
      };
    }),

  copyOverlayKeys: (id) =>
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

  pasteOverlayKeys: (id) =>
    set((s) => {
      const clip = s.animClipboard;
      const o = s.overlays.find((x) => x.id === id);
      if (!clip || clip.kind !== "overlay" || !o) return {};
      const keys: Keyframe[] = rescaleKeys(clip.keys, clip.duration, o.duration);
      return {
        ...withHistory(s),
        overlays: s.overlays.map((x) => (x.id === id ? { ...x, keys } : x)),
      };
    }),

  copyClipKeys: (id) =>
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

  pasteClipKeys: (id) =>
    set((s) => {
      const clip = s.animClipboard;
      const seg = s.timeline.find((x) => x.id === id);
      if (!clip || clip.kind !== "clip" || !seg) return {};
      const keys: XfKey[] = rescaleKeys(clip.keys, clip.duration, segDur(seg));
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

  setPenEdit: (id) => set({ penEditId: id }),

  addPenPoint: (id, point) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id
          ? { ...x, pen: [...(x.pen ?? []), normalizePoint(point)] }
          : x
      ),
    })),

  undoPenPoint: (id) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id && x.pen?.length
          ? { ...x, pen: x.pen.slice(0, -1) }
          : x
      ),
    })),

  clearPen: (id) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, pen: undefined } : x
      ),
      penEditId: s.penEditId === id ? null : s.penEditId,
    })),

  addAdjustment: (opts) =>
    set((s) => {
      const at = Math.max(0, opts?.start ?? s.playhead);
      const room = Math.max(MIN_SEG, total(s.timeline) - at);
      const duration = Math.min(room, Math.max(MIN_SEG, opts?.duration ?? 3));
      const layer: Adjustment = {
        id: uid(),
        name: "Adjustment",
        start: at,
        duration,
        fx: { ...DEFAULT_FX, ...(opts?.fx ?? {}) },
      };
      return {
        ...withHistory(s),
        adjustments: [...s.adjustments, layer],
      };
    }),

  updateAdjustment: (id, patch) =>
    set((s) => ({
      adjustments: s.adjustments.map((a) => {
        if (a.id !== id) return a;
        const next: Adjustment = {
          ...a,
          ...patch,
          fx: patch.fx ? { ...a.fx, ...patch.fx } : a.fx,
        };
        const room = Math.max(0, total(s.timeline) - Math.max(0, next.start));
        next.start = Math.max(0, next.start);
        next.duration = clampNum(next.duration, MIN_SEG, Math.max(MIN_SEG, room));
        return next;
      }),
    })),

  removeAdjustment: (id) =>
    set((s) => ({
      ...withHistory(s),
      adjustments: s.adjustments.filter((a) => a.id !== id),
    })),


  addText: () =>
    set((s) => {
      const t = total(s.timeline);
      if (t === 0) return {};
      const start = Math.min(s.playhead, Math.max(0, t - 0.5));
      const duration = Math.max(0.5, Math.min(3, t - start));
      const item: TextOverlay = {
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

  addCaptions: (items) =>
    set((s) => ({
      ...withHistory(s),
      texts: [...s.texts, ...items.map((it) => ({ ...it, id: uid() }))],
    })),

  translateOverlayTexts: (lines) =>
    set((s) => ({
      ...withHistory(s),
      texts: s.texts.map((t, i) =>
        typeof lines[i] === "string" && lines[i].trim()
          ? { ...t, text: lines[i] }
          : t
      ),
    })),

  updateText: (id, patch) =>
    set((s) => ({
      texts: s.texts.map((x) => {
        if (x.id !== id) return x;
        const next = { ...x, ...patch };
        next.start = Math.max(0, next.start);
        next.duration = Math.max(MIN_SEG, next.duration);
        next.size = clampNum(next.size, 1, 40);
        next.x = clampNum(next.x, 0, 100);
        next.y = clampNum(next.y, 0, 100);
        if (next.strokeWidth !== undefined) {
          next.strokeWidth = clampNum(next.strokeWidth, 0, 20);
        }
        if (next.bgOpacity !== undefined) {
          next.bgOpacity = clampNum(next.bgOpacity, 0, 100);
        }
        if (next.lineHeight !== undefined) {
          next.lineHeight = clampNum(next.lineHeight, 0.8, 2);
        }
        if (next.letterSpacing !== undefined) {
          next.letterSpacing = clampNum(next.letterSpacing, 0, 30);
        }
        if (next.shadow !== undefined) {
          next.shadow = clampNum(next.shadow, 0, 100);
        }
        return next;
      }),
    })),

  addAudio: (clip, opts) =>
    set((s) => {
      const t = total(s.timeline);
      const start = Math.max(0, opts?.start ?? s.playhead);
      const room = t - start;
      const fit = opts?.fit ?? true;
      const duration =
        fit && room > 0.5 ? Math.min(clip.duration, room) : clip.duration;
      const item: AudioItem = {
        id: uid(),
        audioId: clip.id,
        start,
        offset: 0,
        duration,
        volume: 1,
      };
      return {
        ...withHistory(s),
        audioClips: [...s.audioClips, clip],
        audio: [...s.audio, item],
        ...noSel,
        selectedAudioId: item.id,
      };
    }),

  updateAudio: (id, patch) =>
    set((s) => ({
      audio: s.audio.map((x) => {
        if (x.id !== id) return x;
        const clip = s.audioClips.find((c) => c.id === x.audioId);
        const next = { ...x, ...patch };
        next.start = Math.max(0, next.start);
        const maxDur = clip
          ? Math.max(MIN_SEG, clip.duration - next.offset)
          : next.duration;
        next.duration = Math.min(Math.max(MIN_SEG, next.duration), maxDur);
        const half = Math.max(0, next.duration / 2);
        next.fadeIn = clampNum(next.fadeIn ?? 0, 0, half);
        next.fadeOut = clampNum(next.fadeOut ?? 0, 0, half);
        return next;
      }),
    })),

  moveOverlayOrder: (id, dir) =>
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

  updateOverlay: (id, patch) =>
    set((s) => ({
      overlays: s.overlays.map((x) => {
        if (x.id !== id) return x;
        const animKeys = ["x", "y", "scale", "rotation", "opacity"] as const;
        const animPatch: Partial<Pose> = {};
        const rest: Partial<Omit<OverlayItem, "id">> = { ...patch };
        for (const k of animKeys) {
          if (patch[k] !== undefined) {
            animPatch[k] = patch[k];
            delete rest[k];
          }
        }
        let n: OverlayItem = { ...x, ...rest };
        const hasAnim = Object.keys(animPatch).length > 0;
        if (hasAnim && x.keys && x.keys.length > 0) {
          const local = Math.min(Math.max(0, s.playhead - x.start), x.duration);
          const merged = { ...resolveOverlay(x, local), ...animPatch };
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

  addKeyframe: (id) =>
    set((s) => ({
      ...withHistory(s),
      overlays: s.overlays.map((x) => {
        if (x.id !== id) return x;
        const local = Math.min(Math.max(0, s.playhead - x.start), x.duration);
        const keys = [...(x.keys ?? [])];
        if (keys.some((k) => Math.abs(k.t - local) < 0.05)) return x;
        keys.push({ t: local, ...resolveOverlay(x, local), ease: "ease" });
        keys.sort((a, b) => a.t - b.t);
        return { ...x, keys };
      }),
    })),

  removeKeyframe: (id, index) =>
    set((s) => ({
      ...withHistory(s),
      overlays: s.overlays.map((x) => {
        if (x.id !== id || !x.keys) return x;
        const keys = x.keys.filter((_, i) => i !== index);
        if (keys.length === 0) {
          const k = x.keys[index];
          return {
            ...x,
            ...(k
              ? {
                  x: k.x,
                  y: k.y,
                  scale: k.scale,
                  rotation: k.rotation,
                  opacity: k.opacity,
                }
              : {}),
            keys: undefined,
          };
        }
        return { ...x, keys };
      }),
    })),

  clearKeyframes: (id) =>
    set((s) => ({
      ...withHistory(s),
      overlays: s.overlays.map((x) => {
        if (x.id !== id || !x.keys) return x;
        const local = Math.min(Math.max(0, s.playhead - x.start), x.duration);
        return { ...x, ...resolveOverlay(x, local), keys: undefined };
      }),
    })),

  setKeyframes: (id, keys) =>
    set((s) => ({
      ...withHistory(s),
      overlays: s.overlays.map((x) =>
        x.id === id ? { ...x, keys: keys.length ? keys : undefined } : x
      ),
    })),

  setKeyEase: (id, index, ease) =>
    set((s) => ({
      overlays: s.overlays.map((x) =>
        x.id === id && x.keys
          ? { ...x, keys: x.keys.map((k, i) => (i === index ? { ...k, ease } : k)) }
          : x
      ),
    })),

  setKeyCurve: (id, index, curve) =>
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

  setAllTextAnim: (patch) =>
    set((s) => ({
      ...withHistory(s),
      texts: s.texts.map((t) => ({ ...t, ...patch })),
    })),

  updateAllText: (patch) =>
    set((s) => ({
      ...withHistory(s),
      texts: s.texts.map((t) => ({ ...t, ...patch })),
    })),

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
      return {};
    }),

  pasteClipboard: () =>
    set((s) => {
      const cb = s.clipboard;
      if (!cb) return {};
      const totalNow = total(s.timeline);
      if (cb.kind === "text") {
        const start = Math.max(0, Math.min(s.playhead, Math.max(0, totalNow - 0.2)));
        const duration = Math.max(
          MIN_SEG,
          Math.min(cb.item.duration, Math.max(MIN_SEG, totalNow - start))
        );
        const item: TextOverlay = { ...cb.item, id: uid(), start, duration };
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
        const item: AudioItem = {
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
        const item: OverlayItem = {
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
        const item: TextOverlay = { ...text, id: uid(), start };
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
        const item: AudioItem = {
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
        const item: OverlayItem = {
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
      // Multi-selection duplicates as one block, right after the last pick.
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

  fitToLength: (target) => {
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

  snapCuts: (moves) =>
    set((s) => ({
      ...withHistory(s),
      timeline: applySnaps(s.timeline, s.clips, moves),
    })),

  insertSequence: (clips, segments) =>
    set((s) => ({
      ...withHistory(s),
      clips: [...s.clips, ...clips],
      timeline: [...s.timeline, ...segments],
      selectedSegmentId: segments[0]?.id ?? s.selectedSegmentId,
      playhead: s.playhead,
    })),

  applySequenceRun: (opts) => {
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

  replaceTimeline: (timeline) =>
    set((s) => ({
      ...withHistory(s),
      timeline,
      ...noSel,
      playhead: Math.min(s.playhead, total(timeline)),
    })),

  addOverlay: (asset, opts) =>
    set((s) => {
      const t = total(s.timeline);
      const start = Math.min(s.playhead, Math.max(0, t - 0.5));
      const duration = Math.max(0.5, Math.min(3, t - start));
      const full = opts?.fullFrame ?? false;
      const item: OverlayItem = {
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
        fit: full ? "cover" : undefined,
        rotation: 0,
        opacity: 1,
        row: freeRow(
          s.overlays,
          start,
          full ? Math.max(0.5, Math.min(asset.duration, t - start)) : duration,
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

  addBroll: (items, assets) =>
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

  travelTo: (index) => {
    const target = Math.max(0, Math.min(index, get().past.length));
    let diff = get().past.length - target;
    while (diff > 0) {
      get().undo();
      diff--;
    }
    while (diff < 0) {
      get().redo();
      diff++;
    }
  },

  undo: () =>
    set((s) => {
      if (s.past.length === 0) return {};
      const prev = s.past[s.past.length - 1];
      return {
        past: s.past.slice(0, -1),
        future: [snap(s), ...s.future],
        ...restore(s, prev),
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return {};
      const next = s.future[0];
      return {
        past: [...s.past, snap(s)],
        future: s.future.slice(1),
        ...restore(s, next),
      };
    }),
}));