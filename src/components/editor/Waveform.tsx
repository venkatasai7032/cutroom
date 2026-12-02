"use client";

import { useEffect, useRef } from "react";
import { getPeaks } from "../../lib/peaks";

/**
 * Draws a real waveform for an audio / video URL inside a timeline block.
 * Peaks are decoded once and cached in memory.
 */
export default function Waveform({
  url,
  width,
  height,
  color = "#34d399",
}: {
  url: string;
  width: number;
  height: number;
  color?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || width <= 0 || height <= 0) return;
    let alive = true;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.min(2600, Math.round(width * dpr)));
    const ph = Math.max(1, Math.round(height * dpr));
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const drawW = pw / dpr;
    const drawH = ph / dpr;
    ctx.clearRect(0, 0, drawW, drawH);

    void getPeaks(url, 1400).then((peaks) => {
      if (!alive || !peaks) return;
      ctx.clearRect(0, 0, drawW, drawH);
      ctx.fillStyle = color;
      const bars = Math.max(1, Math.floor(drawW / 2.2));
      const step = peaks.length / bars;
      for (let i = 0; i < bars; i++) {
        const from = Math.floor(i * step);
        const to = Math.max(from + 1, Math.floor((i + 1) * step));
        let peak = 0;
        for (let j = from; j < to && j < peaks.length; j++) {
          if (peaks[j] > peak) peak = peaks[j];
        }
        const h = Math.max(1, Math.pow(peak, 0.9) * (drawH - 2));
        ctx.fillRect(i * 2.2, (drawH - h) / 2, 1.5, h);
      }
    });

    return () => {
      alive = false;
    };
  }, [url, width, height, color]);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ width: "100%", height: "100%", opacity: 0.8 }}
    />
  );
}
