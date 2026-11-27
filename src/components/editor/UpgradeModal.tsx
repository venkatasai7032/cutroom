"use client";

import { useEffect, useState } from "react";
import { usePlanStore } from "../../store/planStore";
import { PREMIUM_FEATURES, PRICING } from "../../lib/plans";
import { openRazorpay, razorpayConfigured } from "../../lib/razorpay";

export default function UpgradeModal() {
  const open = usePlanStore((s) => s.upgradeOpen);
  const reason = usePlanStore((s) => s.upgradeReason);
  const close = usePlanStore((s) => s.closeUpgrade);
  const setPlan = usePlanStore((s) => s.setPlan);
  const plan = usePlanStore((s) => s.plan);
  const grantPremium = usePlanStore((s) => s.grantPremium);
  const [paying, setPaying] = useState<"" | "monthly" | "yearly">("");
  const [payError, setPayError] = useState("");
  const [restoreId, setRestoreId] = useState("");
  const [restoreDays, setRestoreDays] = useState(30);
  const configured = razorpayConfigured();

  function pay(kind: "monthly" | "yearly") {
    const yearly = kind === "yearly";
    setPaying(kind);
    setPayError("");
    openRazorpay({
      amountPaise: yearly ? PRICING.yearly * 100 : PRICING.monthly * 100,
      description: yearly
        ? "Cutroom Premium — 1 year"
        : "Cutroom Premium — 1 month",
      onSuccess: () => {
        grantPremium(yearly ? 365 : 30);
        setPaying("");
        close();
      },
      onDismiss: () => setPaying(""),
    }).catch((e) => {
      setPayError(e instanceof Error ? e.message : String(e));
      setPaying("");
    });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Upgrade to Cutroom Premium"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100"
      >
        <div>
          <h2 className="text-lg font-bold">
            Upgrade to Cutroom <span className="text-amber-400">Premium</span>
          </h2>
          {reason && <p className="mt-1 text-neutral-400">{reason}</p>}
        </div>

        <ul className="space-y-1">
          {PREMIUM_FEATURES.map((f) => (
            <li key={f} className="flex gap-2">
              <span className="font-bold text-cyan-400">+</span>
              {f}
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-neutral-700 p-3">
            <p className="text-neutral-400">Monthly</p>
            <p className="text-xl font-bold">
              {"\u20B9"}
              {PRICING.monthly}
              <span className="text-xs font-normal text-neutral-500">/month</span>
            </p>
          </div>
          <div className="rounded-lg border border-amber-400 p-3">
            <p className="text-amber-400">Yearly, best value</p>
            <p className="text-xl font-bold">
              {"\u20B9"}
              {PRICING.yearly}
              <span className="text-xs font-normal text-neutral-500">/year</span>
            </p>
          </div>
        </div>

        {configured ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={paying !== ""}
                onClick={() => pay("monthly")}
                className="rounded bg-amber-400 py-2 font-semibold text-black hover:bg-amber-300 disabled:opacity-50"
              >
                {paying === "monthly"
                  ? "Opening checkout…"
                  : `Pay ₹${PRICING.monthly}/month`}
              </button>
              <button
                disabled={paying !== ""}
                onClick={() => pay("yearly")}
                className="rounded bg-amber-400 py-2 font-semibold text-black hover:bg-amber-300 disabled:opacity-50"
              >
                {paying === "yearly"
                  ? "Opening checkout…"
                  : `Pay ₹${PRICING.yearly}/year`}
              </button>
            </div>
            {payError && <p className="text-xs text-red-400">{payError}</p>}
            <div className="rounded-lg border border-neutral-800 p-2">
              <p className="text-[10px] font-semibold text-neutral-400">
                Already paid? Restore on this device
              </p>
              <div className="mt-1 flex gap-1">
                <input
                  value={restoreId}
                  onChange={(e) => setRestoreId(e.target.value)}
                  placeholder="razorpay_payment_id"
                  className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 font-mono text-[10px]"
                />
                <select
                  value={restoreDays}
                  onChange={(e) => setRestoreDays(Number(e.target.value))}
                  className="rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[10px]"
                  aria-label="Restore duration"
                >
                  <option value={30}>30 days</option>
                  <option value={365}>365 days</option>
                </select>
                <button
                  disabled={restoreId.trim().length < 6}
                  onClick={() => {
                    grantPremium(restoreDays);
                    setRestoreId("");
                    close();
                  }}
                  className="rounded bg-neutral-800 px-2 py-1 text-[10px] hover:bg-neutral-700 disabled:opacity-40"
                >
                  Restore
                </button>
              </div>
              <p className="mt-1 text-[9px] text-neutral-600">
                There is no account server, so the unlock is stored locally and
                the payment id is not verified — enter the id Razorpay showed
                on the success screen.
              </p>
            </div>
          </>
        ) : (
          <button
            disabled
            className="w-full rounded bg-neutral-800 py-2 font-semibold text-neutral-500"
            title="Set NEXT_PUBLIC_RAZORPAY_KEY_ID to enable real checkout"
          >
            Payments not configured (set NEXT_PUBLIC_RAZORPAY_KEY_ID)
          </button>
        )}

        {plan === "premium" ? (
          <button
            onClick={() => setPlan("free")}
            className="w-full rounded border border-dashed border-neutral-600 py-2 text-neutral-400 hover:bg-neutral-800"
          >
            You are on Premium — tap to switch back to Free
          </button>
        ) : (
          <button
            onClick={() => {
              // Local demo unlock (no payment) — kept for testing.
              setPlan("premium");
              close();
            }}
            className={
              configured
                ? "w-full py-1 text-center text-xs text-neutral-500 underline hover:text-neutral-300"
                : "w-full rounded bg-amber-400 py-2 font-semibold text-black hover:bg-amber-300"
            }
          >
            {configured
              ? "Or unlock with the local demo (testing only)"
              : "Unlock Premium (demo — no payment needed)"}
          </button>
        )}

        <p className="text-xs text-neutral-500">
          Free plan: full editor, 720p export, no watermark, no signup needed.
        </p>
        {configured && (
          <p className="text-[10px] text-neutral-600">
            Checkout is hosted by Razorpay. Premium is time-boxed (30/365
            days) and stored locally on this device — there is no account
            server, so clearing site data removes the unlock. Contact support
            with your payment id for issues.
          </p>
        )}
        <button
          onClick={close}
          className="w-full rounded bg-neutral-800 py-2 hover:bg-neutral-700"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}