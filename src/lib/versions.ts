export type VersionEntry = {
  id: string;
  at: number;
  /** Short human summary, e.g. "5 clips · 12 texts". */
  summary: string;
  auto: boolean;
};

export const MAX_VERSIONS = 12;

/** Keeps the newest `max` versions, newest first. */
export function pruneVersions(list: VersionEntry[], max = MAX_VERSIONS): VersionEntry[] {
  return [...list].sort((a, b) => b.at - a.at).slice(0, Math.max(1, max));
}

export function formatVersionTime(at: number, now = Date.now()): string {
  const diff = Math.max(0, now - at) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  const d = new Date(at);
  return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export function describeDoc(doc: {
  timeline: unknown[];
  texts: unknown[];
  audio: unknown[];
  overlays: unknown[];
  adjustments: unknown[];
}): string {
  const parts = [
    `${doc.timeline.length} clip${doc.timeline.length === 1 ? "" : "s"}`,
    `${doc.texts.length} text${doc.texts.length === 1 ? "" : "s"}`,
  ];
  if (doc.audio.length) parts.push(`${doc.audio.length} audio`);
  if (doc.overlays.length) parts.push(`${doc.overlays.length} layer${doc.overlays.length === 1 ? "" : "s"}`);
  if (doc.adjustments.length) parts.push(`${doc.adjustments.length} adjust`);
  return parts.join(" · ");
}
