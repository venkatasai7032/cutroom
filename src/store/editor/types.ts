import type { Mask } from "../../lib/mask";
import type { PenPoint } from "../../lib/pen";
import type { Bezier } from "../../lib/easing";
import type { VolumeKey } from "../../lib/volumeCurve";
import type { SplitPreset } from "../../lib/split";
import type { TimeRange } from "../../lib/ranges";
import type { EraseKey } from "../../lib/erase";
import type { RotoConfig, RotoStroke } from "../../lib/roto";
import type { BlurPatchPoint } from "../../lib/faceBlur";
export type { TimeRange };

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
  glitch?: number;
  rgbSplit?: number;
  vhs?: number;
  filmGrain?: number;
  pixelate?: number;
  mirror?: number;
  zoomPunch?: number;
  shake?: number;
  lightLeak?: number;
  blurZoom?: number;
};

export const DEFAULT_FX: Fx = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  blur: 0,
  glitch: 0,
  rgbSplit: 0,
  vhs: 0,
  filmGrain: 0,
  pixelate: 0,
  mirror: 0,
  zoomPunch: 0,
  shake: 0,
  lightLeak: 0,
  blurZoom: 0,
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
  | "zoom-out"
  | "wipe-right"
  | "wipe-left"
  | "slide-up"
  | "slide-down";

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
  /** Roto Brush: painted subject/background strokes correcting the AI
   *  subject mask, with background remove/blur/color/image modes. */
  roto?: RotoConfig;
  /** Tracked face-blur patch following a detected face (relative to segment start). */
  blurTrack?: BlurPatchPoint[];
  /** Clip opacity 0 - 1; missing means fully opaque. */
  opacity?: number;
  /** Shape mask (circle / rectangle / linear) with optional keyframes. */
  mask?: Mask;
  /** Blur the area inside the shape mask (0 - 100): privacy blur. */
  maskBlur?: number;
  /** Freeform pen mask: a closed polygon in percent of the output frame. */
  pen?: PenPoint[];
  /** Magic erase region: a closed polygon in percent of the output frame
   *  filled from its surroundings on export/preview (see lib/erase). */
  erase?: PenPoint[];
  /** Tracked erase: polygon positions over segment-local time (v2). When
   *  present these win over the static `erase` polygon. */
  eraseKeys?: EraseKey[];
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

export type TextAnim =
  | "none"
  | "fade"
  | "slide-up"
  | "slide-down"
  | "slide-left"
  | "pop"
  | "bounce"
  | "rotate-in"
  | "blur-in"
  | "typewriter";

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
  /** Procedural VFX variant id (lib/vfx); rendered live, no media file. */
  vfx?: string;
  /** Seed for the procedural variant (varies splatter/bolt shapes). */
  vfxSeed?: number;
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
  /** Hand-made easing for one keyframe (null clears it). */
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

export type Snapshot = {
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  overlays: OverlayItem[];
  adjustments: Adjustment[];
};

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

