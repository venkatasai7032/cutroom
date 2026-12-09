"use client";

import { useState } from "react";
import { autoBroll } from "../../engine/broll";
import { useEditorStore } from "../../store/editorStore";
/**
 * Covers the quiet parts of a talking video with the editor's own spare media,
 * as full-frame cutaways on the overlay track. Nothing is cut and the voice
 * keeps playing.
 */
export default function AutoBrollPanel() {
const clips = useEditorStore((s) => s.clips);
  const timeline = useEditorStore((s) => s.timeline);
  const overlays = useEditorStore((s) => s.overlays);
  const overlayAssets = useEditorStore((s) => s.overlayAssets);
  const [minGap, setMinGap] = useState(1);
  const [maxLen, setMaxLen] = useState(2.5);
  const [threshold, setThreshold] = useState(-34);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const used = new Set(overlays.map((o) => o.assetId));
  const onTimeline = new Set(timeline.map((s) => s.clipId));
  const spare =
    overlayAssets.filter((a) => !used.has(a.id)).length +
    clips.filter((c) => !onTimeline.has(c.id)).length;

  async function run() {
    setBusy(true);
    setError("");
    setMsg("");
    setStatus("");
    useEditorStore.getState().setPlaying(false);
    try {
      const r = await autoBroll({
        thresholdDb: threshold,
        minGap,
        maxLen,
        onStatus: setStatus,
      });
      setMsg(
        r.placed === 0
          ? "No pause was long enough — try a shorter minimum gap."
          : `Placed ${r.placed} cutaway${r.placed === 1 ? "" : "s"} from ${r.assets} piece${
                r.assets === 1 ? "" : "s"
              } of media (${r.gaps} pauses checked).`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded border border-neutral-800 px-2 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold">
        {"Auto B-roll"}
      </summary>
      <div className="mt-1.5 space-y-1">
        <p className="text-[11px] leading-snug text-neutral-500">
          {"Lays your spare clips and images over the quiet gaps as a layer. Nothing is cut — the voice keeps playing underneath."}
        </p>
        <div>
          <p className="mb-1 flex justify-between text-[11px] text-neutral-500">
            <span>{"Minimum gap"}</span>
            <span>{minGap.toFixed(1)}s</span>
          </p>
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.1}
            value={minGap}
            disabled={busy}
            onChange={(e) => setMinGap(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className="mb-1 flex justify-between text-[11px] text-neutral-500">
            <span>{"Longest cutaway"}</span>
            <span>{maxLen.toFixed(1)}s</span>
          </p>
          <input
            type="range"
            min={0.8}
            max={5}
            step={0.1}
            value={maxLen}
            disabled={busy}
            onChange={(e) => setMaxLen(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className="mb-1 flex justify-between text-[11px] text-neutral-500">
            <span>{"Silence threshold"}</span>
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
        <button
          onClick={() => void run()}
          disabled={busy || timeline.length === 0}
          className="w-full rounded bg-cyan-400 px-2 py-1 text-[11px] font-semibold text-black hover:bg-cyan-300 disabled:bg-neutral-800 disabled:text-neutral-500"
        >
          {busy
            ? "Listening…"
            : "🎞 Cover the pauses"}
        </button>
        <p className="text-[10px] text-neutral-500">
          {"Spare media"}: {spare}
        </p>
        {status && <p className="text-[10px] text-neutral-400">{status}</p>}
        {msg && <p className="text-[11px] text-cyan-300">{msg}</p>}
        {error && <p className="text-[11px] text-red-400">{error}</p>}
      </div>
    </details>
  );
}
