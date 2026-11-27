"use client";

import { useState, type RefObject } from "react";
import { useEditorStore } from "../../store/editorStore";

/** Capture the current video frame and hold it full-frame for 2 seconds. */
export default function FreezeButton({
  videoRef,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const [toast, setToast] = useState("");

  async function freeze() {
    const v = videoRef.current;
    if (!v || !hasTimeline || v.videoWidth === 0) {
      setToast("No video frame to freeze yet.");
      setTimeout(() => setToast(""), 3000);
      return;
    }
    const W = Math.min(1920, v.videoWidth);
    const H = Math.round((W / v.videoWidth) * v.videoHeight);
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
    const blob = await new Promise<Blob | null>((res) =>
      c.toBlob(res, "image/png")
    );
    if (!blob) {
      setToast("Frame capture failed.");
      setTimeout(() => setToast(""), 3000);
      return;
    }
    const url = URL.createObjectURL(blob);
    const s = useEditorStore.getState();
    s.addCoverOverlay(
      {
        id: crypto.randomUUID(),
        name: `freeze-${Math.round(s.playhead * 10)}.png`,
        url,
        kind: "image",
        width: W,
        height: H,
        duration: 0,
      },
      s.playhead,
      2
    );
    setToast("Freeze frame inserted (2 s). Adjust it on the overlay track.");
    setTimeout(() => setToast(""), 3000);
  }

  return (
    <>
      <button
        onClick={freeze}
        disabled={!hasTimeline}
        title="Freeze frame — capture this frame and hold it full-screen for 2 s"
        className="absolute top-2 left-2 z-30 rounded bg-black/60 px-2 py-1 text-[10px] font-semibold tracking-wide text-neutral-300 hover:text-white disabled:opacity-40"
      >
        FREEZE
      </button>
      {toast && (
        <div className="pointer-events-none absolute top-9 left-2 z-40 max-w-[70%] rounded bg-black/80 px-2 py-1 text-[10px] text-neutral-200">
          {toast}
        </div>
      )}
    </>
  );
}
