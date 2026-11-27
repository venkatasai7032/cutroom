import { create } from "zustand";
import { resolveOverlay, type Pose } from "../lib/animation";
import { DEFAULT_XF, resolveXf, segStartOf, splitXf } from "../lib/xform";
import type { SpeedRamp } from "../lib/speedramp";
import type { MaskShape } from "../lib/mask";
import { resolveFxAt, splitFxKeys, type FxKey } from "../lib/fxkeys";
import type { AudioFx } from "../lib/audioFx";

export type Clip = {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  duration: number;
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

export type TransitionType =
  | "fade"
  | "dip-black"
  | "slide-left"
  | "slide-right"
  | "zoom-in"
  | "zoom-out"
  | "wipe-right"
  | "wipe-left"
  | "wipe-up"
  | "iris"
  | "flash";

export type Transition = { type: TransitionType; duration: number };

export type XfKey = {
  t: number;
  scale: number;
  x: number;
  y: number;
  rotation: number;
  ease?: Easing;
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
  fx?: Fx;
  speed?: number;
  transition?: Transition;
  xf?: SegXf;
  /** Audio fade in seconds (applied to this segment's audio). */
  fadeIn?: number;
  fadeOut?: number;
  /** Speed ramp curve over the whole segment (mean-normalized; source range is always fully consumed). */
  speedRamp?: SpeedRamp;
  /** Shape mask — region normalized to the output frame. */
  mask?: MaskShape;
  /** Keyframed grade automation over the segment's local time. */
  fxKeys?: FxKey[];
  /** FX rack for this segment's audio: EQ / compressor / reverb / pitch. */
  audioFx?: AudioFx;
  /** Slow-mo interpolation: undefined = frame (nearest), "blend" = temporal
   *  frame blending, "flow" = block-matching motion-compensated interpolation
   *  (export). */
  slomo?: "blend" | "flow";
};

export type TextAnim =
  | "none"
  | "fade"
  | "slide-up"
  | "slide-down"
  | "pop"
  | "typewriter"
  | "slam"
  | "flicker";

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
  /** Outline width in px (preview) / canvas line width units (export). 0 = off. */
  strokeWidth?: number;
  strokeColor?: string;
  /** Caption card background colour. Empty/undefined = transparent. */
  bg?: string;
  /** Word-level timings relative to `start` (from Whisper word timestamps). */
  words?: { text: string; offset: number; duration: number }[];
  /** Render a word-by-word karaoke highlight sweep. */
  karaoke?: boolean;
};

export type TimelineMarker = { id: string; t: number; label: string };

export type AudioClip = {
  id: string;
  name: string;
  url: string;
  duration: number;
};

export type AudioItem = {
  id: string;
  audioId: string;
  start: number;
  offset: number;
  duration: number;
  volume: number;
  /** Fade in/out in seconds. */
  fadeIn?: number;
  fadeOut?: number;
  /** Volume automation over the item's local seconds (multiplier). */
  volumeKeys?: { t: number; gain: number }[];
  /** FX rack: EQ / compressor / reverb / tape-style pitch. */
  fx?: AudioFx;
};

export type OverlayAsset = {
  id: string;
  name: string;
  url: string;
  kind: "image" | "video";
  width: number;
  height: number;
  duration: number;
};

export type Chroma = {
  enabled: boolean;
  color: string;
  similarity: number;
  smoothness: number;
};

export type Easing = "ease" | "linear";

export type Keyframe = {
  t: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  ease?: Easing;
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
  volume?: number;
  chroma?: Chroma;
  keys?: Keyframe[];
  /** Full-frame cover hold (used by "Freeze frame"). Ignores x/y/scale/rotation. */
  cover?: boolean;
  /** On-device AI person cutout (MediaPipe SelfieSegmentation) for this overlay. */
  bgRemove?: { enabled: boolean };
  /** Blend mode for V2-style layering (CSS mix-blend-mode / canvas composite). */
  blend?: string;
  /** Mute overlay video audio in preview and export. */
  muted?: boolean;
  /** Adjustment-layer payload — present ⇒ overlay renders nothing and grades
   *  the base video track instead (CapCut-style adjustment layer). */
  fx?: Fx;
  /** Shape mask — region normalized to the overlay's bounding box. */
  mask?: MaskShape;
};

