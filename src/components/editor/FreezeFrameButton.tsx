"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { captureFrame } from "../../engine/freeze";
import { locate, sourceTimeAt } from "../../lib/timeline";

/**
 * Freezes the frame under the playhead for a few seconds by adding a captured
 * still as a full-frame layer. Exports exactly like the preview.
 */
export default function FreezeFrameButton() {
  const [seconds, setSeconds] = useState(2);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  async function freeze() {
    const st = useEditorStore.getState();
    const loc = locate(st.timeline, st.playhead);
    const seg = loc ? st.timeline[loc.index] : null;
    const clip = seg ? st.clips.find((c) => c.id === seg.clipId) : null;
    if (!seg || !clip) {
      setMsg("Put the playhead over a clip first.");
      return;
    }
    setBusy(true);
    setMsg("");
    st.setPlaying(false);
    try {
      const source = sourceTimeAt(seg, loc!.offset);
      const shot = await captureFrame(clip.url, source);
      const assetId = crypto.randomUUID();
      st.addOverlay(
        {
          id: assetId,
          name: "Freeze frame",
          url: shot.url,
          kind: "image",
          width: shot.width,
          height: shot.height,
          duration: 0,
        },
        { fullFrame: true }
      );
      const now = useEditorStore.getState();
      const item = now.overlays.find((o) => o.assetId === assetId);
      if (item) {
        now.updateOverlay(item.id, {
          start: st.playhead,
          duration: Math.max(0.5, seconds),
          fit: "cover",
          scale: 1,
          x: 50,
          y: 50,
          rotation: 0,
        });
      }
      setMsg(`Frozen for ${seconds.toFixed(1)}s.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not freeze this frame.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <p className="font-semibold">Freeze frame</p>
      <div className="mt-2 flex items-center gap-2">
        <input
          type="number"
          min={0.5}
          max={10}
          step={0.5}
          value={seconds}
          onChange={(e) =>
            setSeconds(Math.max(0.5, Math.min(10, Number(e.target.value) || 2)))
          }
          className="w-16 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs"
        />
        <span className="text-[11px] text-neutral-500">seconds</span>
        <button
          onClick={freeze}
          disabled={!hasTimeline || busy}
          className="ml-auto rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-40"
        >
          {busy ? "Capturing…" : "❄ Freeze at playhead"}
        </button>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {msg ||
          "Holds the current frame as a full-frame still layer; the audio keeps playing."}
      </p>
    </div>
  );
}
