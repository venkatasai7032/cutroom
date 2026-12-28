import {
  useEditorStore,
  type Adjustment,
  type Clip,
  type AudioClip,
  type AudioItem,
  type OverlayAsset,
  type OverlayItem,
  type Segment,
  type TextOverlay,
} from "../store/editorStore";
import { sanitizeAdjustment } from "../lib/adjust";
import { useProjectStore } from "../store/projectStore";
import { useUiStore } from "../store/uiStore";
import type { AspectId } from "../lib/aspect";
import { extractSequence, planSequence } from "../lib/sequencePlan";
import { seqGroups } from "../lib/sequenceLink";
import { cleanMaster, type MasterAudio } from "../lib/masterAudio";
import { dbDelete, dbGet, dbKeys, dbSet } from "../lib/db";
import {
  CURRENT_KEY,
  DEFAULT_NAME,
  copyName,
  formatBytes,
  liveMediaKeys,
  newId,
  projectKey,
  PROJECT_PREFIX,
  sortSummaries,
  summarise,
  uniqueName,
  type ProjectSummary,
} from "../lib/projects";

type ProjectFile = SavedProject & {
  type: "cutroom-project";
  app: "cutroom";
  createdAt: string;
  /** Media blobs as data URLs, keyed by clip / asset id. */
  media: Record<string, string>;
};

export type SavedProject = {
  version: 1 | 2;
  /** Library metadata; older saves only had the `"project"` key. */
  id?: string;
  name?: string;
  createdAtMs?: number;
  savedAtMs?: number;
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
  recipeId?: string | null;
  bgKind?: "black" | "colour";
  bgColor?: string;
  masterAudio?: MasterAudio | null;
  locks?: { video: boolean; music: boolean; text: boolean };
  bookmarks?: import("../store/projectStore").Bookmark[];
};

const stored = new Set<string>();

/** Remembers a blob written outside the auto-save (media relinking). */
export function rememberBlob(id: string) {
  stored.add(`blob:${id}`);
}
let activeId: string | null = null;
let activeName = DEFAULT_NAME;
let activeCreatedAt = 0;

function setPointer(id: string | null) {
  try {
    if (id) localStorage.setItem(CURRENT_KEY, id);
    else localStorage.removeItem(CURRENT_KEY);
  } catch {
    // storage is optional
  }
}

function readPointer(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}

function syncName(name: string) {
  activeName = name;
  try {
    useUiStore.getState().setProjectName(name);
  } catch {
    // store is optional during tests
  }
}

/** The project that is currently open in the editor (null before init). */
export function currentProject(): { id: string | null; name: string } {
  return { id: activeId, name: activeName };
}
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
    if (!m.url) continue; // offline media is not in this browser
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
    version: 2,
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
    masterAudio: p.masterAudio,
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

  // Media the backup could not carry stays as an offline placeholder, so the
  // cut survives the trip and Project check can relink each file.
  const clips: Clip[] = [];
  for (const c of data.clips ?? []) {
    const url = await toUrl(c.id);
    clips.push(url ? { ...c, url } : { ...c, url: "", offline: true });
  }
  const audioClips: AudioClip[] = [];
  for (const a of data.audioClips ?? []) {
    const url = await toUrl(a.id);
    audioClips.push(url ? { ...a, url } : { ...a, url: "", offline: true });
  }
  const overlayAssets: OverlayAsset[] = [];
  for (const a of data.overlayAssets ?? []) {
    const url = await toUrl(a.id);
    overlayAssets.push(url ? { ...a, url } : { ...a, url: "", offline: true });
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
    adjustments: (data.adjustments ?? [])
      .map(sanitizeAdjustment)
      .filter((a): a is Adjustment => a !== null),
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
  const lost =
    clips.filter((c) => c.offline).length +
    audioClips.filter((a) => a.offline).length;
  const tail = lost ? `, ${lost} to relink` : "";
  return `Restored ${clips.length} clip${clips.length === 1 ? "" : "s"}${tail}`;
}

