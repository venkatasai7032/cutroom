"use client";

import { create } from "zustand";
import {
  PREMIUM_DAYS,
  isPremiumActive,
  nextExpiry,
  parsePremiumPlan,
  premiumPlan,
  premiumRedirectSucceeded,
  type PremiumFeatureId,
} from "../lib/premium";

/**
 * Premium entitlement state. Persisted on-device in localStorage
 * (same guarded pattern as model consent), so restarts keep the pass
 * until it expires 31 days after activation.
 */

const STORAGE_KEY = "cutroom-premium-expires";

function loadExpiry(): number | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function saveExpiry(v: number | null): void {
  try {
    if (typeof localStorage === "undefined") return;
    if (v) localStorage.setItem(STORAGE_KEY, String(v));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage blocked — pass lasts for this session only
  }
}

type PremiumState = {
  expiresAt: number | null;
  /** Feature that triggered the upgrade modal (for a tailored headline). */
  modalFeature: PremiumFeatureId | null;
  modalOpen: boolean;
  justActivated: boolean;
  isActive: () => boolean;
  /** Returns true when Premium is active; otherwise opens the upgrade modal. */
  requirePremium: (feature: PremiumFeatureId) => boolean;
  openModal: (feature?: PremiumFeatureId | null) => void;
  closeModal: () => void;
  activate: (days?: number) => void;
  clearJustActivated: () => void;
  /** If the URL carries ?premium=success (payment return), activate once. */
  consumeRedirect: () => boolean;
};

export const usePremiumStore = create<PremiumState>((set, get) => ({
  expiresAt: loadExpiry(),
  modalFeature: null,
  modalOpen: false,
  justActivated: false,

  isActive: () => isPremiumActive(get().expiresAt),

  requirePremium: (feature) => {
    if (isPremiumActive(get().expiresAt)) return true;
    set({ modalOpen: true, modalFeature: feature });
    return false;
  },

  openModal: (feature = null) => set({ modalOpen: true, modalFeature: feature }),
  closeModal: () => set({ modalOpen: false, modalFeature: null }),

  activate: (days: number = PREMIUM_DAYS) => {
    const expiresAt = nextExpiry(get().expiresAt, Date.now(), days);
    saveExpiry(expiresAt);
    set({ expiresAt, justActivated: true, modalOpen: false, modalFeature: null });
  },

  clearJustActivated: () => set({ justActivated: false }),

  consumeRedirect: () => {
    if (typeof window === "undefined") return false;
    if (!premiumRedirectSucceeded(window.location.search)) return false;
    get().activate(premiumPlan(parsePremiumPlan(window.location.search)).days);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("premium");
      url.searchParams.delete("plan");
      window.history.replaceState(null, "", url.toString());
    } catch {
      // history unavailable — activation already applied
    }
    return true;
  },
}));
