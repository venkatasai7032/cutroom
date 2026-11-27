import { create } from "zustand";
import type { PlanId } from "../lib/plans";

type PlanState = {
  plan: PlanId;
  upgradeOpen: boolean;
  upgradeReason: string;
  setPlan: (p: PlanId) => void;
  /** Grant time-boxed Premium (days from now) — used after a Razorpay payment. */
  grantPremium: (days: number) => void;
  openUpgrade: (reason?: string) => void;
  closeUpgrade: () => void;
};

const STORAGE_KEY = "cutroom-plan";
const UNTIL_KEY = "cutroom-premium-until";

function readStoredPlan(): PlanId {
  if (typeof window === "undefined") return "free";
  try {
    if (window.localStorage.getItem(STORAGE_KEY) === "premium") {
      // Demo/lifetime unlock (no expiry) — kept for backwards compatibility.
      return "premium";
    }
    const until = Number(window.localStorage.getItem(UNTIL_KEY) ?? "0");
    return until > Date.now() ? "premium" : "free";
  } catch {
    return "free";
  }
}

export const usePlanStore = create<PlanState>((set) => ({
  plan: readStoredPlan(),
  upgradeOpen: false,
  upgradeReason: "",
  setPlan: (plan) => {
    try {
      if (plan === "free") {
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.removeItem(UNTIL_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, plan);
      }
    } catch {
      // storage blocked — keep in-memory plan only
    }
    set({ plan });
  },
  grantPremium: (days) => {
    try {
      const until = Date.now() + days * 86400 * 1000;
      window.localStorage.setItem(UNTIL_KEY, String(until));
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage blocked — keep in-memory plan only
    }
    set({ plan: "premium" });
  },
  openUpgrade: (reason = "") => set({ upgradeOpen: true, upgradeReason: reason }),
  closeUpgrade: () => set({ upgradeOpen: false }),
}));
