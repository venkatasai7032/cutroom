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
};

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
    try {
      await dbDelete(KEY(id));
    } catch {
      // ignore
    }
    set((s) => ({ luts: s.luts.filter((l) => l.id !== id) }));
  },
}));
