"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";

/**
 * Tracked face blur: finds the face on-device (FaceLandmarker) and
 * sticks a pixelated blur patch to it for the whole selected clip —
 * for privacy, or hiding a face that shouldn't be shown.
 */
export default function FaceBlurPanel() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sizeMul, setSizeMul] = useState(1.3);
  const [msg, setMsg] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const selectedHasBlur = useEditorStore(
    (s) =>
      s.timeline.find((x) => x.id === s.selectedSegmentId)?.blurTrack?.length ??
      0,
  );

  async function track() {
    if (busy) return;
    setBusy(true);
    setMsg("Tracking the face through the selected clip…");
    try {
      const n = await useEditorStore.getState().trackFaceBlur(undefined, { sizeMul });
      setMsg(
        `Face tracked at ${n} points — the blur now follows it. Lower the size if it covers too much.`,
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    useEditorStore.getState().clearFaceBlur();
    setMsg("Face blur removed from the selected clip.");
  }

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>🫥 Face blur (tracked)</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/[0.07] p-3">
          <p className="text-[11px] leading-snug text-neutral-500">
            Select a clip, then track. A pixelated patch sticks to the
            face for the whole clip — runs fully on-device, nothing is
            uploaded.
          </p>
          <label className="flex items-center gap-2 text-[11px] text-neutral-400">
            Patch size
            <input
              type="range"
              min={0.8}
              max={2}
              step={0.1}
              value={sizeMul}
              onChange={(e) => setSizeMul(Number(e.target.value))}
              className="min-w-0 flex-1 accent-cyan-400"
              aria-label="Blur patch size"
            />
            <span className="w-8 font-mono text-neutral-300">
              {sizeMul.toFixed(1)}×
            </span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={track}
              disabled={busy || !hasTimeline}
              className="min-h-[40px] rounded bg-cyan-400 px-2.5 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-cyan-300 disabled:bg-neutral-800 disabled:text-neutral-500"
            >
              {busy ? "Tracking…" : "Track & blur face"}
            </button>
            <button
              onClick={clear}
              disabled={busy || !selectedHasBlur}
              className="min-h-[40px] rounded bg-white/[0.07] px-2.5 py-1.5 text-xs font-semibold hover:bg-white/[0.12] disabled:opacity-40"
            >
              Remove blur
            </button>
          </div>
          {msg && <p className="text-xs text-cyan-300">{msg}</p>}
        </div>
      )}
    </div>
  );
}