export type EditorState = {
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
  /** Segment whose magic-erase region is being drawn right now. */
  eraseEditId: string | null;
  /** Segment whose roto brush strokes are being painted right now. */
  rotoEditId: string | null;
  /** Active roto brush: +1 subject, -1 background. */
  rotoSign: 1 | -1;
  /** Active roto brush diameter (fraction of the smaller frame side). */
  rotoSize: number;
  /** Show the corrected subject mask as a tinted overlay in preview. */
  rotoView: boolean;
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
  applyRelink: (patch: RelinkPatch) => { dropped: number; trimmed: number };
  addToTimeline: (clipId: string) => void;
  removeClip: (id: string) => void;
  selectSegment: (id: string | null, additive?: boolean) => void;
  applySplit: (preset: SplitPreset) => void;
  copyOverlayKeys: (id: string) => void;
  pasteOverlayKeys: (id: string) => void;
  copyClipKeys: (id: string) => void;
  pasteClipKeys: (id: string) => void;
  setPenEdit: (id: string | null) => void;
  addPenPoint: (id: string, point: PenPoint) => void;
  undoPenPoint: (id: string) => void;
  clearPen: (id: string) => void;
  setEraseEdit: (id: string | null) => void;
  addErasePoint: (id: string, point: PenPoint) => void;
  undoErasePoint: (id: string) => void;
  clearErase: (id: string) => void;
  /** Store tracked-erase keyframes (one history step). */
  setEraseKeys: (id: string, keys: EraseKey[]) => void;
  /** Drop tracked keyframes, back to the static polygon (one history step). */
  clearEraseKeys: (id: string) => void;
  setRotoEdit: (id: string | null) => void;
  setRotoBrush: (sign: 1 | -1, size: number) => void;
  setRotoView: (view: boolean) => void;
  addRotoStroke: (id: string, stroke: RotoStroke) => void;
  undoRotoStroke: (id: string) => void;
  clearRotoStrokes: (id: string) => void;
  setRotoMode: (id: string, patch: Partial<RotoConfig>) => void;
  groupSelected: (name?: string) => void;
  ungroupSelected: () => void;
  renameGroup: (name: string) => void;
  moveSegment: (id: string, toIndex: number) => void;
  selectText: (id: string | null) => void;
  selectAudio: (id: string | null) => void;
  selectOverlay: (id: string | null) => void;
  setPlayhead: (t: number) => void;
  setPlaying: (p: boolean) => void;
  setRecording: (r: boolean) => void;
  togglePlay: () => void;
  splitAtPlayhead: () => void;
  splitTextAtPlayhead: () => void;
  splitAudioAtPlayhead: () => void;
  deleteSelected: () => void;
  beginEdit: () => void;
  trimSegment: (id: string, edge: "start" | "end", value: number) => void;
  rollTrimSegment: (id: string, edge: "start" | "end", value: number) => void;
  setVolume: (id: string, volume: number) => void;
  setVolumeKeys: (id: string, keys: VolumeKey[] | undefined) => void;
  setVolumeKeysAll: (keys: VolumeKey[] | undefined) => void;
  setAudioOverlap: (id: string, patch: { lead?: number; tail?: number }) => void;
  applyOverlapsToAll: (lead: number, tail: number) => void;
  updateSegment: (id: string, patch: Partial<Omit<Segment, "id" | "clipId">>) => void;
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
  speedRamps: (pairs: { id: string; keys: SpeedKey[] }[]) => void;
  cutAtTimes: (times: number[]) => void;
  deleteRanges: (ranges: TimeRange[]) => void;
  trackFaceBlur: (segmentId?: string, opts?: { sizeMul?: number }) => Promise<number>;
  clearFaceBlur: (segmentId?: string) => void;
  setTransition: (id: string, tr: Transition | undefined) => void;
  toggleFlip: (id: string) => void;
  setXf: (
    id: string,
    patch: Partial<Pick<NonNullable<SegXf>, "scale" | "x" | "y" | "rotation">>
  ) => void;
  addXfKey: (id: string) => void;
  removeXfKey: (id: string, index: number) => void;
  clearXfKeys: (id: string) => void;
  setXfKeys: (id: string, keys: XfKey[]) => void;
  applyXfPlan: (pairs: { id: string; keys: XfKey[] }[]) => void;
  setXfEase: (id: string, index: number, ease: Easing) => void;
  setXfCurve: (id: string, index: number, curve: Bezier | null) => void;
  resetXf: (id: string) => void;
  addText: () => void;
  addCaptions: (items: Omit<TextOverlay, "id">[]) => void;
  translateOverlayTexts: (lines: string[]) => void;
  updateText: (id: string, patch: Partial<Omit<TextOverlay, "id">>) => void;
  updateAllText: (patch: Partial<Omit<TextOverlay, "id">>) => void;
  addAudio: (clip: AudioClip, opts?: { start?: number; fit?: boolean }) => void;
  updateAudio: (id: string, patch: Partial<Omit<AudioItem, "id">>) => void;
  addOverlay: (asset: OverlayAsset, opts?: { fullFrame?: boolean }) => void;
  addBroll: (items: OverlayItem[], assets: OverlayAsset[]) => void;
  moveOverlayOrder: (id: string, dir: -1 | 1) => void;
  updateOverlay: (id: string, patch: Partial<Omit<OverlayItem, "id">>) => void;
  addKeyframe: (id: string) => void;
  removeKeyframe: (id: string, index: number) => void;
  clearKeyframes: (id: string) => void;
  setKeyframes: (id: string, keys: Keyframe[]) => void;
  setKeyEase: (id: string, index: number, ease: Easing) => void;
  setKeyCurve: (id: string, index: number, curve: Bezier | null) => void;
  setAllTextAnim: (
    patch: Partial<Pick<TextOverlay, "animIn" | "animOut" | "animDur">>
  ) => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  duplicateSelected: () => void;
  replaceTimeline: (timeline: Segment[]) => void;
  insertSequence: (clips: Clip[], segments: Segment[]) => void;
  applySequenceRun: (opts: {
    groupId: string;
    segments: Segment[];
    clips: Clip[];
  }) => { removed: number; added: number; dropped: number };
  snapCuts: (moves: { from: number; to: number }[]) => void;
  fitToLength: (target: number) => { ok: boolean; speed?: number; duration?: number };
  applyTemplate: (templateId: string) => void;
  undo: () => void;
  redo: () => void;
  travelTo: (index: number) => void;
};