async function saveProject() {
  const s = useEditorStore.getState();
  const p = useProjectStore.getState();
  const usedAssets = s.overlayAssets.filter((a) =>
    s.overlays.some((o) => o.assetId === a.id)
  );
  const media = [...s.clips, ...s.audioClips, ...usedAssets];

  for (const m of media) {
    if (!m.url) continue; // offline media waits for a relink
    const key = `blob:${m.id}`;
    if (!stored.has(key)) {
      const blob = await (await fetch(m.url)).blob();
      await dbSet(key, blob);
      stored.add(key);
    }
  }
  const data: SavedProject = {
    version: 2,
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
    masterAudio: p.masterAudio,
    locks: p.locks,
  };
  if (!activeId) {
    activeId = newId();
    setPointer(activeId);
  }
  if (!activeCreatedAt) activeCreatedAt = Date.now();
  await dbSet(projectKey(activeId), {
    ...data,
    id: activeId,
    name: activeName,
    createdAtMs: activeCreatedAt,
    savedAtMs: Date.now(),
  } satisfies SavedProject);
}

async function runSave() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    await saveProject();
  } catch (e) {
    const quota =
      e instanceof DOMException &&
      (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED");
    errorHandler?.(
      quota
        ? "Storage is full — free space in Your projects, then the next edit saves."
        : "Auto-save failed. Browser storage may be full or blocked."
    );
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

/** Applies a saved record to the editor stores, media blobs included. */
export function migrateProject(proj: SavedProject): SavedProject {
  if (proj.version === 2) return proj;
  return {
    ...proj,
    version: 2,
    overlays: proj.overlays ?? [],
    adjustments: proj.adjustments ?? [],
  };
}

async function applyRecord(rawProj: SavedProject): Promise<boolean> {
  const proj = migrateProject(rawProj);
  for (const k of await dbKeys()) {
    if (k.startsWith("blob:")) stored.add(k);
  }

  // Media that is not in this browser stays in the project as an offline
  // placeholder, so the cut is never silently lost: the project check can
  // relink each file back under the same id.
  const clips: Clip[] = [];
  for (const c of proj.clips) {
    const blob = await dbGet<Blob>(`blob:${c.id}`);
    clips.push(
      blob
        ? { ...c, url: URL.createObjectURL(blob) }
        : { ...c, url: "", offline: true }
    );
  }
  const audioClips: AudioClip[] = [];
  for (const a of proj.audioClips) {
    const blob = await dbGet<Blob>(`blob:${a.id}`);
    audioClips.push(
      blob
        ? { ...a, url: URL.createObjectURL(blob) }
        : { ...a, url: "", offline: true }
    );
  }
  const overlayAssets: OverlayAsset[] = [];
  for (const a of proj.overlayAssets ?? []) {
    const blob = await dbGet<Blob>(`blob:${a.id}`);
    overlayAssets.push(
      blob
        ? { ...a, url: URL.createObjectURL(blob) }
        : { ...a, url: "", offline: true }
    );
  }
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
    recipeId: proj.recipeId ?? null,
    bgKind: proj.bgKind ?? "black",
    bgColor: proj.bgColor ?? "#101014",
    masterAudio: cleanMaster(proj.masterAudio),
    locks: {
      video: !!proj.locks?.video,
      music: !!proj.locks?.music,
      text: !!proj.locks?.text,
    },
    bookmarks: proj.bookmarks ?? [],
  });
  return clips.length > 0 || audioClips.length > 0;
}

/** Restores the project the pointer says was open, migrating old saves. */
async function restoreProject(): Promise<boolean> {
  const pointer = readPointer();
  let proj: SavedProject | undefined = pointer
    ? await dbGet<SavedProject>(projectKey(pointer))
    : undefined;

  if (!proj || proj.version !== 1) {
    // Migration: the first releases kept a single project under "project".
    const legacy = await dbGet<SavedProject>("project");
    if (legacy && legacy.version === 1) {
      activeId = legacy.id ?? newId();
      activeName = legacy.name ?? DEFAULT_NAME;
      activeCreatedAt = legacy.createdAtMs ?? Date.now();
      setPointer(activeId);
      proj = {
        ...legacy,
        id: activeId,
        name: activeName,
        createdAtMs: activeCreatedAt,
        savedAtMs: Date.now(),
      };
      await dbSet(projectKey(activeId), proj);
      await dbDelete("project");
    }
  }

  if (!proj) {
    activeId = newId();
    activeName = DEFAULT_NAME;
    activeCreatedAt = Date.now();
    setPointer(activeId);
    return false;
  }

  activeId = proj.id ?? activeId ?? newId();
  syncName(proj.name ?? DEFAULT_NAME);
  activeCreatedAt = proj.createdAtMs ?? Date.now();
  setPointer(activeId);
  return applyRecord(proj);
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
          s.recipeId !== prev.recipeId ||
          s.bgKind !== prev.bgKind ||
          s.bgColor !== prev.bgColor ||
          s.masterAudio !== prev.masterAudio ||
          s.locks !== prev.locks ||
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

/** Clears the editor stores to an empty project (media URLs revoked). */
function resetStores() {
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
    recipeId: null,
    bgKind: "black",
    bgColor: "#101014",
    masterAudio: null,
    locks: { video: false, music: false, text: false },
    bookmarks: [],
  });
}

