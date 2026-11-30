/**
 * Relinking lost media. The project keeps a clip even when its file is gone
 * (see `applyRecord`), and this module turns a newly picked file back into that
 * clip: it reads the real length and size, checks it against what the edit
 * expected, stores the blob under the same id and repoints the clip.
 */
import { dbSet } from "../lib/db";
import {
  checkRelink,
  kindOfFile,
  sameName,
  type MediaKind,
  type RelinkCheck,
  type RelinkTarget,
} from "../lib/relink";
import { useEditorStore } from "../store/editorStore";
import { rememberBlob } from "./persist";

export type MediaProbe = { duration: number; width: number; height: number };
export type RelinkError = "not-found" | "storage";

export type RelinkOutcome = {
  id: string;
  name: string;
  ok: boolean;
  check: RelinkCheck;
  /** Timeline items the new file no longer covers. */
  dropped: number;
  trimmed: number;
  error?: RelinkError;
};

const EMPTY_CHECK: RelinkCheck = { ok: false, issue: "unknown", shortfall: 0, notes: [] };

function settle(
  make: (done: (probe: MediaProbe) => void) => () => void
): Promise<MediaProbe> {
  return new Promise((resolve) => {
    let finished = false;
    let cleanup = () => {};
    const done = (probe: MediaProbe) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      cleanup();
      resolve(probe);
    };
    // A file the browser cannot decode must not hang the panel.
    const timer = setTimeout(() => done({ duration: 0, width: 0, height: 0 }), 6000);
    cleanup = make(done);
  });
}

/** Reads length and frame size of a file without importing it. */
export function probeFile(file: File, kind: MediaKind): Promise<MediaProbe> {
  const url = URL.createObjectURL(file);
  const finish = (probe: MediaProbe, onDone: (p: MediaProbe) => void) => {
    URL.revokeObjectURL(url);
    onDone(probe);
  };

  if (kind === "image") {
    return settle((done) => {
      const img = new Image();
      img.onload = () =>
        finish({ duration: 0, width: img.naturalWidth, height: img.naturalHeight }, done);
      img.onerror = () => finish({ duration: 0, width: 0, height: 0 }, done);
      img.src = url;
      return () => {
        img.onload = null;
        img.onerror = null;
      };
    });
  }

  return settle((done) => {
    const el = document.createElement(kind === "audio" ? "audio" : "video") as
      | HTMLAudioElement
      | HTMLVideoElement;
    el.preload = "metadata";
    const read = () => {
      const v = el as HTMLVideoElement;
      const raw = el.duration;
      return {
        duration: Number.isFinite(raw) ? raw : 0,
        width: v.videoWidth ?? 0,
        height: v.videoHeight ?? 0,
      };
    };
    el.onloadedmetadata = () => finish(read(), done);
    el.onerror = () => finish({ duration: 0, width: 0, height: 0 }, done);
    el.src = url;
    el.load?.();
    return () => {
      el.onloadedmetadata = null;
      el.onerror = null;
      el.src = "";
    };
  });
}

/** The lost-media slot behind an id, if it still exists. */
export function relinkTarget(id: string): RelinkTarget | null {
  const s = useEditorStore.getState();
  const clip = s.clips.find((c) => c.id === id);
  if (clip) {
    return {
      id,
      name: clip.name,
      kind: "video",
      duration: clip.duration,
      width: clip.width,
      height: clip.height,
    };
  }
  const music = s.audioClips.find((a) => a.id === id);
  if (music) {
    return { id, name: music.name, kind: "audio", duration: music.duration };
  }
  const asset = s.overlayAssets.find((a) => a.id === id);
  if (asset) {
    return {
      id,
      name: asset.name,
      kind: asset.kind,
      duration: asset.duration,
      width: asset.width,
      height: asset.height,
    };
  }
  return null;
}

/** Gives one lost clip its file back, trimming the edit if the file is shorter. */
export async function relinkMedia(id: string, file: File): Promise<RelinkOutcome> {
  const target = relinkTarget(id);
  if (!target) {
    return {
      id,
      name: file.name,
      ok: false,
      check: EMPTY_CHECK,
      dropped: 0,
      trimmed: 0,
      error: "not-found",
    };
  }

  const kind = kindOfFile(file.name, file.type);
  const probe = await probeFile(file, kind ?? target.kind);
  const check = checkRelink(target, {
    name: file.name,
    kind,
    duration: probe.duration,
    width: probe.width,
    height: probe.height,
  });
  if (!check.ok) {
    return {
      id,
      name: target.name,
      ok: false,
      check,
      dropped: 0,
      trimmed: 0,
    };
  }

  try {
    await dbSet(`blob:${id}`, file);
    rememberBlob(id);
  } catch {
    return {
      id,
      name: target.name,
      ok: false,
      check,
      dropped: 0,
      trimmed: 0,
      error: "storage",
    };
  }

  const url = URL.createObjectURL(file);
  const counts = useEditorStore.getState().applyRelink({
    id,
    url,
    name: file.name,
    duration: probe.duration > 0 ? probe.duration : undefined,
    width: probe.width > 0 ? probe.width : undefined,
    height: probe.height > 0 ? probe.height : undefined,
  });
  return {
    id,
    name: target.name,
    ok: true,
    check,
    dropped: counts.dropped,
    trimmed: counts.trimmed,
  };
}

/**
 * Matches a batch of picked files to lost clips by file name — the usual case
 * after opening the project on another device with the whole folder at hand.
 */
export async function relinkByNames(
  ids: string[],
  files: File[]
): Promise<{ outcomes: RelinkOutcome[]; unmatched: string[] }> {
  const outcomes: RelinkOutcome[] = [];
  const used = new Set<File>();
  const unmatched: string[] = [];
  for (const id of ids) {
    const target = relinkTarget(id);
    if (!target) {
      unmatched.push(id);
      continue;
    }
    const file = files.find((f) => !used.has(f) && sameName(f.name, target.name));
    if (!file) {
      unmatched.push(target.name);
      continue;
    }
    used.add(file);
    outcomes.push(await relinkMedia(id, file));
  }
  return { outcomes, unmatched };
}
