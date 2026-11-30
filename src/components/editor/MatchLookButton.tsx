"use client";

import { useState } from "react";
import { matchToPreviousClip } from "../../engine/colorMatch";
import { useUiStore } from "../../store/uiStore";

/** Grade one clip to look like the one before it. */
export default function MatchLookButton({ segId }: { segId: string }) {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run() {
    if (busy) return;
    setBusy(true);
    setMsg("");
    const res = await matchToPreviousClip(segId);
    setMsg(res.message);
    setBusy(false);
  }

  return (
    <div className="rounded border border-neutral-800 bg-neutral-900/60 p-2">
      <button
        onClick={() => void run()}
        disabled={busy}
        className="w-full rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-50"
      >
        {busy
          ? te
            ? "సరిపోలుస్తోంది…"
            : "Matching…"
          : te
            ? "🎨 మునుపటి క్లిప్‌తో రంగు సరిపోల్చండి"
            : "🎨 Match look to previous clip"}
      </button>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {msg ||
          (te
            ? "మునుపటి షాట్ రంగు/వెలుగుకి ఈ క్లిప్‌ను సరిపోలుస్తుంది — డివైస్‌లోనే."
            : "Reads both frames and nudges brightness, temperature, tint and saturation.")}
      </p>
    </div>
  );
}
