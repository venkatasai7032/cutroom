"use client";

import { useState, type RefObject } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";

/** Download the current frame as a PNG still (poster frame / social thumbnail). */
export default function SnapButton({
  videoRef,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const letterbox = useProjectStore((s) => s.letterbox);
  const [toast, setToast] = useState("");

  async function snap() {
    const v = videoRef.current;
    if (!v || !hasTimeline || v.videoWidth === 0) {
      setToast("No frame to grab yet.");
      setTimeout(() => setToast(""), 3000);
      return;
    }
    const W = v.videoWidth;
    const H = v.videoHeight;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    try {
      ctx.drawImage(v, 0, 0, W, H);
    } catch {
      setToast("Frame capture blocked by the browser.");
      setTimeout(() => setToast(""), 3000);
      return;
    }
    if (letterbox) {
      // Bake the same 2.39:1 bars the export would burn in.
      const bar = Math.max(0, Math.round((H - W / 2.39) / 2));
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, W, bar);
      ctx.fillRect(0, H - bar, W, bar);
    }
    const url = c.toDataURL("image/png");
    const a = document.createElement("a");
    const playhead = useEditorStore.getState().playhead;
    a.href = url;
    a.download = `still-${playhead.toFixed(2)}s.png`;
    a.click();
    setToast("Still frame saved as PNG.");
    setTimeout(() => setToast(""), 3000);
  }

  return (
    <>
      <button
        onClick={snap}
        disabled={!hasTimeline}
        title="Download the current frame as a PNG still (bakes letterbox bars if BARS is on)"
        className="absolute top-2 left-20 z-30 rounded bg-black/60 px-2 py-1 text-[10px] font-semibold tracking-wide text-neutral-300 hover:text-white disabled:opacity-40"
      >
        SNAP
      </button>
      {toast && (
        <div className="pointer-events-none absolute top-9 left-20 z-40 max-w-[70%] rounded bg-black/80 px-2 py-1 text-[10px] text-neutral-200">
          {toast}
        </div>
      )}
    </>
  );
}
