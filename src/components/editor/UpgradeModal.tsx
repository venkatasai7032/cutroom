"use client";

import { usePlanStore } from "../../store/planStore";
import { PREMIUM_FEATURES, PRICING } from "../../lib/plans";

export default function UpgradeModal() {
  const open = usePlanStore((s) => s.upgradeOpen);
  const reason = usePlanStore((s) => s.upgradeReason);
  const close = usePlanStore((s) => s.closeUpgrade);
  const setPlan = usePlanStore((s) => s.setPlan);

  if (!open) return null;
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
      <div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100">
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

        <button
          disabled
          className="w-full rounded bg-neutral-800 py-2 font-semibold text-neutral-500"
        >
          Payments coming soon
        </button>

        {isDev && (
          <button
            onClick={() => {
              setPlan("premium");
              close();
            }}
            className="w-full rounded border border-dashed border-cyan-400 py-2 text-cyan-400 hover:bg-cyan-400/10"
          >
            Dev only: unlock Premium for testing
          </button>
        )}

        <p className="text-xs text-neutral-500">
          Already have a licence key? Open <span className="text-amber-300">🔑 Licence</span> in
          the media panel and paste it — it is checked on your device.
        </p>
        <p className="text-xs text-neutral-500">
          Free plan: the full editor, 1080p export, no watermark, no signup
          needed. Everything you edit stays on your device.
        </p>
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