/** Waits for a pending autosave so the record on disk is current. */
export async function flushSave(): Promise<void> {
  clearTimeout(timer);
  // Nothing open yet: never invent a record from an empty editor.
  if (!activeId) return;
  await runSave();
}

async function records(): Promise<SavedProject[]> {
  const out: SavedProject[] = [];
  for (const key of await dbKeys()) {
    if (!key.startsWith(PROJECT_PREFIX)) continue;
    const rec = await dbGet<SavedProject>(key);
    if (rec && rec.version === 1) out.push(rec);
  }
  return out;
}

function summaryOf(rec: SavedProject): ProjectSummary {
  const id = rec.id ?? "";
  return summarise(
    rec.timeline ?? [],
    rec.aspect ?? "original",
    id,
    rec.name ?? DEFAULT_NAME,
    rec.createdAtMs ?? rec.savedAtMs ?? Date.now(),
    rec.savedAtMs ?? Date.now()
  );
}

/** Every project in the library, newest first. */
export async function listProjects(): Promise<ProjectSummary[]> {
  try {
    return sortSummaries((await records()).map(summaryOf));
  } catch {
    return [];
  }
}

/** Deletes media blobs no project points at any more. */
export async function gcMedia(): Promise<void> {
  try {
    const live = liveMediaKeys(await records());
    for (const key of await dbKeys()) {
      if (key.startsWith("blob:") && !live.has(key)) {
        await dbDelete(key);
        stored.delete(key);
      }
    }
  } catch {
    // storage is optional
  }
}

/** Saves the open project, resets the editor and opens a brand-new one. */
export async function createProject(name?: string): Promise<ProjectSummary> {
  await flushSave();
  const taken = (await records()).map((r) => r.name ?? DEFAULT_NAME);
  const id = newId();
  activeId = id;
  syncName(uniqueName(name ?? DEFAULT_NAME, taken));
  activeCreatedAt = Date.now();
  setPointer(id);
  resetStores();
  stored.clear();
  try {
    for (const k of await dbKeys()) {
      if (k.startsWith("blob:")) stored.add(k);
    }
  } catch {
    // ignore
  }
  const rec: SavedProject = {
    version: 2,
    id,
    name: activeName,
    createdAtMs: activeCreatedAt,
    savedAtMs: activeCreatedAt,
    aspect: "original",
    clips: [],
    audioClips: [],
    timeline: [],
    texts: [],
    audio: [],
  };
  await dbSet(projectKey(id), rec);
  return summaryOf(rec);
}

/** Backwards-compatible alias used by the old “New project” button. */
export async function newProject() {
  await createProject();
}

/** Opens a project from the library, replacing what is in the editor. */
export async function openProject(id: string): Promise<boolean> {
  if (id === activeId) return true;
  await flushSave();
  const rec = await dbGet<SavedProject>(projectKey(id));
  if (!rec || rec.version !== 1) return false;
  activeId = rec.id ?? id;
  syncName(rec.name ?? DEFAULT_NAME);
  activeCreatedAt = rec.createdAtMs ?? Date.now();
  setPointer(activeId);
  stored.clear();
  const loaded = await applyRecord(rec);
  schedule();
  return loaded;
}

export async function renameProject(id: string, name: string): Promise<boolean> {
  const clean = name.trim().slice(0, 60);
  if (!clean) return false;
  const rec = await dbGet<SavedProject>(projectKey(id));
  if (!rec) return false;
  const taken = (await records())
    .filter((r) => (r.id ?? "") !== id)
    .map((r) => r.name ?? DEFAULT_NAME);
  const finalName = uniqueName(clean, taken);
  await dbSet(projectKey(id), { ...rec, name: finalName, savedAtMs: Date.now() });
  if (id === activeId) syncName(finalName);
  return true;
}

