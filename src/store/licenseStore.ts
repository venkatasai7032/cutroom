"use client";

import { create } from "zustand";
import { describeLicense, verifyLicense } from "../lib/license";
import { usePlanStore } from "./planStore";

const KEY = "cutroom-license";

type LicenseState = {
  status: "idle" | "checking" | "active";
  /** Human label of the active licence; empty when there is none. */
  label: string;
  email: string;
  key: string;
  activate: (raw: string) => Promise<{ ok: boolean; message: string }>;
  deactivate: () => void;
  hydrate: () => Promise<void>;
};

export const useLicenseStore = create<LicenseState>((set, get) => ({
  status: "idle",
  label: "",
  email: "",
  key: "",

  activate: async (raw) => {
    const key = raw.trim();
    if (!key) return { ok: false, message: "Paste the licence key you were sent." };
    set({ status: "checking" });
    const res = await verifyLicense(key);
    if (!res.ok) {
      set({ status: get().key ? "active" : "idle" });
      return { ok: false, message: res.reason };
    }
    try {
      localStorage.setItem(KEY, key);
    } catch {
      // storage is optional; the licence still works for this session
    }
    usePlanStore.getState().setPlan("premium");
    set({
      status: "active",
      key,
      label: describeLicense(res.payload),
      email: res.payload.email ?? "",
    });
    return { ok: true, message: "Pro unlocked on this device." };
  },

  deactivate: () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // storage is optional
    }
    set({ status: "idle", label: "", email: "", key: "" });
    usePlanStore.getState().setPlan("free");
  },

  hydrate: async () => {
    let stored = "";
    try {
      stored = localStorage.getItem(KEY) ?? "";
    } catch {
      return;
    }
    if (!stored) return;
    set({ status: "checking" });
    const res = await verifyLicense(stored);
    if (!res.ok) {
      set({ status: "idle", label: "", email: "", key: "" });
      return;
    }
    usePlanStore.getState().setPlan("premium");
    set({
      status: "active",
      key: stored,
      label: describeLicense(res.payload),
      email: res.payload.email ?? "",
    });
  },
}));
