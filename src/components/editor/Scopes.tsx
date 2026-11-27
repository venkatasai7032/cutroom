"use client";

import { useEffect, useRef, type RefObject } from "react";

const SW = 128;
const SH = 72;
const ACC = new Float32Array(SW * 256);
const LANE_W = Math.floor(SW / 3);
/** Per-lane (R,G,B) parade accumulation: lane * level * column. */
const PACC = new Float32Array(3 * 256 * LANE_W);

export type ScopeMode = "wfm" | "rgb";

let scratch: HTMLCanvasElement | null = null;
function getScratch() {
  if (!scratch) {
    scratch = document.createElement("canvas");
    scratch.width = SW;
    scratch.height = SH;
  }
  return scratch;
}

/** Preview-only exposure monitors (~8 Hz). WFM = luma levels; RGB = 3-lane parade. */
export default function Scopes({
  source,
  mode,
}: {
  source: RefObject<HTMLVideoElement | null>;
  mode: ScopeMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<ScopeMode>(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 120) return;
      last = now;
      const v = source.current;
      const c = canvasRef.current;
      if (!v || !c || v.videoWidth === 0) return;
      const sc = getScratch();
      const sctx = sc.getContext("2d", { willReadFrequently: true });
      const ctx = c.getContext("2d");
      if (!sctx || !ctx) return;
      try {
        sctx.drawImage(v, 0, 0, SW, SH);
      } catch {
        return;
      }
      const img = sctx.getImageData(0, 0, SW, SH).data;
      const W = c.width;
      const H = c.height;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(0,0,0,0.72)";
      ctx.fillRect(0, 0, W, H);

      if (modeRef.current === "wfm") {
        ACC.fill(0);
        for (let y = 0; y < SH; y++) {
          for (let x = 0; x < SW; x++) {
            const i = (y * SW + x) * 4;
            const luma = Math.round(
              0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2]
            );
            ACC[luma * SW + x] += 1;
          }
        }
        // Reference lines: 0 / 50 / 100 IRE
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 1;
        for (const ire of [0, 0.5, 1]) {
          const y = Math.round(H - ire * (H - 1));
          ctx.beginPath();
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(W, y + 0.5);
          ctx.stroke();
        }
        for (let x = 0; x < SW; x++) {
          for (let l = 0; l < 256; l++) {
            const vAcc = ACC[l * SW + x];
            if (vAcc <= 0.5) continue;
            const a = Math.min(1, vAcc / 14);
            const px = Math.floor((x / SW) * W);
            const py = Math.floor(H - (l / 255) * (H - 1));
            ctx.fillStyle = `rgba(52, 211, 153, ${a})`;
            ctx.fillRect(px, py, Math.ceil(W / SW), 1);
          }
        }
        return;
      }

      // --- RGB parade: one lane per channel ---
      PACC.fill(0);
      for (let y = 0; y < SH; y++) {
        for (let x = 0; x < SW; x++) {
          const lane = Math.min(LANE_W - 1, Math.floor((x / SW) * LANE_W));
          const i = (y * SW + x) * 4;
          for (let ch = 0; ch < 3; ch++) {
            PACC[ch * 256 * LANE_W + img[i + ch] * LANE_W + lane] += 1;
          }
        }
      }
      const lanePx = W / 3;
      const trace = ["rgba(255,96,96,", "rgba(96,255,140,", "rgba(110,160,255,"];
      for (let ch = 0; ch < 3; ch++) {
        const x0 = Math.floor(ch * lanePx);
        // Lane separator + label
        if (ch > 0) {
          ctx.strokeStyle = "rgba(255,255,255,0.18)";
          ctx.beginPath();
          ctx.moveTo(x0 + 0.5, 0);
          ctx.lineTo(x0 + 0.5, H);
          ctx.stroke();
        }
        ctx.font = "600 9px ui-monospace, monospace";
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.fillText("RGB"[ch], x0 + 3, 9);
        // Reference lines: 0 / 50 / 100
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        for (const ire of [0, 0.5, 1]) {
          const y = Math.round(H - ire * (H - 1));
          ctx.beginPath();
          ctx.moveTo(x0, y + 0.5);
          ctx.lineTo(x0 + Math.floor(lanePx), y + 0.5);
          ctx.stroke();
        }
        const base = ch * 256 * LANE_W;
        const lw = Math.ceil(lanePx / LANE_W);
        for (let l = 0; l < 256; l++) {
          for (let lane = 0; lane < LANE_W; lane++) {
            const vAcc = PACC[base + l * LANE_W + lane];
            if (vAcc <= 0.5) continue;
            const a = Math.min(1, vAcc / 14);
            const px = x0 + Math.floor((lane / LANE_W) * lanePx);
            const py = Math.floor(H - (l / 255) * (H - 1));
            ctx.fillStyle = `${trace[ch]}${a})`;
            ctx.fillRect(px, py, lw, 1);
          }
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [source]);

  return (
    <canvas
      ref={canvasRef}
      width={180}
      height={104}
      className="pointer-events-none absolute bottom-2 left-2 z-[25] rounded ring-1 ring-white/10"
      aria-hidden="true"
      title={mode === "wfm" ? "Luma waveform (preview only)" : "RGB parade (preview only)"}
    />
  );
}
