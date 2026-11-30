import {
  useEditorStore,
  type Adjustment,
  type AudioItem,
  type OverlayAsset,
  type OverlayItem,
  type Segment,
  type TextOverlay,
} from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";
import type { AspectId } from "../lib/aspect";
import { dbClear, dbDelete, dbGet, dbKeys, dbSet } from "../lib/db";

type ProjectFile = SavedProject & {
  type: "cutroom-project";
  app: "cutroom";
  createdAt: string;
  /** Media blobs as data URLs, keyed by clip / asset id. */
  media: Record<string, string>;
};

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
  adjustments?: Adjustment[];
  timeline: Segment[];
  texts: TextOverlay[];
  audio: AudioItem[];
  beats?: number[];
  bpm?: number;
  beatSnap?: boolean;
  duckMusic?: boolean;
  voiceEnhance?: boolean;
  fastPreview?: boolean;
  previewSoftness?: number;
  normalizeAudio?: boolean;
  targetLufs?: number;
  denoise?: "off" | "mild" | "strong";
  markers?: number[];
  bookmarks?: import("../store/projectStore").Bookmark[];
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read media"));
    r.readAsDataURL(blob);
  });
}

/** Full project backup: edit list plus the media, as one JSON file. */
export async function exportProjectFile(): Promise<Blob> {
  const s = useEditorStore.getState();
  const p = useProjectStore.getState();
  const usedAssets = s.overlayAssets.filter((a) =>
    s.overlays.some((o) => o.assetId === a.id)
  );
  const media: Record<string, string> = {};
  for (const m of [...s.clips, ...s.audioClips, ...usedAssets]) {
    try {
      const blob = await (await fetch(m.url)).blob();
      media[m.id] = await blobToDataUrl(blob);
    } catch {
      // skip unreadable media, the project still opens without it
    }
  }
  const data: ProjectFile = {
    type: "cutroom-project",
    app: "cutroom",
    createdAt: new Date().toISOString(),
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
    adjustments: s.adjustments,
    timeline: s.timeline,
    texts: s.texts,
    audio: s.audio,
    beats: p.beats,
    bpm: p.bpm,
    beatSnap: p.beatSnap,
    duckMusic: p.duckMusic,
    voiceEnhance: p.voiceEnhance,
    fastPreview: p.fastPreview,
    previewSoftness: p.previewSoftness,
    normalizeAudio: p.normalizeAudio,
    targetLufs: p.targetLufs,
    denoise: p.denoise,
    markers: p.markers,
    bookmarks: p.bookmarks,
    media,
  };
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

/** Restores a `.cutroom.json` backup (with its media) into the editor. */
export async function importProjectFile(file: File): Promise<string> {
  const raw = await file.text();
  let data: ProjectFile;
  try {
    data = JSON.parse(raw) as ProjectFile;
  } catch {
    throw new Error("That is not a Cutroom project file.");
  }
  if (!data || data.type !== "cutroom-project" || data.version !== 1) {
    throw new Error("Unsupported project file.");
  }
  const media = data.media ?? {};
  const toUrl = async (id: string) => {
    const d = media[id];
    if (!d) return null;
    const blob = await (await fetch(d)).blob();
    return URL.createObjectURL(blob);
  };

  const prev = useEditorStore.getState();
  [...prev.clips, ...prev.audioClips, ...prev.overlayAssets].forEach((m) =>
    URL.revokeObjectURL(m.url)
  );

  const clips = [];
  for (const c of data.clips ?? []) {
    const url = await toUrl(c.id);
    if (url) clips.push({ ...c, url });
  }
  const audioClips = [];
  for (const a of data.audioClips ?? []) {
    const url = await toUrl(a.id);
    if (url) audioClips.push({ ...a, url });
  }
  const overlayAssets: OverlayAsset[] = [];
  for (const a of data.overlayAssets ?? []) {
    const url = await toUrl(a.id);
    if (url) overlayAssets.push({ ...a, url });
  }

  const clipIds = new Set(clips.map((c) => c.id));
  const audioIds = new Set(audioClips.map((a) => a.id));
  const assetIds = new Set(overlayAssets.map((a) => a.id));

  useEditorStore.setState({
    clips,
    audioClips,
    overlayAssets,
    timeline: (data.timeline ?? []).filter((x) => clipIds.has(x.clipId)),
    texts: data.texts ?? [],
    audio: (data.audio ?? []).filter((x) => audioIds.has(x.audioId)),
    overlays: (data.overlays ?? []).filter((x) => assetIds.has(x.assetId)),
    adjustments: data.adjustments ?? [],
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
    aspect: data.aspect ?? "original",
    beats: data.beats ?? [],
    bpm: data.bpm ?? 0,
    beatSnap: data.beatSnap ?? true,
    duckMusic: data.duckMusic ?? false,
    voiceEnhance: data.voiceEnhance ?? false,
    fastPreview: data.fastPreview ?? false,
    previewSoftness: data.previewSoftness ?? 0,
    normalizeAudio: data.normalizeAudio ?? true,
    targetLufs: data.targetLufs ?? -14,
    denoise: data.denoise ?? "off",
    markers: data.markers ?? [],
    bookmarks: data.bookmarks ?? [],
  });

  // Keep the IndexedDB cache in sync with the restored media.
  stored.clear();
  try {
    for (const k of await dbKeys()) {
      if (k.startsWith("blob:")) stored.add(k);
    }
  } catch {
    // ignore
  }
  schedule();
  return `Restored ${clips.length} clip${clips.length === 1 ? "" : "s"}`;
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
      adjustments: s.adjustments,
      timeline: s.timeline,
      texts: s.texts,
      audio: s.audio,
      beats: p.beats,
      bpm: p.bpm,
      beatSnap: p.beatSnap,
      duckMusic: p.duckMusic,
      voiceEnhance: p.voiceEnhance,
      fastPreview: p.fastPreview,
      previewSoftness: p.previewSoftness,
      normalizeAudio: p.normalizeAudio,
      targetLufs: p.targetLufs,
      denoise: p.denoise,
      markers: p.markers,
      bookmarks: p.bookmarks,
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
    adjustments: proj.adjustments ?? [],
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
    duckMusic: proj.duckMusic ?? false,
    voiceEnhance: proj.voiceEnhance ?? false,
    fastPreview: proj.fastPreview ?? false,
    previewSoftness: proj.previewSoftness ?? 0,
    normalizeAudio: proj.normalizeAudio ?? true,
    targetLufs: proj.targetLufs ?? -14,
    denoise: proj.denoise ?? "off",
    markers: proj.markers ?? [],
    bookmarks: proj.bookmarks ?? [],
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
          s.adjustments !== prev.adjustments ||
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
          s.beatSnap !== prev.beatSnap ||
          s.duckMusic !== prev.duckMusic ||
          s.voiceEnhance !== prev.voiceEnhance ||
          s.fastPreview !== prev.fastPreview ||
          s.previewSoftness !== prev.previewSoftness ||
          s.normalizeAudio !== prev.normalizeAudio ||
          s.targetLufs !== prev.targetLufs ||
          s.denoise !== prev.denoise ||
          s.markers !== prev.markers ||
          s.bookmarks !== prev.bookmarks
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
    adjustments: [],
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
    duckMusic: false,
    voiceEnhance: false,
    fastPreview: false,
    previewSoftness: 0,
    normalizeAudio: true,
    targetLufs: -14,
    denoise: "off",
    markers: [],
    bookmarks: [],
  });
  stored.clear();
  try {
    await dbClear();
  } catch {
    // ignore
  }
}