export async function duplicateProject(id: string): Promise<ProjectSummary | null> {
  const rec = await dbGet<SavedProject>(projectKey(id));
  if (!rec) return null;
  const taken = (await records()).map((r) => r.name ?? DEFAULT_NAME);
  const copy: SavedProject = {
    ...rec,
    id: newId(),
    name: copyName(rec.name ?? DEFAULT_NAME, taken),
    createdAtMs: Date.now(),
    savedAtMs: Date.now(),
  };
  await dbSet(projectKey(copy.id!), copy);
  return summaryOf(copy);
}

/** Removes a project and any media only it used. */
export async function deleteProject(id: string): Promise<boolean> {
  const rec = await dbGet<SavedProject>(projectKey(id));
  if (!rec) return false;
  await dbDelete(projectKey(id));
  if (id === activeId) {
    const rest = sortSummaries((await records()).map(summaryOf));
    activeId = null;
    syncName(DEFAULT_NAME);
    activeCreatedAt = 0;
    setPointer(null);
    resetStores();
    if (rest[0]) await openProject(rest[0].id);
  }
  await gcMedia();
  return true;
}

/** Rough estimate of how much space this origin uses (bytes). */
export async function storageUsage(): Promise<{ used: number; quota: number }> {
  try {
    const est = await navigator.storage?.estimate?.();
    return { used: est?.usage ?? 0, quota: est?.quota ?? 0 };
  } catch {
    return { used: 0, quota: 0 };
  }
}

export { formatBytes };

/**
 * Drops a whole other project into the open timeline as one named group: the
 * media is linked (or copied, when the clip ids would clash) and every segment
 * is repointed at it. One undo removes the run again.
 */
export async function insertProjectSequence(sourceId: string): Promise<{
  ok: boolean;
  name?: string;
  clips: number;
  duration: number;
  error?: string;
}> {
  if (sourceId === activeId) {
    return { ok: false, clips: 0, duration: 0, error: "That is the project already open." };
  }
  const rec = await dbGet<SavedProject>(projectKey(sourceId));
  if (!rec || rec.version !== 1) {
    return { ok: false, clips: 0, duration: 0, error: "That project could not be read." };
  }
  const st = useEditorStore.getState();
  const run = await readRun(rec, {
    name: rec.name ?? "Sequence",
    groupId: undefined,
    sourceId: sourceId,
    takenClipIds: st.clips.map((c) => c.id),
    have: new Set(st.clips.map((c) => c.id)),
  });
  if (!run.ok) {
    return { ok: false, clips: 0, duration: 0, error: run.error };
  }

  useEditorStore
    .getState()
    .insertSequence(run.clips, run.segments);
  schedule();
  return {
    ok: true,
    name: rec.name ?? "Sequence",
    clips: run.segments.length,
    duration: run.duration,
  };
}

/** A run read out of a project record, ready to be placed on the timeline. */
type RunRead =
  | { ok: true; clips: Clip[]; segments: Segment[]; duration: number }
  | { ok: false; error: string };

/**
 * Copies a project's timeline into the open one: fresh clip ids for everything
 * that would clash (media is reused by key when the id is free), and every
 * segment tagged with the project it came from so the run stays linked.
 */
async function readRun(
  rec: SavedProject,
  opts: {
    name: string;
    /** Keep this group when re-reading a linked run (undefined = new group). */
    groupId?: string;
    sourceId: string;
    takenClipIds: string[];
    /** Clips the editor already has, so their media is not read twice. */
    have: Set<string>;
  }
): Promise<RunRead> {
  const plan = planSequence({
    timeline: rec.timeline,
    clips: rec.clips,
    takenClipIds: opts.takenClipIds,
    makeId: newId,
    name: opts.name,
    groupId: opts.groupId,
  });
  if (!plan) {
    return {
      ok: false,
      error:
        rec.timeline.length === 0 ? "That project is empty." : "Its media is missing.",
    };
  }

  // Reuse the source clip id whenever it is free, so nothing is copied at all.
  const existing = new Set(opts.takenClipIds);
  const reuse = new Map<string, string>();
  for (const pair of plan.clipMap) {
    if (!existing.has(pair.from)) reuse.set(pair.to, pair.from);
  }
  const segments: Segment[] = plan.segments.map((seg) => ({
    ...seg,
    clipId: reuse.get(seg.clipId) ?? seg.clipId,
    seqFrom: opts.sourceId,
  }));
  const clipMap = plan.clipMap.map((pair) => ({
    from: pair.from,
    to: reuse.get(pair.to) ?? pair.to,
  }));

  const clips: Clip[] = [];
  for (const pair of clipMap) {
    if (opts.have.has(pair.to)) continue;
    const meta = rec.clips.find((c) => c.id === pair.from);
    if (!meta) continue;
    const own = await dbGet<Blob>(`blob:${pair.to}`);
    const blob = own ?? (pair.from !== pair.to ? await dbGet<Blob>(`blob:${pair.from}`) : null);
    if (!blob) {
      return { ok: false, error: "A clip file is missing." };
    }
    if (!own) {
      await dbSet(`blob:${pair.to}`, blob);
      stored.add(`blob:${pair.to}`);
    }
    clips.push({
      id: pair.to,
      name: meta.name,
      url: URL.createObjectURL(blob),
      width: meta.width,
      height: meta.height,
      duration: meta.duration,
    });
  }
  return { ok: true, clips, segments, duration: plan.duration };
}

