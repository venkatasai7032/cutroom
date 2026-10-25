"use client";

import { usePlanStore } from "../../store/planStore";

export default function PlanBadge() {
  const plan = usePlanStore((s) => s.plan);
  const openUpgrade = usePlanStore((s) => s.openUpgrade);

  if (plan === "premium") {
    return (
      <span className="rounded bg-amber-400 px-2 py-1 text-xs font-bold text-black">
        PRO
      </span>
    );
  }
  return (
    <button
      onClick={() => openUpgrade()}
      className="rounded border border-amber-400 px-2 py-1 text-xs font-semibold text-amber-400 hover:bg-amber-400 hover:text-black"
    >
      Go Pro
    </button>
  );
}