import {
  useEditorStore,
  type AudioItem,
  type OverlayAsset,
  type OverlayItem,
  type Segment,
  type TextOverlay,
} from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";
import type { AspectId } from "../lib/aspect";
import { dbClear, dbDelete, dbGet, dbKeys, dbSet } from "../lib/db";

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
  beats?: number[];
  bpm?: number;
  beatSnap?: boolean;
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
      beats: p.beats,
      bpm: p.bpm,
      beatSnap: p.beatSnap,
    };
    await dbSet("project", data);
  }

  for (const key of [...stored]) {
    if (!keep.has(key)) {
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
  if (clips.length === 0 && audioClips.length === 0) return false;

  const clipIds = new Set(clips.map((c) => c.id));
  const audioIds = new Set(audioClips.map((a) => a.id));
  const assetIds = new Set(overlayAssets.map((a) => a.id));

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
  });
  useProjectStore.setState({
    aspect: proj.aspect,
    beats: proj.beats ?? [],
    bpm: proj.bpm ?? 0,
    beatSnap: proj.beatSnap ?? true,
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
          s.audio !== prev.audio
        ) {
          schedule();
        }
      });
      useProjectStore.subscribe((s, prev) => {
        if (
          s.aspect !== prev.aspect ||
          s.beats !== prev.beats ||
          s.bpm !== prev.bpm ||
          s.beatSnap !== prev.beatSnap
        ) {
          schedule();
        }
      });
      return restored;
    })();
  }
  return initPromise;
}

export async function newProject() {
  clearTimeout(timer);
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
    past: [],
    future: [],
  });
  useProjectStore.setState({
    aspect: "original",
    beats: [],
    bpm: 0,
    beatSnap: true,
  });
  stored.clear();
  try {
    await dbClear();
  } catch {
    // ignore
  }
}