/**
 * Re-reads a linked sequence from its source project and swaps it in where it
 * stands. The rest of the edit keeps its order, and one undo brings the old run
 * back — so a sequence really behaves like a nested project.
 */
export async function refreshSequence(groupId: string): Promise<{
  ok: boolean;
  name?: string;
  added?: number;
  removed?: number;
  dropped?: number;
  duration?: number;
  error?: string;
}> {
  const st = useEditorStore.getState();
  const group = seqGroups(st.timeline).find((g) => g.id === groupId);
  if (!group) {
    return { ok: false, error: "That sequence is not on the timeline any more." };
  }
  if (!group.seqFrom) {
    return { ok: false, error: "This sequence is not linked to a project." };
  }
  if (group.seqFrom === activeId) {
    return { ok: false, error: "A project cannot contain itself." };
  }
  const rec = await dbGet<SavedProject>(projectKey(group.seqFrom));
  if (!rec || rec.version !== 1) {
    return { ok: false, error: "The source project could not be read." };
  }
  const oldIds = new Set(
    st.timeline.filter((x) => x.groupId === groupId).map((x) => x.clipId)
  );
  // The old run is about to be replaced, so its media ids are free to reuse.
  const taken = st.clips.filter((c) => !oldIds.has(c.id)).map((c) => c.id);
  const run = await readRun(rec, {
    name: group.name,
    groupId,
    sourceId: group.seqFrom,
    takenClipIds: taken,
    have: new Set(st.clips.filter((c) => !oldIds.has(c.id)).map((c) => c.id)),
  });
  if (!run.ok) {
    return { ok: false, error: run.error };
  }
  const counts = useEditorStore.getState().applySequenceRun({
    groupId,
    segments: run.segments,
    clips: run.clips,
  });
  schedule();
  return {
    ok: true,
    name: rec.name ?? group.name,
    duration: run.duration,
    ...counts,
  };
}

/**
 * Saves a run of clips (a folded sequence, or any selection) as its own project
 * in the library. The media is shared by key, so this costs no extra storage,
 * and the editor keeps working on the project that is already open.
 */
export async function saveSelectionAsProject(
  segmentIds: string[],
  name: string
): Promise<{ ok: boolean; name?: string; duration?: number; error?: string }> {
  await flushSave();
  const st = useEditorStore.getState();
  const extraction = extractSequence(st.timeline, segmentIds);
  if (!extraction) return { ok: false, error: "Nothing selected." };
  const clips = extraction.clipIds
    .map((id) => st.clips.find((c) => c.id === id))
    .filter((c): c is Clip => !!c);
  if (clips.length !== extraction.clipIds.length) {
    return { ok: false, error: "A clip file is missing." };
  }
  const taken = (await records()).map((r) => r.name ?? DEFAULT_NAME);
  const id = newId();
  const p = useProjectStore.getState();
  const now = Date.now();
  const record: SavedProject = {
    version: 2,
    id,
    name: uniqueName(name.trim() || "Sequence", taken),
    createdAtMs: now,
    savedAtMs: now,
    aspect: p.aspect,
    clips: clips.map((c) => ({
      id: c.id,
      name: c.name,
      width: c.width,
      height: c.height,
      duration: c.duration,
    })),
    audioClips: [],
    timeline: extraction.segments,
    texts: [],
    audio: [],
    bgKind: p.bgKind,
    bgColor: p.bgColor,
  };
  await dbSet(projectKey(id), record);
  return { ok: true, name: record.name, duration: extraction.duration };
}
