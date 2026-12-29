import { create } from "zustand";
import type { EditorState } from "./editor/types";
import { noSel } from "./editor/helpers";
import { playbackActions } from "./editor/playbackActions";
import { undoActions } from "./editor/undoActions";
import { textActions } from "./editor/textActions";
import { audioActions } from "./editor/audioActions";
import { overlayActions } from "./editor/overlayActions";
import { penActions } from "./editor/penActions";
import { rotoActions } from "./editor/rotoActions";
import { xfActions } from "./editor/xfActions";
import { keyframeActions } from "./editor/keyframeActions";
import { speedActions } from "./editor/speedActions";
import { clipActions } from "./editor/clipActions";
import { clipboardActions } from "./editor/clipboardActions";
import { templateActions } from "./editor/templateActions";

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

  ...playbackActions(set),
  ...undoActions(set, get),
  ...textActions(set),
  ...audioActions(set),
  ...overlayActions(set),
  ...penActions(set),
  ...rotoActions(set),
  ...xfActions(set),
  ...keyframeActions(set),
  ...speedActions(set, get),
  ...clipActions(set),
  ...clipboardActions(set),
  ...templateActions(set),
}));

// Re-export all types for consumers
export type {
  Clip,
  Fx,
  Adjustment,
  TransitionType,
  Transition,
  XfKey,
  SegXf,
  Segment,
  TextAnim,
  TextAlign,
  KaraokeStyle,
  CaptionWord,
  TextOverlay,
  AudioClip,
  AudioItem,
  OverlayAsset,
  OverlayFit,
  Chroma,
  Easing,
  SpeedEase,
  SpeedKey,
  Keyframe,
  OverlayItem,
  ClipboardData,
  Snapshot,
  RelinkPatch,
  EditorState,
} from "./editor/types";
export { DEFAULT_FX } from "./editor/types";