type Snapshot = {
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  overlays: OverlayItem[];
  clips: Clip[];
  audioClips: AudioClip[];
  overlayAssets: OverlayAsset[];
};

const MIN_SEG = 0.2;
const uid = () => crypto.randomUUID();
const total = (tl: Segment[]) =>
  tl.reduce((a, s) => a + (s.end - s.start) / (s.speed ?? 1), 0);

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

type EditorState = {
  clips: Clip[];
  timeline: Segment[];
  texts: TextOverlay[];
  audioClips: AudioClip[];
  audio: AudioItem[];
  overlayAssets: OverlayAsset[];
  overlays: OverlayItem[];
  markers: TimelineMarker[];
  /** Export range (null = whole timeline). Session-only, not persisted. */
  inPoint: number | null;
  outPoint: number | null;
  /** Session-only shuttle rate for J/K/L (1 = normal, negative = reverse). */
  playRate: number;
  selectedSegmentId: string | null;
  selectedTextId: string | null;
  selectedAudioId: string | null;
  selectedOverlayId: string | null;
  playhead: number;
  isPlaying: boolean;
  isRecording: boolean;
  /** When true, music/video audio ducks while a voiceover is active. */
  duck: boolean;
  /** When true, exported voiceover audio is spectral-subtraction denoised. */
  denoise: boolean;
  /** Master output gain 0..1. */
  master: number;
  /** Magnet: snap drags/scrub to edges. */
  magnet: boolean;
  /** Detected beat positions (seconds) in timeline time — session-only. */
  beatPoints: number[];
  /** When true, detected beats act as snap targets. */
  beatSnap: boolean;
  past: Snapshot[];
  future: Snapshot[];
  addClip: (clip: Clip) => void;
  addToTimeline: (clipId: string) => void;
  removeClip: (id: string) => void;
  selectSegment: (id: string | null) => void;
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
  setVolume: (id: string, volume: number) => void;
  setFx: (id: string, patch: Partial<Fx>) => void;
  setSpeed: (id: string, speed: number) => void;
  setMask: (id: string, mask: MaskShape | undefined) => void;
  setAudioFx: (id: string, fx: AudioFx | undefined) => void;
  setSlomo: (id: string, slomo: "blend" | "flow" | undefined) => void;
  addFxKey: (id: string) => void;
  removeFxKey: (id: string, index: number) => void;
  clearFxKeys: (id: string) => void;
  setFxKeyEase: (id: string, index: number, ease: Easing) => void;
  setTransition: (id: string, tr: Transition | undefined) => void;
  setXf: (
    id: string,
    patch: Partial<Pick<SegXf, "scale" | "x" | "y" | "rotation">>
  ) => void;
  addXfKey: (id: string) => void;
  removeXfKey: (id: string, index: number) => void;
  clearXfKeys: (id: string) => void;
  setXfKeys: (id: string, keys: XfKey[]) => void;
  setXfEase: (id: string, index: number, ease: Easing) => void;
  resetXf: (id: string) => void;
  addText: () => void;
  addCaptions: (items: Omit<TextOverlay, "id">[]) => void;
  updateText: (id: string, patch: Partial<Omit<TextOverlay, "id">>) => void;
  addAudio: (clip: AudioClip, opts?: { start?: number; fit?: boolean }) => void;
  updateAudio: (id: string, patch: Partial<Omit<AudioItem, "id">>) => void;
  setGainKeys: (id: string, keys: { t: number; gain: number }[]) => void;
  addOverlay: (asset: OverlayAsset) => void;
  /** Create a full-frame cover overlay (freeze frame) starting at `start` for `duration`. */
  addCoverOverlay: (asset: OverlayAsset, start: number, duration: number) => void;
  /** Create an empty adjustment layer at the playhead (grades the base video). */
  addAdjustmentLayer: () => void;
  updateOverlay: (id: string, patch: Partial<Omit<OverlayItem, "id">>) => void;
  addKeyframe: (id: string) => void;
  removeKeyframe: (id: string, index: number) => void;
  clearKeyframes: (id: string) => void;
  setKeyframes: (id: string, keys: Keyframe[]) => void;
  setKeyEase: (id: string, index: number, ease: Easing) => void;
  setAllTextAnim: (
    patch: Partial<Pick<TextOverlay, "animIn" | "animOut" | "animDur">>
  ) => void;
  /** Replace text content for many texts at once (one undo step). Drops word timings. */
  setManyTexts: (items: { id: string; text: string }[]) => void;
  setAllTextStyle: (
    patch: Partial<
      Pick<
        TextOverlay,
        "strokeWidth" | "strokeColor" | "bg" | "color" | "bold"
      >
    >
  ) => void;
  setSegFade: (
    id: string,
    patch: Partial<Pick<Segment, "fadeIn" | "fadeOut">>
  ) => void;
  setSpeedRamp: (id: string, ramp: SpeedRamp | undefined) => void;
  setDuck: (on: boolean) => void;
  setDenoise: (on: boolean) => void;
  setMaster: (v: number) => void;
  setMagnet: (on: boolean) => void;
  /** Add a marker at the playhead (notes stay out of undo history). */
  addMarker: (label?: string) => void;
  removeMarker: (id: string) => void;
  setInPoint: () => void;
  setOutPoint: () => void;
  clearInOut: () => void;
  setPlayRate: (rate: number) => void;
  setBeatPoints: (points: number[]) => void;
  setBeatSnap: (on: boolean) => void;
  splitAtTimes: (times: number[]) => void;
  /**
   * Delete silent ranges (in clip-source seconds) from an audio item.
   * The item is rebuilt over the remaining speech regions and everything
   * after it ripples left. One history entry.
   */
  removeSilences: (id: string, cuts: { start: number; end: number }[]) => void;
  duplicateSelected: () => void;
  applyTemplate: (t: {
    texts: Omit<TextOverlay, "id">[];
    look?: Partial<Fx>;
    captionStyle?: Partial<Omit<TextOverlay, "id">>;
    transition?: TransitionType;
  }) => void;
  undo: () => void;
  redo: () => void;
};

