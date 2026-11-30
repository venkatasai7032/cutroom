"use client";

import { create } from "zustand";
import { dbDelete, dbGet, dbKeys, dbSet } from "../lib/db";
import type { Clip } from "./editorStore";

type ProxyState = {
  /** clipId -> playable object URL of the proxy. */
  urls: Record<string, string>;
  /** clipId -> 0..1 while it is being made. */
  progress: Record<string, number>;
  status: Record<string, "working" | "ready" | "error">;
  setUrl: (clipId: string, url: string) => void;
  setProgress: (clipId: string, p: number) => void;
  setStatus: (clipId: string, s: "working" | "ready" | "error") => void;
  clear: (clipId: string) => void;
  /** Loads cached proxies from IndexedDB and makes object URLs for them. */
  hydrate: () => Promise<void>;
};

/**
 * Proxy bookkeeping. Blobs live in IndexedDB so a reload keeps them; the store
 * only holds the object URLs the video elements need.
 */
export const useProxyStore = create<ProxyState>((set, get) => ({
  urls: {},
  progress: {},
  status: {},

  setUrl: (clipId, url) => {
    const prev = get().urls[clipId];
    if (prev && prev !== url) URL.revokeObjectURL(prev);
    set((s) => ({ urls: { ...s.urls, [clipId]: url } }));
  },
  setProgress: (clipId, p) =>
    set((s) => ({ progress: { ...s.progress, [clipId]: p } })),
  setStatus: (clipId, st) =>
    set((s) => ({ status: { ...s.status, [clipId]: st } })),
  clear: (clipId) => {
    const url = get().urls[clipId];
    if (url) URL.revokeObjectURL(url);
    set((s) => {
      const urls = { ...s.urls };
      delete urls[clipId];
      return { urls };
    });
    void dbDelete(`proxy:${clipId}`).catch(() => undefined);
  },

  hydrate: async () => {
    try {
      const keys = await dbKeys();
      for (const key of keys) {
        if (!key.startsWith("proxy:")) continue;
        const clipId = key.slice("proxy:".length);
        if (get().urls[clipId]) continue;
        const blob = await dbGet<Blob>(key);
        if (!blob) continue;
        get().setUrl(clipId, URL.createObjectURL(blob));
        get().setStatus(clipId, "ready");
      }
    } catch {
      // IndexedDB is optional
    }
  },
}));

/** Builds (or rebuilds) the proxy for one clip. */
export async function makeProxyFor(clip: Clip): Promise<void> {
  const store = useProxyStore.getState();
  store.setStatus(clip.id, "working");
  store.setProgress(clip.id, 0);
  try {
    const { buildProxy } = await import("../engine/proxy");
    const blob = await buildProxy(clip.url, (fraction) =>
      useProxyStore.getState().setProgress(clip.id, fraction)
    );
    await dbSet(`proxy:${clip.id}`, blob);
    useProxyStore.getState().setUrl(clip.id, URL.createObjectURL(blob));
    useProxyStore.getState().setStatus(clip.id, "ready");
  } catch {
    useProxyStore.getState().setStatus(clip.id, "error");
  }
}

/** URL the preview should use for a clip: the proxy when one exists. */
export function previewUrlFor(
  clipId: string,
  fallback: string
): string {
  return useProxyStore.getState().urls[clipId] ?? fallback;
}
