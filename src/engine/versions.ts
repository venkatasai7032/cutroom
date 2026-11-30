"use client";

import { useEditorStore, type Clip, type AudioClip, type OverlayAsset } from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";
import { dbDelete, dbGet, dbKeys, dbSet } from "../lib/db";
import { pickDoc, type Doc } from "../lib/collabDoc";
import {
  describeDoc,
  pruneVersions,
  type VersionEntry,
} from "../lib/versions";

type Snapshot = {
  entry: VersionEntry;
  doc: Doc;
  aspect: string;
  markers: number[];
  beats: number[];
  bpm: number;
  beatSnap: boolean;
  duckMusic: boolean;
  voiceEnhance: boolean;
};

const KEY = (id: string) => `ver:${id}`;

function currentSnapshot(auto: boolean): Snapshot {
  const s = useEditorStore.getState();
  const p = useProjectStore.getState();
  const at = Date.now();
  const doc = pickDoc(s);
  return {
    entry: {
      id: `v${at}-${Math.random().toString(36).slice(2, 6)}`,
      at,
      summary: describeDoc(doc as never),
      auto,
    },
    doc,
    aspect: p.aspect,
    markers: p.markers,
    beats: p.beats,
    bpm: p.bpm,
    beatSnap: p.beatSnap,
    duckMusic: p.duckMusic,
    voiceEnhance: p.voiceEnhance,
  };
}

async function readAll(): Promise<Snapshot[]> {
  const keys = (await dbKeys()).filter((k) => k.startsWith("ver:"));
  const out: Snapshot[] = [];
  for (const k of keys) {
    const snap = await dbGet<Snapshot>(k);
    if (snap?.entry) out.push(snap);
  }
  return out.sort((a, b) => b.entry.at - a.entry.at);
}

/** Saves the current edit list as a version and trims the oldest entries. */
export async function saveVersion(auto = false): Promise<VersionEntry> {
  const snap = currentSnapshot(auto);
  const all = await readAll();
  const same = all[0] && JSON.stringify(all[0].doc) === JSON.stringify(snap.doc);
  if (same) return all[0].entry;
  await dbSet(KEY(snap.entry.id), snap);
  const keep = pruneVersions([snap.entry, ...all.map((a) => a.entry)]);
  const keepIds = new Set(keep.map((k) => k.id));
  for (const s of all) {
    if (!keepIds.has(s.entry.id)) await dbDelete(KEY(s.entry.id));
  }
  return snap.entry;
}

export async function listVersions(): Promise<VersionEntry[]> {
  const all = await readAll();
  return all.map((a) => a.entry);
}

function urlFor(id: string): Promise<string | null> {
  return dbGet<Blob>(`blob:${id}`).then((b) => (b ? URL.createObjectURL(b) : null));
}

export async function restoreVersion(id: string): Promise<boolean> {
  const snap = await dbGet<Snapshot>(KEY(id));
  if (!snap) return false;
  const st = useEditorStore.getState();
  const clips: Clip[] = [...st.clips];
  const audioClips: AudioClip[] = [...st.audioClips];
  const overlayAssets: OverlayAsset[] = [...st.overlayAssets];
  const haveClip = new Set(clips.map((c) => c.id));
  for (const meta of snap.doc.clips) {
    if (haveClip.has(meta.id)) continue;
    const url = await urlFor(meta.id);
    if (!url) continue;
    clips.push({
      id: meta.id,
      name: meta.name,
      url,
      duration: meta.duration,
      width: meta.width ?? 0,
      height: meta.height ?? 0,
    });
  }
  const haveAudio = new Set(audioClips.map((a) => a.id));
  for (const meta of snap.doc.audioClips) {
    if (haveAudio.has(meta.id)) continue;
    const url = await urlFor(meta.id);
    if (!url) continue;
    audioClips.push({ id: meta.id, name: meta.name, url, duration: meta.duration });
  }
  const haveAsset = new Set(overlayAssets.map((a) => a.id));
  for (const meta of snap.doc.overlayAssets) {
    if (haveAsset.has(meta.id)) continue;
    const url = await urlFor(meta.id);
    if (!url) continue;
    overlayAssets.push({
      id: meta.id,
      name: meta.name,
      url,
      kind: meta.kind ?? "image",
      width: meta.width ?? 0,
      height: meta.height ?? 0,
      duration: meta.duration,
    });
  }

  useEditorStore.setState({
    clips,
    audioClips,
    overlayAssets,
    timeline: snap.doc.timeline as never,
    texts: snap.doc.texts as never,
    audio: snap.doc.audio as never,
    overlays: snap.doc.overlays as never,
    adjustments: snap.doc.adjustments as never,
    past: [],
    future: [],
    playhead: 0,
    isPlaying: false,
  });
  useProjectStore.setState({
    aspect: snap.aspect as never,
    markers: snap.markers ?? [],
    beats: snap.beats ?? [],
    bpm: snap.bpm ?? 0,
    beatSnap: snap.beatSnap ?? true,
    duckMusic: snap.duckMusic ?? false,
    voiceEnhance: snap.voiceEnhance ?? false,
  });
  return true;
}

export async function deleteVersion(id: string): Promise<void> {
  await dbDelete(KEY(id));
}

export async function clearVersions(): Promise<void> {
  const keys = (await dbKeys()).filter((k) => k.startsWith("ver:"));
  for (const k of keys) await dbDelete(k);
}

/** Auto snapshots: call on a timer while the editor is open. */
export async function autoVersion(): Promise<void> {
  const doc = pickDoc(useEditorStore.getState());
  if (doc.timeline.length === 0) return;
  await saveVersion(true);
}
