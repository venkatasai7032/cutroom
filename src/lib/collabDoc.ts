/** Pure helpers behind the local live-session sync. */

export type MediaMeta = {
  id: string;
  name: string;
  duration: number;
  width?: number;
  height?: number;
  kind?: "image" | "video";
};

export type Doc = {
  timeline: unknown[];
  texts: unknown[];
  audio: unknown[];
  overlays: unknown[];
  adjustments: unknown[];
  clips: MediaMeta[];
  audioClips: MediaMeta[];
  overlayAssets: MediaMeta[];
};

type DocState = {
  timeline: unknown[];
  texts: unknown[];
  audio: unknown[];
  overlays: unknown[];
  adjustments: unknown[];
  clips: { id: string; name: string; duration: number; width: number; height: number }[];
  audioClips: { id: string; name: string; duration: number }[];
  overlayAssets: {
    id: string;
    name: string;
    kind: "image" | "video";
    width: number;
    height: number;
    duration: number;
  }[];
};

/** The part of the editor state a peer needs, without blob URLs. */
export function pickDoc(s: DocState): Doc {
  return {
    timeline: s.timeline,
    texts: s.texts,
    audio: s.audio,
    overlays: s.overlays,
    adjustments: s.adjustments,
    clips: s.clips.map((c) => ({
      id: c.id,
      name: c.name,
      duration: c.duration,
      width: c.width,
      height: c.height,
    })),
    audioClips: s.audioClips.map((a) => ({
      id: a.id,
      name: a.name,
      duration: a.duration,
    })),
    overlayAssets: s.overlayAssets.map((a) => ({
      id: a.id,
      name: a.name,
      kind: a.kind,
      width: a.width,
      height: a.height,
      duration: a.duration,
    })),
  };
}

export function docSignature(doc: Doc): string {
  return JSON.stringify(doc);
}

/** Ids the local tab does not have yet — its media has to come from IndexedDB. */
export function missingMedia(
  local: { id: string }[],
  incoming: { id: string }[]
): string[] {
  const have = new Set(local.map((m) => m.id));
  return incoming.filter((m) => !have.has(m.id)).map((m) => m.id);
}

/** True when a doc carries no editable content (fresh project). */
export function isEmptyDoc(doc: Doc): boolean {
  return (
    doc.timeline.length === 0 &&
    doc.texts.length === 0 &&
    doc.audio.length === 0 &&
    doc.overlays.length === 0 &&
    doc.adjustments.length === 0
  );
}
