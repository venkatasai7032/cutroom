"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { applyMask, maskFor } from "../../engine/cutout";
import { applyShapeMask, type Mask } from "../../lib/mask";
import { applyLut } from "../../lib/lutGl";
import type { ParsedCube } from "../../lib/cube";
import { drawFitted, type FitMode } from "../../lib/fit";
import { useAiStore } from "../../store/aiStore";

const MASK_INTERVAL = 280;

/**
 * Mirrors a playing <video> into a canvas with the subject mask applied, so the
 * preview shows what the exported cutout will look like. The mask is refreshed
 * a few times per second; the frame itself stays smooth.
 */
export default function EffectVideoCanvas({
  videoRef,
  width,
  height,
  fit = "contain",
  mask,
  localTime = 0,
  lut,
  className,
  style,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  width: number;
  height: number;
  fit?: FitMode;
  /** Shape mask applied on top of the frame. */
  mask?: Mask;
  /** Local output time, used for mask keyframes. */
  localTime?: number;
  /** Imported .cube LUT applied on the GPU. */
  lut?: ParsedCube | null;
  className?: string;
  style?: CSSProperties;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const busyRef = useRef(false);
  const lastRef = useRef(0);
  const status = useAiStore((s) => s.status);

  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));

  useEffect(() => {
    let raf = 0;
    let stopped = false;

    const refreshMask = (v: HTMLVideoElement) => {
      if (busyRef.current || status === "error") return;
      busyRef.current = true;
      const small = document.createElement("canvas");
      const s = Math.min(1, 320 / Math.max(w, h));
      small.width = Math.max(2, Math.round(w * s));
      small.height = Math.max(2, Math.round(h * s));
      const sctx = small.getContext("2d");
      if (sctx) {
        drawFitted(
          sctx,
          v,
          v.videoWidth,
          v.videoHeight,
          0,
          0,
          small.width,
          small.height,
          fit
        );
      }
      maskFor(small, 320)
        .then((mask) => {
          if (!stopped) maskRef.current = mask;
        })
        .catch(() => {
          // keep the previous mask (or none) and try again later
        })
        .finally(() => {
          busyRef.current = false;
        });
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = videoRef.current;
      const c = canvasRef.current;
      if (!v || !c || v.readyState < 2 || !v.videoWidth) return;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      drawFitted(ctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
      if (maskRef.current) applyMask(ctx, maskRef.current, w, h);
      if (mask?.enabled) applyShapeMask(ctx, w, h, mask, localTime);
      if (lut) {
        const out = applyLut(c, w, h, lut);
        if (out) {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(out, 0, 0, w, h);
        }
      }
      const now = performance.now();
      if (now - lastRef.current > MASK_INTERVAL) {
        lastRef.current = now;
        refreshMask(v);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
  }, [videoRef, w, h, fit, status, mask, localTime, lut]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: "100%", height: "100%", ...style }}
    />
  );
}
