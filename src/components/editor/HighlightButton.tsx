"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { autoHighlight } from "../../engine/highlight";

export default function HighlightButton() {
  const [target, setTarget] = useState(30);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const undo = useEditorStore((s) => s.undo);

  async function run() {
    if (busy) return;
    setBusy(true);
    setMsg("");
    setError("");
    setProgress(0);
    useEditorStore.getState().setPlaying(false);
    try {
      const res = await autoHighlight({
        target,
        maxClips: 12,
        onStatus: (m, p) => {
          setStatus(m);
          if (typeof p === "number") setProgress(p);
        },
      });
      setMsg(
        res.removed < 0.5
          ? "Everything already looks like a highlight — nothing was cut."
          : `Kept ${res.kept.toFixed(1)}s from ${res.scenes} scenes and removed ${res.removed.toFixed(
              1
            )}s. Undo brings it all back.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not build the reel.");
    } finally {
      setBusy(false);
      setStatus("");
      setProgress(null);
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Highlight reel</p>
        <span className="text-[10px] uppercase text-neutral-500">one click</span>
      </div>
      <div className="mt-2 flex items-center gap-1 text-[11px] text-neutral-500">
        <span>Length</span>
        <select
          value={target}
          onChange={(e) => setTarget(Number(e.target.value))}
          className="rounded bg-neutral-800 px-1.5 py-1 text-[11px]"
        >
          <option value={15}>~15s</option>
          <option value={30}>~30s</option>
          <option value={60}>~60s</option>
          <option value={120}>~2 min</option>
        </select>
        <button
          onClick={run}
          disabled={busy || !hasTimeline}
          className="ml-auto rounded bg-fuchsia-500/15 px-2 py-1.5 text-[11px] font-semibold text-fuchsia-300 hover:bg-fuchsia-500/25 disabled:opacity-40"
        >
          {busy ? "Building…" : "Make reel"}
        </button>
      </div>
      {busy && (
        <div className="mt-2 h-1 overflow-hidden rounded bg-neutral-800">
          <div
            className="h-full bg-fuchsia-400 transition-all"
            style={{ width: `${Math.max(4, Math.round((progress ?? 0) * 100))}%` }}
          />
        </div>
      )}
      {busy && status && <p className="mt-1 text-[11px] text-neutral-500">{status}</p>}
      {msg && <p className="mt-1 text-[11px] leading-snug text-neutral-500">{msg}</p>}
      {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
      {msg && (
        <button
          onClick={undo}
          className="mt-1 text-[10px] text-neutral-500 underline hover:text-neutral-300"
        >
          Undo the reel
        </button>
      )}
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        Scores every detected scene by speech and beat hits, keeps the best until
        the length is reached, then cuts the rest.
      </p>
    </div>
  );
}
