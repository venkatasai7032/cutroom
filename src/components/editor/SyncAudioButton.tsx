"use client";

import { useState } from "react";
import { syncSegmentToPrevious } from "../../engine/syncAudio";
import { useEditorStore } from "../../store/editorStore";

/** Multicam helper: lines this clip's audio up with the clip before it. */
export default function SyncAudioButton({ segId }: { segId: string }) {
  const index = useEditorStore((s) => s.timeline.findIndex((x) => x.id === segId));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (index <= 0) return null;

  async function run() {
    setBusy(true);
    setMsg("Listening to both clips…");
    try {
      const res = await syncSegmentToPrevious(segId);
      setMsg(
        `Aligned with “${res.previous}” — shifted ${res.offset >= 0 ? "+" : ""}${res.offset}s (${Math.round(
          res.score * 100
        )}% match).`
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded border border-neutral-800 bg-neutral-900/60 p-2">
      <button
        onClick={() => void run()}
        disabled={busy}
        className="w-full rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-50"
      >
        {busy ? "Syncing…" : "🎧 Sync audio with previous clip"}
      </button>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {msg || "Matches the waveform envelopes of both clips on this device — handy for multicam."}
      </p>
    </div>
  );
}
