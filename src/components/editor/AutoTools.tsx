"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { removeSilences } from "../../engine/silence";

export default function AutoTools() {
  const [open, setOpen] = useState(false);
  const [threshold, setThreshold] = useState(-36);
  const [minSilence, setMinSilence] = useState(0.4);
  const [padding, setPadding] = useState(0.08);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  async function run() {
    setBusy(true);
    setError("");
    setStatus("");
    useEditorStore.getState().setPlaying(false);
    try {
      const r = await removeSilences({
        thresholdDb: threshold,
        minSilence,
        padding,
        onStatus: setStatus,
      });
      setStatus(
        `Cut ${r.removed.toFixed(1)}s of silence · ${r.before.toFixed(
          1
        )}s → ${r.after.toFixed(1)}s`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded border border-neutral-800">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:text-cyan-400"
      >
        <span>Auto cut silence</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-neutral-800 p-3 text-sm">
          <p className="text-xs text-neutral-500">
            Finds quiet gaps in your talking videos and removes them. Looks,
            speed and transitions are kept.
          </p>
          <div>
            <p className="mb-1 flex justify-between text-neutral-500">
              <span>Silence threshold</span>
              <span>{threshold} dB</span>
            </p>
            <input
              type="range"
              min={-60}
              max={-15}
              step={1}
              value={threshold}
              disabled={busy}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <p className="mb-1 flex justify-between text-neutral-500">
              <span>Minimum gap</span>
              <span>{minSilence.toFixed(1)}s</span>
            </p>
            <input
              type="range"
              min={0.2}
              max={2}
              step={0.1}
              value={minSilence}
              disabled={busy}
              onChange={(e) => setMinSilence(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <p className="mb-1 flex justify-between text-neutral-500">
              <span>Keep around speech</span>
              <span>{padding.toFixed(2)}s</span>
            </p>
            <input
              type="range"
              min={0}
              max={0.3}
              step={0.01}
              value={padding}
              disabled={busy}
              onChange={(e) => setPadding(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <button
            onClick={run}
            disabled={busy || !hasTimeline}
            className={`w-full rounded px-3 py-1.5 font-semibold ${
              busy
                ? "bg-neutral-800 text-neutral-500"
                : "bg-cyan-400 text-black hover:bg-cyan-300 disabled:bg-neutral-800 disabled:text-neutral-500"
            }`}
          >
            {busy ? "Analysing..." : "Remove silences"}
          </button>
          {status && <p className="text-xs text-cyan-300">{status}</p>}
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
