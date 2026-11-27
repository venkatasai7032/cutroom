"use client";

import { useEffect, useRef } from "react";
import { getPeaks, slicePeaks } from "../../lib/peaks";

type Props = {
  url: string;
  /** Source offset into the underlying clip, in seconds. */
  offset: number;
  /** Visible duration of this item, in seconds. */
  duration: number;
  /** Total duration of the underlying audio clip (for peak slicing). */
  clipDuration: number;
  /** Pixels per second — canvas width derives from this. */
  pps: number;
};

export default function Waveform({
  url,
  offset,
  duration,
  clipDuration,
  pps,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    const draw = (peaks: Float32Array | null) => {
      if (!alive) return;
      const cv = canvasRef.current;
      if (!cv) return;
      const w = Math.max(8, Math.floor(duration * pps));
      const h = Math.max(8, cv.parentElement?.clientHeight ?? 30);
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      if (!peaks || peaks.length === 0) return;
      const view = slicePeaks(peaks, clipDuration, offset, duration);
      const mid = h / 2;
      ctx.fillStyle = "rgba(52, 211, 153, 0.55)"; // emerald-400, translucent
      const step = w / view.length;
      const bw = Math.max(1, step * 0.72);
      for (let i = 0; i < view.length; i++) {
        const amp = Math.max(0.08, Math.min(1, view[i]));
        const bh = amp * (h - 2);
        ctx.fillRect(i * step, mid - bh / 2, bw, bh);
      }
    };
    void getPeaks(url)
      .then(draw)
      .catch(() => {
        // Undecodable audio source — leave the lane empty rather than
        // throwing an unhandled rejection inside the effect.
      });
    return () => {
      alive = false;
    };
  }, [url, offset, duration, clipDuration, pps]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
