import { create } from "zustand";
import type { PlanId } from "../lib/plans";

type PlanState = {
  plan: PlanId;
  upgradeOpen: boolean;
  upgradeReason: string;
  setPlan: (p: PlanId) => void;
  openUpgrade: (reason?: string) => void;
  closeUpgrade: () => void;
};

export const usePlanStore = create<PlanState>((set) => ({
  plan: "free",
  upgradeOpen: false,
  upgradeReason: "",
  setPlan: (plan) => set({ plan }),
  openUpgrade: (reason = "") => set({ upgradeOpen: true, upgradeReason: reason }),
  closeUpgrade: () => set({ upgradeOpen: false }),
}));