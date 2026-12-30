"use client";

import { useEffect } from "react";
import { usePremiumStore } from "../../store/premiumStore";
import { PREMIUM_PRICE_LABEL, premiumDaysLeft } from "../../lib/premium";

/**
 * Top-bar Premium pill. Free users see "Go Premium $1"; active users
 * see their remaining days. Tapping always opens the upgrade sheet.
 */
export default function PremiumButton() {
  const expiresAt = usePremiumStore((s) => s.expiresAt);
  const openModal = usePremiumStore((s) => s.openModal);
  const active = usePremiumStore((s) => s.isActive());
  const days = premiumDaysLeft(expiresAt);

  return (
    <button
      onClick={() => openModal()}
      className={`min-h-[36px] shrink-0 rounded border px-2.5 py-1 text-xs font-bold ${
        active
          ? "border-amber-300/60 bg-amber-300/15 text-amber-200 hover:bg-amber-300/25"
          : "border-amber-300/40 bg-amber-300/10 text-amber-200 hover:bg-amber-300/20"
      }`}
      title={active ? "Premium active — view details" : "Unlock power features for $1/month"}
    >
      ⭐ {active ? `Premium · ${days}d` : `Go Premium ${PREMIUM_PRICE_LABEL}`}
    </button>
  );
}

/**
 * Runs once on mount: if the payment provider redirected back with
 * `?premium=success`, activate the 31-day pass and clean the URL.
 * Render it once alongside the modal.
 */
export function PremiumActivator() {
  useEffect(() => {
    usePremiumStore.getState().consumeRedirect();
  }, []);
  return null;
}
