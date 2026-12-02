/**
 * Project library helpers — pure functions shared by the editor and the
 * projects dashboard. The media itself lives in IndexedDB; this module only
 * deals with records, names and summaries.
 */
import { sequenceDuration } from "./roll";

export type ProjectSummary = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  clips: number;
  duration: number;
  aspect: string;
};

export const PROJECT_PREFIX = "proj:";
export const CURRENT_KEY = "cutroom-current-project";
export const DEFAULT_NAME = "Untitled project";

export const projectKey = (id: string) => `${PROJECT_PREFIX}${id}`;

/** Short, sortable-enough id that never collides with a timestamp in practice. */
export function newId(now = Date.now(), rand = Math.random): string {
  const rnd = Math.floor(rand() * 36 ** 5)
    .toString(36)
    .padStart(5, "0");
  return `p${now.toString(36)}${rnd}`;
}

/** "Untitled project", then "Untitled project 2", … skipping taken names. */
export function uniqueName(base: string, taken: string[]): string {
  const clean = base.trim().slice(0, 60) || DEFAULT_NAME;
  const set = new Set(taken.map((t) => t.trim()));
  if (!set.has(clean)) return clean;
  for (let i = 2; i < 500; i++) {
    const next = `${clean} ${i}`;
    if (!set.has(next)) return next;
  }
  return `${clean} ${Date.now().toString(36)}`;
}

/** A copy name that does not clash: "Reel", "Reel copy", "Reel copy 2". */
export function copyName(name: string, taken: string[]): string {
  return uniqueName(`${name.trim() || DEFAULT_NAME} copy`, taken);
}

export function sortSummaries(list: ProjectSummary[]): ProjectSummary[] {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const mb = bytes / 1_000_000;
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  if (mb < 1000) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1000).toFixed(1)} GB`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** "just now", "5 min ago", "2 h ago", "3 days ago", then a short date. */
export function relativeTime(ms: number, now = Date.now(), lang: "en" | "te" = "en"): string {
  const diff = Math.max(0, now - ms);
  const min = Math.floor(diff / 60000);
  const te = lang === "te";
  if (min < 1) return te ? "ఇప్పుడే" : "just now";
  if (min < 60) return te ? `${min} నిమి క్రితం` : `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return te ? `${hours} గం క్రితం` : `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return te ? `${days} రోజుల క్రితం` : `${days} day${days === 1 ? "" : "s"} ago`;
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

/** Trimmed summary built from a saved timeline. */
export function summarise(
  timeline: { start: number; end: number; speed?: number }[],
  aspect: string,
  id: string,
  name: string,
  createdAt: number,
  updatedAt: number
): ProjectSummary {
  return {
    id,
    name,
    createdAt,
    updatedAt,
    clips: timeline.length,
    duration: sequenceDuration(timeline as never),
    aspect,
  };
}

/** Media ids referenced anywhere in a saved project record. */
export function mediaIdsOf(project: {
  clips?: { id: string }[];
  audioClips?: { id: string }[];
  overlayAssets?: { id: string }[];
}): string[] {
  return [
    ...(project.clips ?? []).map((c) => c.id),
    ...(project.audioClips ?? []).map((a) => a.id),
    ...(project.overlayAssets ?? []).map((a) => a.id),
  ];
}

/** Blob keys that are still referenced by at least one project. */
export function liveMediaKeys(projects: Parameters<typeof mediaIdsOf>[0][]): Set<string> {
  const live = new Set<string>();
  for (const p of projects) for (const id of mediaIdsOf(p)) live.add(`blob:${id}`);
  return live;
}
