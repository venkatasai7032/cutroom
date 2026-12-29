"use client";

import { create } from "zustand";
import { dbDelete, dbGet, dbKeys, dbSet } from "../lib/db";
import { parseCube } from "../lib/cube";

export type LutEntry = {
  id: string;
  name: string;
  kind: "3d" | "1d";
  size: number;
  data: Float32Array;
  /** Bundled cinematic-pack LUT (not deletable). */
  builtin?: boolean;
  /** Public URL of the bundled .cube file, when builtin. */
  url?: string;
  /** One-line description for builtins. */
  blurb?: string;
};

type LutManifestEntry = { id: string; name: string; file: string; blurb?: string };

type LutState = {
  luts: LutEntry[];
  ready: boolean;
  load: () => Promise<void>;
  add: (file: File) => Promise<LutEntry>;
  remove: (id: string) => Promise<void>;
};

const KEY = (id: string) => `lut:${id}`;

export const useLutStore = create<LutState>((set, get) => ({
  luts: [],
  ready: false,
  load: async () => {
    if (get().ready) return;
    try {
      const keys = (await dbKeys()).filter((k) => k.startsWith("lut:"));
      const list: LutEntry[] = [];
      for (const k of keys) {
        const entry = await dbGet<LutEntry>(k);
        if (entry?.data) {
          list.push({
            ...entry,
            data:
              entry.data instanceof Float32Array
                ? entry.data
                : new Float32Array(entry.data),
          });
        }
      }
      // Merge the bundled cinematic pack (fetched once, then cached in
      // the same IndexedDB entries as imported LUTs).
      try {
        if (typeof fetch !== "undefined") {
          const res = await fetch("/luts/index.json");
          if (res.ok) {
            const manifest = (await res.json()) as LutManifestEntry[];
            const have = new Set(list.map((l) => l.id));
            const fetched = await Promise.all(
              manifest
                .filter((m) => !have.has(m.id))
                .map(async (m) => {
                  try {
                    const r = await fetch(m.file);
                    if (!r.ok) return null;
                    const parsed = parseCube(await r.text());
                    const entry: LutEntry = {
                      id: m.id,
                      name: parsed.name === "Imported LUT" ? m.name : parsed.name,
                      kind: parsed.kind,
                      size: parsed.size,
                      data: parsed.data,
                      builtin: true,
                      url: m.file,
                      blurb: m.blurb,
                    };
                    try {
                      await dbSet(KEY(entry.id), entry);
                    } catch {
                      // Cache is best-effort; in-memory entry still works.
                    }
                    return entry;
                  } catch {
                    return null;
                  }
                }),
            );
            for (const e of fetched) if (e) list.push(e);
          }
        }
      } catch {
        // Pack unavailable (offline first run) — imported LUTs still work.
      }
      list.sort((a, b) => a.name.localeCompare(b.name));
      set({ luts: list, ready: true });
    } catch {
      set({ ready: true });
    }
  },
  add: async (file) => {
    const text = await file.text();
    const parsed = parseCube(text);
    const entry: LutEntry = {
      id: crypto.randomUUID(),
      name: parsed.name === "Imported LUT" ? file.name.replace(/\.cube$/i, "") : parsed.name,
      kind: parsed.kind,
      size: parsed.size,
      data: parsed.data,
    };
    await dbSet(KEY(entry.id), entry);
    set((s) => ({ luts: [...s.luts, entry].sort((a, b) => a.name.localeCompare(b.name)) }));
    return entry;
  },
  remove: async (id) => {
    if (get().luts.find((l) => l.id === id)?.builtin) return;
    try {
      await dbDelete(KEY(id));
    } catch {
      // ignore
    }
    set((s) => ({ luts: s.luts.filter((l) => l.id !== id) }));
  },
}));
