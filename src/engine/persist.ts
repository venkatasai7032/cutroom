import {
  useEditorStore,
  type AudioItem,
  type OverlayAsset,
  type OverlayItem,
  type Segment,
  type TextOverlay,
  type TimelineMarker,
} from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";
import type { AspectId } from "../lib/aspect";
import { dbClear, dbDelete, dbGet, dbKeys, dbSet } from "../lib/db";
import { stopVoiceover } from "./voiceover";

type SavedProject = {
  version: 1;
  aspect: AspectId;
  clips: {
    id: string;
    name: string;
    width: number;
    height: number;
    duration: number;
  }[];
  audioClips: { id: string; name: string; duration: number }[];
  overlayAssets?: Omit<OverlayAsset, "url">[];
  overlays?: OverlayItem[];
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  master?: number;
  duck?: boolean;
  bgFill?: "blur" | "black";
  markers?: TimelineMarker[];
  letterbox?: boolean;
  timecode?: boolean;
};

const stored = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let again = false;
let errorHandler: ((message: string) => void) | null = null;
let initPromise: Promise<boolean> | null = null;

export function onSaveError(fn: (message: string) => void) {
  errorHandler = fn;
}

async function saveProject() {
  const s = useEditorStore.getState();
  const p = useProjectStore.getState();
  const usedAssets = s.overlayAssets.filter((a) =>
    s.overlays.some((o) => o.assetId === a.id)
  );
  const media = [...s.clips, ...s.audioClips, ...usedAssets];
  const keep = new Set(media.map((m) => `blob:${m.id}`));

  if (media.length === 0) {
    await dbDelete("project");
  } else {
    for (const m of media) {
      const key = `blob:${m.id}`;
      if (!stored.has(key)) {
        const blob = await (await fetch(m.url)).blob();
        await dbSet(key, blob);
        stored.add(key);
      }
    }
    const data: SavedProject = {
      version: 1,
      aspect: p.aspect,
      clips: s.clips.map((c) => ({
        id: c.id,
        name: c.name,
        width: c.width,
        height: c.height,
        duration: c.duration,
      })),
      audioClips: s.audioClips.map((a) => ({
        id: a.id,
        name: a.name,
        duration: a.duration,
      })),
      overlayAssets: usedAssets.map((a) => ({
        id: a.id,
        name: a.name,
        kind: a.kind,
        width: a.width,
        height: a.height,
        duration: a.duration,
      })),
      overlays: s.overlays,
      timeline: s.timeline,
      texts: s.texts,
      audio: s.audio,
      master: s.master,
      duck: s.duck,
      bgFill: p.bgFill,
      markers: s.markers,
      letterbox: p.letterbox,
      timecode: p.timecode,
    };
    await dbSet("project", data);
  }

  // Keep blobs that are still referenced by undo/redo history so an
  // undone deletion can bring the media back.
  const histKeep = new Set<string>();
  for (const p of [...s.past, ...s.future]) {
    for (const c of p.clips) histKeep.add(`blob:${c.id}`);
    for (const a of p.audioClips) histKeep.add(`blob:${a.id}`);
    for (const a of p.overlayAssets) histKeep.add(`blob:${a.id}`);
  }
  for (const key of [...stored]) {
    if (!keep.has(key) && !histKeep.has(key)) {
      await dbDelete(key);
      stored.delete(key);
    }
  }
}

async function runSave() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    await saveProject();
  } catch {
    errorHandler?.("Auto-save failed. Browser storage may be full or blocked.");
  } finally {
    running = false;
    if (again) {
      again = false;
      void runSave();
    }
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => void runSave(), 800);
}

