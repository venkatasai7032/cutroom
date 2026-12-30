"use client";

import { useState } from "react";
import { usePremiumStore } from "../../store/premiumStore";
import {
  PREMIUM_FEATURES,
  PREMIUM_PERIOD_LABEL,
  PREMIUM_PLANS,
  PREMIUM_PRICE_LABEL,
  checkoutUrlFor,
  premiumDaysLeft,
  premiumPlan,
  type PremiumPlanId,
} from "../../lib/premium";

/**
 * Upgrade sheet for Cutroom Premium ($1/month). Basic editing is free
 * forever; Premium unlocks the power features listed here. Checkout
 * opens the configured provider URL in a new tab; the provider returns
 * the user to `/editor?premium=success`, which the activator consumes.
 */
export default function PremiumModal() {
  const open = usePremiumStore((s) => s.modalOpen);
  const feature = usePremiumStore((s) => s.modalFeature);
  const expiresAt = usePremiumStore((s) => s.expiresAt);
  const justActivated = usePremiumStore((s) => s.justActivated);
  const [planId, setPlanId] = useState<PremiumPlanId>("yearly");
  const closeModal = usePremiumStore((s) => s.closeModal);
  const clearJustActivated = usePremiumStore((s) => s.clearJustActivated);

  const active = usePremiumStore((s) => s.isActive());
  if (!open) return null;
  const wanted = PREMIUM_FEATURES.find((f) => f.id === feature);
  const plan = premiumPlan(planId);
  const checkoutUrl = checkoutUrlFor(planId);

  function close() {
    clearJustActivated();
    closeModal();
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Cutroom Premium"
      onClick={close}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-amber-300/30 bg-neutral-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-neutral-50">
              ⭐ Cutroom Premium
            </h2>
            <p className="mt-0.5 text-xs text-neutral-400">
              from {PREMIUM_PRICE_LABEL}/{PREMIUM_PERIOD_LABEL} · cancel anytime ·
              basic editing stays free forever
            </p>
          </div>
          <button
            onClick={close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-neutral-300 hover:bg-white/[0.12]"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {justActivated && active ? (
          <p className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm font-semibold text-emerald-200">
            🎉 Premium active — all power features unlocked. Thank you for
            supporting Cutroom!
          </p>
        ) : active ? (
          <p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">
            Premium is active — {premiumDaysLeft(expiresAt)} day
            {premiumDaysLeft(expiresAt) === 1 ? "" : "s"} remaining. All power
            features are unlocked.
          </p>
        ) : wanted ? (
          <p className="mt-4 rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-3 text-sm text-cyan-100">
            <b>{wanted.name}</b> is a Premium feature. {wanted.blurb}
          </p>
        ) : null}

        <div
          className="mt-4 grid grid-cols-3 gap-1.5"
          role="radiogroup"
          aria-label="Billing period"
        >
          {PREMIUM_PLANS.map((pl) => {
            const selected = pl.id === planId;
            return (
              <button
                key={pl.id}
                role="radio"
                aria-checked={selected}
                onClick={() => setPlanId(pl.id)}
                className={`relative min-h-[68px] rounded-xl border px-2.5 py-2 text-left ${
                  selected
                    ? "border-amber-300 bg-amber-300/10"
                    : "border-white/10 bg-white/[0.03] hover:border-white/25"
                }`}
              >
                {pl.bestValue ? (
                  <span className="absolute -top-2 right-1.5 rounded bg-amber-300 px-1 py-px text-[8px] font-bold text-neutral-950">
                    BEST VALUE
                  </span>
                ) : null}
                <span className="block text-[11px] font-semibold text-neutral-300">
                  {pl.name}
                </span>
                <span className="block text-base font-bold text-neutral-50">
                  {pl.priceLabel}
                  <span className="text-[11px] font-normal text-neutral-400">
                    {" "}
                    / {pl.periodLabel}
                  </span>
                </span>
                {pl.saveLabel ? (
                  <span className="block text-[10px] font-semibold text-emerald-300">
                    {pl.saveLabel}
                  </span>
                ) : (
                  <span className="block text-[10px] text-neutral-500">
                    Flexible
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <ul className="mt-4 space-y-2">
          {PREMIUM_FEATURES.map((f) => (
            <li
              key={f.id}
              className={`flex items-start gap-2 rounded-lg border p-2.5 text-sm ${
                f.id === feature
                  ? "border-amber-300/40 bg-amber-300/[0.07]"
                  : "border-white/[0.08] bg-white/[0.03]"
              }`}
            >
              <span className="mt-0.5 text-amber-300">✓</span>
              <span>
                <b className="text-neutral-100">{f.name}</b>
                <span className="block text-xs text-neutral-400">{f.blurb}</span>
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-3 text-xs leading-snug text-neutral-500">
          Free forever: full timeline editing, captions, voices (Kokoro,
          Telugu Piper, MMS), effects, templates and export. Premium only
          unlocks the power tools above — and keeps Cutroom free for everyone.
        </p>

        <div className="mt-4 flex gap-2">
          {checkoutUrl ? (
            <a
              href={checkoutUrl}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-bold text-neutral-950 hover:bg-amber-200"
            >
              {active ? "Extend Premium" : "Go Premium"} — {plan.priceLabel}/{plan.periodLabel}
            </a>
          ) : (
            <button
              disabled
              className="min-h-[48px] flex-1 rounded-xl bg-neutral-800 px-4 py-2.5 text-sm font-bold text-neutral-500"
              title="Set NEXT_PUBLIC_PREMIUM_CHECKOUT_URL to your Lemon Squeezy / Stripe payment link"
            >
              Payments launching soon
            </button>
          )}
          <button
            onClick={close}
            className="min-h-[48px] rounded-xl bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-neutral-200 hover:bg-white/[0.12]"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
