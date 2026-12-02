/**
 * Relinking: a project can outlive its media (another browser, cleared storage,
 * a file the tab could not load). Instead of dropping the clip, the edit keeps
 * it as an offline placeholder and this module decides whether a newly picked
 * file can take its place — and how much of the old edit it still covers.
 *
 * All maths here is pure so it can be checked outside the browser.
 */
export type MediaKind = "video" | "audio" | "image";

const VIDEO_EXT = [
  "mp4",
  "m4v",
  "mov",
  "webm",
  "mkv",
  "avi",
  "ogv",
  "ts",
  "mts",
];
const AUDIO_EXT = ["mp3", "wav", "m4a", "aac", "ogg", "oga", "flac", "opus", "weba"];
const IMAGE_EXT = ["png", "jpg", "jpeg", "webp", "gif", "avif", "bmp", "heic"];

/** Best guess at what kind of media a file is, from its type or its name. */
export function kindOfFile(name: string, mime = ""): MediaKind | null {
  const m = mime.toLowerCase();
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m.startsWith("image/")) return "image";
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (AUDIO_EXT.includes(ext)) return "audio";
  if (IMAGE_EXT.includes(ext)) return "image";
  return null;
}

/** The file picker filter for a slot. */
export function acceptFor(kind: MediaKind): string {
  return kind === "video" ? "video/*" : kind === "audio" ? "audio/*" : "image/*";
}

/** Only the file name, for matching a picked file against a lost one. */
export function baseName(name: string): string {
  return name.split(/[\\/]/).pop() ?? name;
}

/** Loose comparison so "Clip 1.MP4" still matches "clip 1.mp4". */
export function sameName(a: string, b: string): boolean {
  return baseName(a).trim().toLowerCase() === baseName(b).trim().toLowerCase();
}

export type RelinkTarget = {
  id: string;
  name: string;
  kind: MediaKind;
  /** Source seconds the edit was built around. */
  duration: number;
  width?: number;
  height?: number;
};

export type PickedMedia = {
  name: string;
  kind: MediaKind | null;
  /** 0 when the browser could not read the file. */
  duration: number;
  width?: number;
  height?: number;
};

/** Why a pick cannot be used at all. */
export type RelinkIssue = "unknown" | "kind" | "empty";

export type RelinkNote = { code: "shorter" | "longer" | "size" };

export type RelinkCheck = {
  ok: boolean;
  issue?: RelinkIssue;
  /** Seconds of the edit the new file no longer covers (0 when it fits). */
  shortfall: number;
  notes: RelinkNote[];
};

const EPS = 0.05;

/**
 * Can this file stand in for the lost one? A video slot needs a video, music
 * needs audio, and a still needs an image — anything else is a mistake worth
 * stopping before it rewrites the edit.
 */
export function checkRelink(
  target: RelinkTarget,
  picked: PickedMedia
): RelinkCheck {
  if (!picked.kind) {
    return { ok: false, issue: "unknown", shortfall: 0, notes: [] };
  }
  if (picked.kind !== target.kind) {
    return { ok: false, issue: "kind", shortfall: 0, notes: [] };
  }
  if (target.kind !== "image" && !(picked.duration > 0)) {
    return { ok: false, issue: "empty", shortfall: 0, notes: [] };
  }
  const shortfall = Math.max(0, target.duration - picked.duration);
  const notes: RelinkNote[] = [];
  if (shortfall > EPS) notes.push({ code: "shorter" });
  else if (picked.duration - target.duration > 0.5) notes.push({ code: "longer" });
  if (
    target.width &&
    target.height &&
    picked.width &&
    picked.height
  ) {
    const was = target.width / target.height;
    const now = picked.width / picked.height;
    if (Math.abs(was - now) / was > 0.02) notes.push({ code: "size" });
  }
  return { ok: true, shortfall, notes };
}

export type ClampResult<T> = {
  items: T[];
  /** Items that fell entirely outside the new file. */
  dropped: number;
  /** Items shortened to fit. */
  trimmed: number;
};

/**
 * Keeps only the part of the cut list the new file still covers. A shorter
 * relink therefore trims the tail of its clips instead of freezing on a frame.
 */
export function clampTimeline<T extends { clipId: string; start: number; end: number }>(
  timeline: T[],
  clipId: string,
  newDuration: number
): ClampResult<T> {
  const items: T[] = [];
  let dropped = 0;
  let trimmed = 0;
  for (const seg of timeline) {
    if (seg.clipId !== clipId) {
      items.push(seg);
      continue;
    }
    if (seg.start >= newDuration - EPS || seg.end <= seg.start) {
      dropped++;
      continue;
    }
    if (seg.end > newDuration) {
      trimmed++;
      items.push({ ...seg, end: newDuration });
      continue;
    }
    items.push(seg);
  }
  return { items, dropped, trimmed };
}

/** Same idea for music / voice-over items: trim, or drop what no longer fits. */
export function clampAudio<
  T extends { audioId: string; offset: number; duration: number }
>(audio: T[], audioId: string, newDuration: number): ClampResult<T> {
  const items: T[] = [];
  let dropped = 0;
  let trimmed = 0;
  for (const item of audio) {
    if (item.audioId !== audioId) {
      items.push(item);
      continue;
    }
    const room = newDuration - item.offset;
    if (room <= EPS) {
      dropped++;
      continue;
    }
    if (item.duration > room) {
      trimmed++;
      items.push({ ...item, duration: room });
      continue;
    }
    items.push(item);
  }
  return { items, dropped, trimmed };
}

/** And for overlays, which own their own source offset. */
export function clampOverlays<
  T extends { assetId: string; offset: number; duration: number }
>(overlays: T[], assetId: string, newDuration: number): ClampResult<T> {
  const items: T[] = [];
  let dropped = 0;
  let trimmed = 0;
  for (const item of overlays) {
    if (item.assetId !== assetId) {
      items.push(item);
      continue;
    }
    const room = newDuration - item.offset;
    if (room <= EPS) {
      dropped++;
      continue;
    }
    if (item.duration > room) {
      trimmed++;
      items.push({ ...item, duration: room });
      continue;
    }
    items.push(item);
  }
  return { items, dropped, trimmed };
}

/** True when this clip / asset has no media behind it right now. */
export function isOffline(media: { url?: string; offline?: boolean }): boolean {
  return !!media.offline || !media.url;
}

/** Names of offline clips the timeline actually uses. */
export function offlineClips(
  timeline: { clipId: string }[],
  clips: { id: string; name: string; url?: string; offline?: boolean }[]
): string[] {
  const used = new Set(timeline.map((s) => s.clipId));
  return clips
    .filter((c) => used.has(c.id) && isOffline(c))
    .map((c) => c.name);
}

/** Names of offline music / voice-over files that are placed on the timeline. */
export function offlineAudio(
  audio: { audioId: string }[],
  clips: { id: string; name: string; url?: string; offline?: boolean }[]
): string[] {
  const used = new Set(audio.map((a) => a.audioId));
  return clips
    .filter((c) => used.has(c.id) && isOffline(c))
    .map((c) => c.name);
}