const snap = (s: EditorState): Snapshot => ({
  timeline: s.timeline,
  texts: s.texts,
  audio: s.audio,
  overlays: s.overlays,
  clips: s.clips,
  audioClips: s.audioClips,
  overlayAssets: s.overlayAssets,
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
  clips: p.clips,
  audioClips: p.audioClips,
  overlayAssets: p.overlayAssets,
  selectedSegmentId: p.timeline.some((x) => x.id === s.selectedSegmentId)
    ? s.selectedSegmentId
    : null,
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
  selectedTextId: null,
  selectedAudioId: null,
  selectedOverlayId: null,
};

export const useEditorStore = create<EditorState>((set) => ({
  clips: [],
  timeline: [],
  texts: [],
  audioClips: [],
  audio: [],
  overlayAssets: [],
  overlays: [],
  markers: [],
  inPoint: null,
  outPoint: null,
  playRate: 1,
  ...noSel,
  playhead: 0,
  isPlaying: false,
  isRecording: false,
  duck: false,
  denoise: false,
  master: 1,
  magnet: true,
  beatPoints: [],
  beatSnap: false,
  past: [],
  future: [],

  addClip: (clip) =>
    set((s) => {
      // Guard the timeline against zero/NaN-duration media: such a segment
      // would collapse layout and wedge the exporter's seek loop.
      const duration =
        Number.isFinite(clip.duration) && clip.duration > 0
          ? clip.duration
          : MIN_SEG;
      const safe = { ...clip, duration };
      return {
        ...withHistory(s),
        clips: [...s.clips, safe],
        timeline: [
          ...s.timeline,
          { id: uid(), clipId: safe.id, start: 0, end: duration, volume: 1 },
        ],
      };
    }),

  addToTimeline: (clipId) =>
    set((s) => {
      const clip = s.clips.find((c) => c.id === clipId);
      if (!clip) return {};
      const duration =
        Number.isFinite(clip.duration) && clip.duration > 0
          ? clip.duration
          : MIN_SEG;
      return {
        ...withHistory(s),
        timeline: [
          ...s.timeline,
          { id: uid(), clipId, start: 0, end: duration, volume: 1 },
        ],
      };
    }),

  removeClip: (id) =>
    set((s) => {
      // Keep the blob URL and the undo history: the deletion is undoable,
      // and IndexedDB GC (persist.ts) retains blobs referenced in history.
      if (!s.clips.some((c) => c.id === id)) return {};
      const timeline = s.timeline.filter((seg) => seg.clipId !== id);
      const t = total(timeline);
      return {
        ...withHistory(s),
        clips: s.clips.filter((c) => c.id !== id),
        timeline,
        selectedSegmentId: timeline.some((x) => x.id === s.selectedSegmentId)
          ? s.selectedSegmentId
          : null,
        playhead: Math.min(s.playhead, t),
        isPlaying: t === 0 ? false : s.isPlaying,
      };
    }),

  selectSegment: (id) => set({ ...noSel, selectedSegmentId: id }),
  selectText: (id) => set({ ...noSel, selectedTextId: id }),
  selectAudio: (id) => set({ ...noSel, selectedAudioId: id }),
  selectOverlay: (id) => set({ ...noSel, selectedOverlayId: id }),
  setPlayhead: (t) => set({ playhead: t }),
  setPlaying: (p) =>
    set(p ? { isPlaying: true } : { isPlaying: false, playRate: 1 }),
  setRecording: (r) => set({ isRecording: r }),

  togglePlay: () =>
    set((s) => {
      const t = total(s.timeline);
      if (t === 0) return {};
      if (s.isPlaying) return { isPlaying: false, playRate: 1 };
      return {
        isPlaying: true,
        playhead: s.playhead >= t - 0.05 ? 0 : s.playhead,
      };
    }),

  splitAtPlayhead: () =>
    set((s) => {
      let acc = 0;
      for (let i = 0; i < s.timeline.length; i++) {
        const seg = s.timeline[i];
        const sp = seg.speed ?? 1;
        const dur = (seg.end - seg.start) / sp;
        if (s.playhead > acc + 0.05 && s.playhead < acc + dur - 0.05) {
          const cut = seg.start + (s.playhead - acc) * sp;
          const cutLocal = s.playhead - acc;
          const [xfL, xfR] = splitXf(seg.xf, cutLocal);
          const [fxL, fxR] = splitFxKeys(seg.fxKeys, cutLocal, seg.fx);
          const left = { ...seg, id: uid(), end: cut, xf: xfL, fxKeys: fxL };
          const right = { ...seg, id: uid(), start: cut, transition: undefined, xf: xfR, fxKeys: fxR };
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
      if (!s.selectedSegmentId) return {};
      const timeline = s.timeline.filter((x) => x.id !== s.selectedSegmentId);
      return {
        ...withHistory(s),
        timeline,
        selectedSegmentId: null,
        playhead: Math.min(s.playhead, total(timeline)),
      };
    }),

  beginEdit: () => set((s) => withHistory(s)),

  trimSegment: (id, edge, value) =>
    set((s) => {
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
      const timeline = s.timeline.map((x) =>
        x.id === id ? { ...x, start, end } : x
      );
      return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
    }),

  setVolume: (id, volume) =>
    set((s) => ({
      timeline: s.timeline.map((x) => (x.id === id ? { ...x, volume } : x)),
    })),

  setMask: (id, mask) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) => (x.id === id ? { ...x, mask } : x)),
    })),

  setAudioFx: (id, fx) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, audioFx: fx } : x
      ),
    })),

  setSlomo: (id, slomo) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) => (x.id === id ? { ...x, slomo } : x)),
    })),

  addFxKey: (id) =>
    set((s) => {
      const seg = s.timeline.find((x) => x.id === id);
      if (!seg) return {};
      const start = segStartOf(s.timeline, id);
      const dur = (seg.end - seg.start) / (seg.speed ?? 1);
      const local = Math.min(Math.max(0, s.playhead - start), dur);
      const keys = [...(seg.fxKeys ?? [])];
      if (keys.some((k) => Math.abs(k.t - local) < 0.05)) return {};
      const resolved = resolveFxAt(seg.fx, seg.fxKeys, local);
      const { brightness, contrast, saturation, blur, temperature, tint, highlights, shadows, vignette, sharpen } = resolved;
      keys.push({
        t: local,
        fx: { brightness, contrast, saturation, blur, temperature, tint, highlights, shadows, vignette, sharpen },
        ease: "ease",
      });
      keys.sort((a, b) => a.t - b.t);
      return {
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, fxKeys: keys } : x
        ),
      };
    }),

  removeFxKey: (id, index) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) => {
        if (x.id !== id || !x.fxKeys) return x;
        const keys = x.fxKeys.filter((_, i) => i !== index);
        if (keys.length === 0) return { ...x, fxKeys: undefined };
        return { ...x, fxKeys: keys };
      }),
    })),

  clearFxKeys: (id) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, fxKeys: undefined } : x
      ),
    })),

  setFxKeyEase: (id, index, ease) =>
    set((s) => ({
      ...withHistory(s),
      timeline: s.timeline.map((x) =>
        x.id === id && x.fxKeys
          ? {
              ...x,
              fxKeys: x.fxKeys.map((k, i) =>
                i === index ? { ...k, ease } : k
              ),
            }
          : x
      ),
    })),

  setSpeed: (id, speed) =>
    set((s) => {
      const timeline = s.timeline.map((x) =>
        x.id === id ? { ...x, speed } : x
      );
      return { timeline, playhead: Math.min(s.playhead, total(timeline)) };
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
    set((s) => {
      const seg = s.timeline.find((x) => x.id === id);
      if (!seg) return {};
      const base: SegXf = { ...DEFAULT_XF, ...seg.xf };
      const start = segStartOf(s.timeline, id);
      const dur = (seg.end - seg.start) / (seg.speed ?? 1);
      const local = Math.min(Math.max(0, s.playhead - start), dur);
      const keys = [...(base.keys ?? [])];
      if (keys.some((k) => Math.abs(k.t - local) < 0.05)) return {};
      keys.push({ t: local, ...resolveXf(base, local), ease: "ease" });
      keys.sort((a, b) => a.t - b.t);
      return {
        ...withHistory(s),
        timeline: s.timeline.map((x) =>
          x.id === id ? { ...x, xf: { ...base, keys } } : x
        ),
      };
    }),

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
        const dur = (x.end - x.start) / (x.speed ?? 1);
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
      ...withHistory(s),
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

  setManyTexts: (items) =>
    set((s) => {
      const byId = new Map(items.map((x) => [x.id, x.text]));
      let changed = false;
      const texts = s.texts.map((t) => {
        const next = byId.get(t.id);
        if (next === undefined || next === t.text) return t;
        changed = true;
        // Word-level timings are no longer valid after re-translation.
        const rest = { ...t };
        delete rest.words;
        delete rest.karaoke;
        return { ...rest, text: next };
      });
      if (!changed) return {};
      return { ...withHistory(s), texts };
    }),

  updateText: (id, patch) =>
    set((s) => ({
      texts: s.texts.map((x) => {
        if (x.id !== id) return x;
        const next = { ...x, ...patch };
        next.start = Math.max(0, next.start);
        next.duration = Math.max(MIN_SEG, next.duration);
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
        return next;
      }),
    })),

  setGainKeys: (id, keys) =>
    set((s) => ({
      audio: s.audio.map((x) => {
        if (x.id !== id) return x;
        const clean = keys
          .map((k) => ({
            t: Math.min(Math.max(0, k.t), Math.max(0.01, x.duration)),
            gain: Math.min(1.5, Math.max(0, k.gain)),
          }))
          .sort((a, b) => a.t - b.t);
        return {
          ...x,
          volumeKeys: clean.length ? clean : undefined,
        };
      }),
    })),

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
          // Keep the overlay's current row if it is free at the new range;
          // only re-slot on conflict.
          const clash = s.overlays.some(
            (o) =>
              o.id !== id &&
              o.row === x.row &&
              n.start < o.start + o.duration &&
              o.start < n.start + n.duration
          );
          n.row = clash
            ? freeRow(s.overlays, n.start, n.duration, id)
            : x.row;
        }
        return n;
      }),
    })),

  addKeyframe: (id) =>
    set((s) => {
      const ov = s.overlays.find((x) => x.id === id);
      if (!ov) return {};
      const local = Math.min(Math.max(0, s.playhead - ov.start), ov.duration);
      const keys = [...(ov.keys ?? [])];
      if (keys.some((k) => Math.abs(k.t - local) < 0.05)) return {};
      keys.push({ t: local, ...resolveOverlay(ov, local), ease: "ease" });
      keys.sort((a, b) => a.t - b.t);
      return {
        ...withHistory(s),
        overlays: s.overlays.map((x) =>
          x.id === id ? { ...x, keys } : x
        ),
      };
    }),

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
      ...withHistory(s),
      overlays: s.overlays.map((x) =>
        x.id === id && x.keys
          ? { ...x, keys: x.keys.map((k, i) => (i === index ? { ...k, ease } : k)) }
          : x
      ),
    })),

  setAllTextAnim: (patch) =>
    set((s) => ({
      ...withHistory(s),
      texts: s.texts.map((t) => ({ ...t, ...patch })),
    })),

  setAllTextStyle: (patch) =>
    set((s) => ({
      ...withHistory(s),
      texts: s.texts.map((t) => ({ ...t, ...patch })),
    })),

  setSpeedRamp: (id, ramp) =>
    set((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === id ? { ...x, speedRamp: ramp } : x
      ),
    })),

  setSegFade: (id, patch) =>
    set((s) => ({
      timeline: s.timeline.map((x) => {
        if (x.id !== id) return x;
        const cf = (v?: number) =>
          v === undefined ? undefined : Math.min(5, Math.max(0, v));
        return {
          ...x,
          ...(patch.fadeIn !== undefined
            ? { fadeIn: cf(patch.fadeIn) }
            : {}),
          ...(patch.fadeOut !== undefined
            ? { fadeOut: cf(patch.fadeOut) }
            : {}),
        };
      }),
    })),

  setDuck: (on) => set({ duck: on }),
  setDenoise: (on) => set({ denoise: on }),
  setMaster: (v) => set({ master: Math.min(1, Math.max(0, v)) }),
  setMagnet: (on) => set({ magnet: on }),

  addMarker: (label) =>
    set((s) => {
      const nextIndex =
        s.markers.reduce((m, x) => {
          const match = /^M(\d+)$/.exec(x.label);
          return match ? Math.max(m, parseInt(match[1], 10)) : m;
        }, 0) + 1;
      return {
        markers: [
          ...s.markers,
          {
            id: uid(),
            t: Math.max(0, s.playhead),
            label: label ?? `M${nextIndex}`,
          },
        ].sort((a, b) => a.t - b.t),
      };
    }),

  removeMarker: (id) =>
    set((s) => ({ markers: s.markers.filter((m) => m.id !== id) })),

  setInPoint: () =>
    set((s) => ({
      inPoint: s.playhead,
      outPoint:
        s.outPoint !== null && s.playhead >= s.outPoint ? null : s.outPoint,
    })),

  setOutPoint: () =>
    set((s) => ({
      outPoint: s.playhead,
      inPoint:
        s.inPoint !== null && s.playhead <= s.inPoint ? null : s.inPoint,
    })),

  clearInOut: () => set({ inPoint: null, outPoint: null }),
  setPlayRate: (rate) => set({ playRate: rate }),
  setBeatPoints: (points) => set({ beatPoints: points }),
  setBeatSnap: (on) => set({ beatSnap: on }),

  splitAtTimes: (times) =>
    set((s) => {
      const cuts = [...new Set(times)]
        .filter((t) => Number.isFinite(t) && t > 0)
        .sort((a, b) => a - b);
      if (cuts.length === 0) return {};
      let timeline = s.timeline;
      let changed = false;
      for (const t of cuts) {
        let acc = 0;
        for (let i = 0; i < timeline.length; i++) {
          const seg = timeline[i];
          const sp = seg.speed ?? 1;
          const dur = (seg.end - seg.start) / sp;
          if (t > acc + 0.05 && t < acc + dur - 0.05) {
            const cut = seg.start + (t - acc) * sp;
            const [xfL, xfR] = splitXf(seg.xf, t - acc);
            const [fxL, fxR] = splitFxKeys(seg.fxKeys, t - acc, seg.fx);
            const left = { ...seg, id: uid(), end: cut, xf: xfL, fxKeys: fxL };
            const right = {
              ...seg,
              id: uid(),
              start: cut,
              transition: undefined,
              xf: xfR,
              fxKeys: fxR,
            };
            timeline = [
              ...timeline.slice(0, i),
              left,
              right,
              ...timeline.slice(i + 1),
            ];
            changed = true;
            break;
          }
          acc += dur;
        }
      }
      if (!changed) return {};
      return { ...withHistory(s), timeline, ...noSel };
    }),

  removeSilences: (id, cuts) =>
    set((s) => {
      const item = s.audio.find((a) => a.id === id);
      if (!item) return {};
      const itemEnd = item.start + item.duration;
      const windowStart = item.offset;
      const windowEnd = item.offset + item.duration;
      // Constrain cuts to the item's source window and merge overlaps.
      const merged: { start: number; end: number }[] = [];
      for (const c of [...cuts].sort((a, b) => a.start - b.start)) {
        const cs = Math.max(windowStart, Math.min(c.start, c.end));
        const ce = Math.min(windowEnd, Math.max(c.start, c.end));
        if (ce - cs <= 0.05) continue;
        const last = merged[merged.length - 1];
        if (last && cs <= last.end + 0.01) {
          last.end = Math.max(last.end, ce);
        } else {
          merged.push({ start: cs, end: ce });
        }
      }
      if (merged.length === 0) return {};
      // Kept source ranges.
      const kept: [number, number][] = [];
      let cursor = windowStart;
      for (const cut of merged) {
        if (cut.start > cursor) kept.push([cursor, cut.start]);
        cursor = Math.max(cursor, cut.end);
      }
      if (cursor < windowEnd) kept.push([cursor, windowEnd]);
      if (kept.length === 0) {
        // The whole item is silence: remove it and ripple the rest left.
        const rest = s.audio
          .filter((x) => x.id !== id)
          .map((x) =>
            x.start >= itemEnd ? { ...x, start: x.start - item.duration } : x
          );
        return {
          ...withHistory(s),
          audio: rest,
          ...noSel,
        };
      }
      let at = item.start;
      const created: AudioItem[] = [];
      kept.forEach(([a, b], idx) => {
        const d = b - a;
        const piece: AudioItem = {
          id: uid(),
          audioId: item.audioId,
          start: at,
          offset: a,
          duration: d,
          volume: item.volume,
        };
        // Keep edge fades on the outermost pieces only.
        if (idx === 0 && item.fadeIn) piece.fadeIn = item.fadeIn;
        if (idx === kept.length - 1 && item.fadeOut)
          piece.fadeOut = item.fadeOut;
        created.push(piece);
        at += d;
      });
      const removed = item.duration - (at - item.start);
      const rest = s.audio
        .filter((x) => x.id !== id)
        .map((x) => (x.start >= itemEnd ? { ...x, start: x.start - removed } : x));
      return {
        ...withHistory(s),
        audio: [...rest, ...created],
        ...noSel,
        selectedAudioId: created[0]?.id ?? null,
      };
    }),

  duplicateSelected: () =>
    set((s) => {
      if (s.selectedSegmentId) {
        const i = s.timeline.findIndex((x) => x.id === s.selectedSegmentId);
        if (i < 0) return {};
        const seg = s.timeline[i];
        const copy: Segment = {
          ...seg,
          id: uid(),
          transition: undefined,
          fx: seg.fx ? { ...seg.fx } : undefined,
          xf: seg.xf
            ? {
                ...seg.xf,
                keys: seg.xf.keys?.map((k) => ({ ...k })),
              }
            : undefined,
        };
        return {
          ...withHistory(s),
          timeline: [
            ...s.timeline.slice(0, i + 1),
            copy,
            ...s.timeline.slice(i + 1),
          ],
          ...noSel,
          selectedSegmentId: copy.id,
        };
      }
      if (s.selectedTextId) {
        const t = s.texts.find((x) => x.id === s.selectedTextId);
        if (!t) return {};
        const copy: TextOverlay = {
          ...t,
          id: uid(),
          start: t.start + t.duration,
        };
        return {
          ...withHistory(s),
          texts: [...s.texts, copy],
          ...noSel,
          selectedTextId: copy.id,
        };
      }
      if (s.selectedAudioId) {
        const a = s.audio.find((x) => x.id === s.selectedAudioId);
        if (!a) return {};
        const copy: AudioItem = {
          ...a,
          id: uid(),
          start: a.start + a.duration,
        };
        return {
          ...withHistory(s),
          audio: [...s.audio, copy],
          ...noSel,
          selectedAudioId: copy.id,
        };
      }
      if (s.selectedOverlayId) {
        const o = s.overlays.find((x) => x.id === s.selectedOverlayId);
        if (!o) return {};
        const start = o.start + o.duration;
        const copy: OverlayItem = {
          ...o,
          id: uid(),
          start,
          keys: o.keys?.map((k) => ({ ...k })),
          row: freeRow(s.overlays, start, o.duration, null),
        };
        return {
          ...withHistory(s),
          overlays: [...s.overlays, copy],
          ...noSel,
          selectedOverlayId: copy.id,
        };
      }
      return {};
    }),

  applyTemplate: (t) =>
    set((s) => {
      const style = t.captionStyle ?? {};
      const created: TextOverlay[] = t.texts.map((it) => ({
        ...it,
        ...style,
        id: uid(),
      }));
      const timeline = s.timeline.map((seg, i) => ({
        ...seg,
        fx: t.look ? { ...DEFAULT_FX, ...seg.fx, ...t.look } : seg.fx,
        transition:
          t.transition && i > 0
            ? { type: t.transition, duration: 0.6 }
            : seg.transition,
      }));
      return {
        ...withHistory(s),
        timeline,
        texts: [...s.texts.map((x) => ({ ...x, ...style })), ...created],
      };
    }),

  addOverlay: (asset) =>
    set((s) => {
      const t = total(s.timeline);
      const start = Math.min(s.playhead, Math.max(0, t - 0.5));
      const duration = Math.max(0.5, Math.min(3, t - start));
      const item: OverlayItem = {
        id: uid(),
        assetId: asset.id,
        start,
        offset: 0,
        duration,
        x: 50,
        y: 50,
        scale: 0.35,
        rotation: 0,
        opacity: 1,
        row: freeRow(s.overlays, start, duration, null),
      };
      return {
        ...withHistory(s),
        overlayAssets: [...s.overlayAssets, asset],
        overlays: [...s.overlays, item],
        ...noSel,
        selectedOverlayId: item.id,
      };
    }),

  addCoverOverlay: (asset, start, duration) =>
    set((s) => {
      const item: OverlayItem = {
        id: uid(),
        assetId: asset.id,
        start,
        offset: 0,
        duration,
        x: 50,
        y: 50,
        scale: 1,
        rotation: 0,
        opacity: 1,
        row: freeRow(s.overlays, start, duration, null),
        cover: true,
      };
      return {
        ...withHistory(s),
        overlayAssets: [...s.overlayAssets, asset],
        overlays: [...s.overlays, item],
        ...noSel,
        selectedOverlayId: item.id,
      };
    }),

  addAdjustmentLayer: () =>
    set((s) => {
      const t = total(s.timeline);
      if (t <= 0) return {};
      const start = Math.min(s.playhead, Math.max(0, t - 0.5));
      const duration = Math.max(0.5, Math.min(4, t - start));
      const asset: OverlayAsset = {
        id: uid(),
        name: "Adjustment layer",
        url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
        kind: "image",
        width: 1,
        height: 1,
        duration,
      };
      const item: OverlayItem = {
        id: uid(),
        assetId: asset.id,
        start,
        offset: 0,
        duration,
        x: 50,
        y: 50,
        scale: 1,
        rotation: 0,
        opacity: 1,
        row: freeRow(s.overlays, start, duration, null),
        fx: { ...DEFAULT_FX, brightness: 1.08, contrast: 1.1, saturation: 1.15 },
      };
      return {
        ...withHistory(s),
        overlayAssets: [...s.overlayAssets, asset],
        overlays: [...s.overlays, item],
        ...noSel,
        selectedOverlayId: item.id,
      };
    }),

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
        past: [...s.past.slice(-49), snap(s)],
        future: s.future.slice(1),
        ...restore(s, next),
      };
    }),
}));