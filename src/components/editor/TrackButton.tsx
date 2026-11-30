"use client";

import { useState } from "react";
import { pinOverlayToSubject } from "../../engine/track";

/**
 * Pins the selected layer to the subject of the clip under it. The tracker runs
 * on the device: sample frames, template match, keyframes.
 */
export default function TrackButton({ overlayId }: { overlayId: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run() {
    setBusy(true);
    setMsg("Sampling frames…");
    try {
      const { keys, score } = await pinOverlayToSubject(overlayId);
      setMsg(
        `Pinned with ${keys} keyframes (${Math.round(Math.max(0, score) * 100)}% match).`
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Tracking failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded border border-neutral-800 bg-neutral-900/60 p-2">
      <button
        onClick={run}
        disabled={busy}
        className="w-full rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-50"
      >
        {busy ? "Tracking…" : "🎯 Pin to subject"}
      </button>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {msg ||
          "Tracks what sits under this layer and writes keyframes so it follows. Put the layer on the subject first."}
      </p>
    </div>
  );
}
