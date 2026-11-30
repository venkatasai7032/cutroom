"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { stabilizeSegment } from "../../engine/stabilize";

export default function StabilizeButton({ segId }: { segId: string }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const hasKeys = useEditorStore(
    (s) => (s.timeline.find((x) => x.id === segId)?.xf?.keys?.length ?? 0) > 0
  );
  const clearXfKeys = useEditorStore((s) => s.clearXfKeys);

  async function run() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMsg("");
    setProgress(0);
    useEditorStore.getState().setPlaying(false);
    try {
      const res = await stabilizeSegment(segId, {
        smoothness: 9,
        onStatus: (m, p) => {
          setStatus(m);
          if (typeof p === "number") setProgress(p);
        },
      });
      setMsg(
        `Smoothing applied from ${res.samples} frames · max correction ${res.maxShift.toFixed(1)}px.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Stabilising failed.");
    } finally {
      setBusy(false);
      setStatus("");
      setProgress(null);
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Stabilise</p>
        <span className="text-[10px] uppercase text-neutral-500">on-device</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={run}
          disabled={busy}
          className="rounded bg-cyan-500/15 px-2 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40"
        >
          {busy ? "Analysing…" : "Stabilise clip"}
        </button>
        <button
          onClick={() => clearXfKeys(segId)}
          disabled={!hasKeys || busy}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40"
        >
          Remove motion
        </button>
      </div>
      {busy && (
        <div className="mt-2 h-1 overflow-hidden rounded bg-neutral-800">
          <div
            className="h-full bg-cyan-400 transition-all"
            style={{ width: `${Math.max(4, Math.round((progress ?? 0) * 100))}%` }}
          />
        </div>
      )}
      {busy && status && <p className="mt-1 text-[11px] text-neutral-500">{status}</p>}
      {msg && <p className="mt-1 text-[11px] leading-snug text-neutral-500">{msg}</p>}
      {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        Tracks camera shake at 96px and writes the opposite move as keyframes with a
        small zoom. Best on handheld footage with a mostly static subject.
      </p>
    </div>
  );
}
