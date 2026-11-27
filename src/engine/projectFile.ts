/**
 * Share a project as a single self-contained file (".cutroom.json").
 *
 * No server, no share links that magically work — media is embedded base64,
 * so the file can be sent over WhatsApp/Drive/email and re-opened anywhere
 * the editor runs. Sizes: base64 inflates bytes by ~33%; video-heavy projects
 * make big files (that's the honest trade-off of a serverless share).
 */

import { useEditorStore } from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";
import type { AspectId } from "../lib/aspect";

const APP_TAG = "cutroom-project";
const VERSION = 1;

type MediaEntry = {
  id: string;
  name: string;
  width?: number;
  height?: number;
  duration: number;
  mime: string;
  base64: string;
};

type ProjectFile = {
  version: number;
  app: string;
  aspect: AspectId;
  bgFill: "blur" | "black";
  letterbox?: boolean;
  timecode?: boolean;
  master?: number;
  duck?: boolean;
  clips: MediaEntry[];
  audioClips: MediaEntry[];
  overlayAssets: (MediaEntry & { kind: "image" | "video" })[];
  timeline: unknown[];
  texts: unknown[];
  audio: unknown[];
  overlays: unknown[];
  markers?: unknown[];
};

function bufToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(out);
}

function base64ToBlob(base64: string, mime: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function embed(
  m: { id: string; name: string; url: string; duration: number; width?: number; height?: number }
): Promise<MediaEntry | null> {
  try {
    const blob = await (await fetch(m.url)).blob();
    return {
      id: m.id,
      name: m.name,
      width: m.width,
      height: m.height,
      duration: m.duration,
      mime: blob.type || "application/octet-stream",
      base64: bufToBase64(await blob.arrayBuffer()),
    };
  } catch {
    return null; // e.g. expired object URL — skip, don't kill the export
  }
}

export async function buildProjectFile(
  onStatus?: (message: string) => void
): Promise<{ blob: Blob; name: string; skipped: number }> {
  const s = useEditorStore.getState();
  const p = useProjectStore.getState();

  onStatus?.("Bundling media…");
  let skipped = 0;
  const embedOr = async (
    m: Parameters<typeof embed>[0]
  ): Promise<MediaEntry | null> => {
    const r = await embed(m);
    if (!r) skipped++;
    return r;
  };

  const clips: MediaEntry[] = [];
  for (const m of s.clips) {
    const r = await embedOr(m);
    if (r) clips.push(r);
  }
  const audioClips: MediaEntry[] = [];
  for (const m of s.audioClips) {
    const r = await embedOr(m);
    if (r) audioClips.push(r);
  }
  const overlayAssets: ProjectFile["overlayAssets"] = [];
  for (const m of s.overlayAssets) {
    const r = await embedOr(m);
    if (r) overlayAssets.push({ ...r, kind: m.kind });
  }

  const file: ProjectFile = {
    version: VERSION,
    app: APP_TAG,
    aspect: p.aspect,
    bgFill: p.bgFill,
    letterbox: p.letterbox,
    timecode: p.timecode,
    master: s.master,
    duck: s.duck,
    clips,
    audioClips,
    overlayAssets,
    timeline: s.timeline,
    texts: s.texts,
    audio: s.audio,
    overlays: s.overlays,
    markers: s.markers,
  };
  onStatus?.("Writing project file…");
  const blob = new Blob([JSON.stringify(file)], {
    type: "application/json",
  });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  return { blob, name: `cutroom-project-${stamp}.cutroom.json`, skipped };
}

export async function loadProjectFile(file: File): Promise<{
  skipped: number;
}> {
  const text = await file.text();
  let parsed: ProjectFile;
  try {
    parsed = JSON.parse(text) as ProjectFile;
  } catch {
    throw new Error("Not a valid Cutroom project file (bad JSON).");
  }
  if (parsed.app !== APP_TAG || parsed.version !== VERSION) {
    throw new Error("Not a Cutroom project file (app/version mismatch).");
  }

  let skipped = 0;
  const toUrl = (m: MediaEntry): string | null => {
    try {
      return URL.createObjectURL(base64ToBlob(m.base64, m.mime));
    } catch {
      skipped++;
      return null;
    }
  };

  const clips = parsed.clips.flatMap((m) => {
    const url = toUrl(m);
    return url
      ? [{
          id: m.id,
          name: m.name,
          width: m.width ?? 1280,
          height: m.height ?? 720,
          duration: m.duration,
          url,
        }]
      : [];
  });
  const audioClips = parsed.audioClips.flatMap((m) => {
    const url = toUrl(m);
    return url
      ? [{ id: m.id, name: m.name, duration: m.duration, url }]
      : [];
  });
  const overlayAssets = parsed.overlayAssets.flatMap((m) => {
    const url = toUrl(m);
    return url
      ? [{
          id: m.id,
          name: m.name,
          kind: m.kind,
          width: m.width ?? 512,
          height: m.height ?? 512,
          duration: m.duration ?? 0,
          url,
        }]
      : [];
  });

  const clipIds = new Set(clips.map((c) => c.id));
  const audioIds = new Set(audioClips.map((a) => a.id));
  const assetIds = new Set(overlayAssets.map((a) => a.id));

  const s = useEditorStore.getState();
  // Free old object URLs before replacing the project.
  [...s.clips, ...s.audioClips, ...s.overlayAssets].forEach((m) =>
    URL.revokeObjectURL(m.url)
  );

  useEditorStore.setState({
    clips,
    audioClips,
    overlayAssets,
    timeline: (parsed.timeline as { clipId: string }[]).filter((x) =>
      clipIds.has(x.clipId)
    ) as never[],
    texts: parsed.texts as never[],
    audio: (parsed.audio as { audioId: string }[]).filter((x) =>
      audioIds.has(x.audioId)
    ) as never[],
    overlays: (parsed.overlays as { assetId: string }[]).filter((x) =>
      assetIds.has(x.assetId)
    ) as never[],
    markers: (parsed.markers ?? []) as never[],
    selectedSegmentId: null,
    selectedTextId: null,
    selectedAudioId: null,
    selectedOverlayId: null,
    playhead: 0,
    isPlaying: false,
    past: [],
    future: [],
    master: parsed.master ?? 1,
    duck: parsed.duck ?? false,
  });
  useProjectStore.setState({
    aspect: parsed.aspect ?? "original",
    bgFill: parsed.bgFill ?? "blur",
    letterbox: parsed.letterbox ?? false,
    timecode: parsed.timecode ?? false,
  });
  return { skipped };
}
