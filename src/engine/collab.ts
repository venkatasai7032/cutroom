"use client";

import { useEditorStore, type AudioClip, type Clip, type OverlayAsset } from "../store/editorStore";
import { dbGet } from "../lib/db";
import { docSignature, missingMedia, pickDoc, type Doc } from "../lib/collabDoc";

/**
 * Live session: tabs of this editor on the same device share one edit list over
 * a BroadcastChannel. Media travels through the shared IndexedDB cache, so the
 * session stays on-device and needs no server.
 */

const CHANNEL = "cutroom-collab";
const ME = `peer-${Math.random().toString(36).slice(2, 9)}`;

type Msg =
  | { type: "hello" | "pulse" | "bye"; peer: string }
  | { type: "doc"; peer: string; doc: Doc };

export type CollabHooks = {
  onPeers: (count: number) => void;
  onSync: (message: string) => void;
};

let channel: BroadcastChannel | null = null;
let unsubscribe: (() => void) | null = null;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let sendTimer: ReturnType<typeof setTimeout> | null = null;
let applying = false;
let lastSent = "";
const peers = new Map<string, number>();

function post(msg: Msg) {
  channel?.postMessage(msg);
}

function prune(hooks: CollabHooks) {
  const now = Date.now();
  let changed = false;
  for (const [id, at] of peers) {
    if (now - at > 6000) {
      peers.delete(id);
      changed = true;
    }
  }
  if (changed) hooks.onPeers(peers.size);
}

function mediaUrlFromDb(id: string): Promise<string | null> {
  return dbGet<Blob>(`blob:${id}`).then((blob) =>
    blob ? URL.createObjectURL(blob) : null
  );
}

async function applyDoc(doc: Doc, hooks: CollabHooks) {
  const st = useEditorStore.getState();
  const clips: Clip[] = [...st.clips];
  const audioClips: AudioClip[] = [...st.audioClips];
  const overlayAssets: OverlayAsset[] = [...st.overlayAssets];

  let missing = 0;
  const need = [
    ...missingMedia(st.clips, doc.clips).map((id) => ({ kind: "clip" as const, id })),
    ...missingMedia(st.audioClips, doc.audioClips).map((id) => ({
      kind: "audio" as const,
      id,
    })),
    ...missingMedia(st.overlayAssets, doc.overlayAssets).map((id) => ({
      kind: "asset" as const,
      id,
    })),
  ];
  for (const item of need) {
    const url = await mediaUrlFromDb(item.id);
    if (!url) {
      missing++;
      continue;
    }
    if (item.kind === "clip") {
      const meta = doc.clips.find((c) => c.id === item.id)!;
      clips.push({
        id: meta.id,
        name: meta.name,
        url,
        duration: meta.duration,
        width: meta.width ?? 0,
        height: meta.height ?? 0,
      });
    } else if (item.kind === "audio") {
      const meta = doc.audioClips.find((c) => c.id === item.id)!;
      audioClips.push({
        id: meta.id,
        name: meta.name,
        url,
        duration: meta.duration,
      });
    } else {
      const meta = doc.overlayAssets.find((c) => c.id === item.id)!;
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
  }

  applying = true;
  try {
    useEditorStore.setState({
      clips,
      audioClips,
      overlayAssets,
      timeline: doc.timeline as never,
      texts: doc.texts as never,
      audio: doc.audio as never,
      overlays: doc.overlays as never,
      adjustments: doc.adjustments as never,
      past: [],
      future: [],
    });
    lastSent = docSignature(pickDoc(useEditorStore.getState()));
    hooks.onSync(
      missing
        ? `Synced, but ${missing} item${missing === 1 ? "" : "s"} had no local media.`
        : "Synced from another tab."
    );
  } finally {
    applying = false;
  }
}

export function startCollab(hooks: CollabHooks): void {
  if (channel || typeof window === "undefined") return;
  channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (e) => {
    const msg = e.data as Msg;
    if (!msg || msg.peer === ME) return;
    peers.set(msg.peer, Date.now());
    hooks.onPeers(peers.size);
    if (msg.type === "doc") void applyDoc(msg.doc, hooks);
    if (msg.type === "bye") {
      peers.delete(msg.peer);
      hooks.onPeers(peers.size);
    }
  };
  post({ type: "hello", peer: ME });
  heartbeat = setInterval(() => {
    post({ type: "pulse", peer: ME });
    prune(hooks);
  }, 2000);

  unsubscribe = useEditorStore.subscribe((s, prev) => {
    if (applying) return;
    const changed =
      s.timeline !== prev.timeline ||
      s.texts !== prev.texts ||
      s.audio !== prev.audio ||
      s.overlays !== prev.overlays ||
      s.adjustments !== prev.adjustments ||
      s.clips !== prev.clips ||
      s.audioClips !== prev.audioClips ||
      s.overlayAssets !== prev.overlayAssets;
    if (!changed) return;
    if (sendTimer) clearTimeout(sendTimer);
    sendTimer = setTimeout(() => {
      const doc = pickDoc(useEditorStore.getState());
      const sig = docSignature(doc);
      if (sig === lastSent) return;
      lastSent = sig;
      post({ type: "doc", peer: ME, doc });
      hooks.onSync("Shared your changes.");
    }, 250);
  });
}

export function stopCollab(): void {
  if (sendTimer) clearTimeout(sendTimer);
  sendTimer = null;
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
  unsubscribe?.();
  unsubscribe = null;
  post({ type: "bye", peer: ME });
  channel?.close();
  channel = null;
  peers.clear();
  lastSent = "";
  applying = false;
}

export function collabActive(): boolean {
  return channel !== null;
}