async function restoreProject(): Promise<boolean> {
  const proj = await dbGet<SavedProject>("project");
  if (!proj || proj.version !== 1) return false;

  for (const k of await dbKeys()) {
    if (k.startsWith("blob:")) stored.add(k);
  }

  const clips = [];
  for (const c of proj.clips) {
    const blob = await dbGet<Blob>(`blob:${c.id}`);
    if (blob) clips.push({ ...c, url: URL.createObjectURL(blob) });
  }
  const audioClips = [];
  for (const a of proj.audioClips) {
    const blob = await dbGet<Blob>(`blob:${a.id}`);
    if (blob) audioClips.push({ ...a, url: URL.createObjectURL(blob) });
  }
  const overlayAssets: OverlayAsset[] = [];
  for (const a of proj.overlayAssets ?? []) {
    const blob = await dbGet<Blob>(`blob:${a.id}`);
    if (blob) overlayAssets.push({ ...a, url: URL.createObjectURL(blob) });
  }
  if (clips.length === 0 && audioClips.length === 0) {
    errorHandler?.(
      "Saved project could not be restored: its media files are missing from browser storage."
    );
    return false;
  }

  const clipIds = new Set(clips.map((c) => c.id));
  const audioIds = new Set(audioClips.map((a) => a.id));
  const assetIds = new Set(overlayAssets.map((a) => a.id));
  const droppedClips = proj.clips.filter((c) => !clipIds.has(c.id)).length;
  const droppedAudio = proj.audioClips.filter((a) => !audioIds.has(a.id)).length;
  const droppedAssets = (proj.overlayAssets ?? []).filter(
    (a) => !assetIds.has(a.id)
  ).length;
  if (droppedClips + droppedAudio + droppedAssets > 0) {
    errorHandler?.(
      `Could not restore ${droppedClips + droppedAudio + droppedAssets} missing media file(s); the project was loaded without them.`
    );
  }

  useEditorStore.setState({
    clips,
    audioClips,
    overlayAssets,
    timeline: proj.timeline.filter((x) => clipIds.has(x.clipId)),
    texts: proj.texts,
    audio: proj.audio.filter((x) => audioIds.has(x.audioId)),
    overlays: (proj.overlays ?? []).filter((x) => assetIds.has(x.assetId)),
    selectedSegmentId: null,
    selectedTextId: null,
    selectedAudioId: null,
    selectedOverlayId: null,
    playhead: 0,
    isPlaying: false,
    past: [],
    future: [],
    master: proj.master ?? 1,
    duck: proj.duck ?? false,
    markers: proj.markers ?? [],
  });
  useProjectStore.setState({
    aspect: proj.aspect,
    bgFill: proj.bgFill ?? "blur",
    letterbox: proj.letterbox ?? false,
    timecode: proj.timecode ?? false,
  });
  return true;
}

export function initPersistence(): Promise<boolean> {
  if (!initPromise) {
    initPromise = (async () => {
      let restored = false;
      try {
        void navigator.storage?.persist?.();
        restored = await restoreProject();
      } catch {
        restored = false;
      }
      useEditorStore.subscribe((s, prev) => {
        if (
          s.clips !== prev.clips ||
          s.audioClips !== prev.audioClips ||
          s.overlayAssets !== prev.overlayAssets ||
          s.overlays !== prev.overlays ||
          s.timeline !== prev.timeline ||
          s.texts !== prev.texts ||
          s.audio !== prev.audio ||
          s.markers !== prev.markers ||
          s.master !== prev.master ||
          s.duck !== prev.duck
        ) {
          schedule();
        }
      });
      useProjectStore.subscribe((s, prev) => {
        if (
          s.aspect !== prev.aspect ||
          s.bgFill !== prev.bgFill ||
          s.letterbox !== prev.letterbox ||
          s.timecode !== prev.timecode
        )
          schedule();
      });
      // Flush any pending save when the tab is closed/hidden so the last
      // edit is not lost to the debounce window.
      if (typeof window !== "undefined") {
        const flush = () => {
          if (timer) {
            clearTimeout(timer);
            timer = undefined;
            void runSave();
          }
        };
        window.addEventListener("pagehide", flush);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "hidden") flush();
        });
      }
      return restored;
    })();
  }
  return initPromise;
}

export async function newProject() {
  clearTimeout(timer);
  // Stop any in-progress voiceover recording so the mic is never left hot.
  try {
    await stopVoiceover();
  } catch {
    // no recorder active
  }
  const s = useEditorStore.getState();
  [...s.clips, ...s.audioClips, ...s.overlayAssets].forEach((m) =>
    URL.revokeObjectURL(m.url)
  );
  useEditorStore.setState({
    clips: [],
    audioClips: [],
    overlayAssets: [],
    overlays: [],
    timeline: [],
    texts: [],
    audio: [],
    selectedSegmentId: null,
    selectedTextId: null,
    selectedAudioId: null,
    selectedOverlayId: null,
    playhead: 0,
    isPlaying: false,
    isRecording: false,
    duck: false,
    master: 1,
    playRate: 1,
    markers: [],
    inPoint: null,
    outPoint: null,
    past: [],
    future: [],
  });
  useProjectStore.setState({
    aspect: "original",
    bgFill: "blur",
    letterbox: false,
    timecode: false,
  });
  stored.clear();
  try {
    await dbClear();
  } catch {
    // ignore
  }
}