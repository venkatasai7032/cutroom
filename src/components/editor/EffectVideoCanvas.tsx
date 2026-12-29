"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { applyMask, maskFor } from "../../engine/cutout";
import { applyShapeMask, clipShapeMask, type Mask } from "../../lib/mask";
import { applyLut } from "../../lib/lutGl";
import { renderWebglFx } from "../../lib/webglFx";
import { applyBeauty, type BeautyFx } from "../../lib/beauty";
import type { ParsedCube } from "../../lib/cube";
import type { Fx } from "../../store/editorStore";
import { drawFitted, type FitMode } from "../../lib/fit";
import { blurRadius } from "../../lib/portrait";
import { applyErase } from "../../engine/erase";
import type { PenPoint } from "../../lib/pen";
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
  lutStrength = 1,
  subject = false,
  portraitBlur = 0,
  maskBlur = 0,
  erase,
  fx,
  beauty,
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
  /** LUT mix 0 - 1. */
  lutStrength?: number;
  /** Cut the background out (AI background removal). */
  subject?: boolean;
  /** Blur the background behind the subject (0 - 100). */
  portraitBlur?: number;
  /** Blur inside the shape mask (0 - 100), for privacy blur. */
  maskBlur?: number;
  /** Magic-erase polygon (percent of frame); filled from its surroundings. */
  erase?: PenPoint[];
  /** Segment FX object; WebGL effects with intensity > 0 are applied. */
  fx?: Fx | null;
  /** Project-level beauty settings (skin smooth, brighten, teeth whiten). */
  beauty?: BeautyFx | null;
  className?: string;
  style?: CSSProperties;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const subjectCanvas = useRef<HTMLCanvasElement | null>(null);
  const busyRef = useRef(false);
  const lastRef = useRef(0);
  const status = useAiStore((s) => s.status);

  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));

  useEffect(() => {
    let raf = 0;
    let stopped = false;

    const refreshMask = (v: HTMLVideoElement) => {
      if (!subject && portraitBlur <= 0) return;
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
      const subjectMask = maskRef.current;
      ctx.clearRect(0, 0, w, h);
      if (portraitBlur > 0 && subjectMask) {
        // Blurred background, then the sharp subject on top.
        const radius = blurRadius(portraitBlur, h);
        ctx.filter = `blur(${radius}px)`;
        drawFitted(ctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
        ctx.filter = "none";
        if (!subjectCanvas.current) subjectCanvas.current = document.createElement("canvas");
        const sc = subjectCanvas.current;
        sc.width = w;
        sc.height = h;
        const sctx = sc.getContext("2d");
        if (sctx) {
          sctx.clearRect(0, 0, w, h);
          drawFitted(sctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
          applyMask(sctx, subjectMask, w, h);
          ctx.drawImage(sc, 0, 0);
        }
      } else {
        drawFitted(ctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
        if (subject && subjectMask) applyMask(ctx, subjectMask, w, h);
      }
      // Magic erase cleans the frame itself, before masks/LUT/FX below.
      if (erase && erase.length >= 3) applyErase(ctx, w, h, erase);
      if (maskBlur > 0 && mask?.enabled) {
        // Privacy blur: shape selects the area to blur, everything else is sharp.
        if (!subjectCanvas.current) subjectCanvas.current = document.createElement("canvas");
        const bc = subjectCanvas.current;
        bc.width = w;
        bc.height = h;
        const bctx = bc.getContext("2d");
        if (bctx) {
          bctx.clearRect(0, 0, w, h);
          bctx.filter = `blur(${blurRadius(maskBlur, h)}px)`;
          bctx.drawImage(c, 0, 0);
          bctx.filter = "none";
          ctx.save();
          clipShapeMask(ctx, w, h, mask, localTime);
          ctx.drawImage(bc, 0, 0);
          ctx.restore();
        }
      } else if (mask?.enabled) {
        applyShapeMask(ctx, w, h, mask, localTime);
      }
      if (lut) {
        const out = applyLut(c, w, h, lut, lutStrength);
        if (out) {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(out, 0, 0, w, h);
        }
      }
      // WebGL video effects (glitch, VHS, film grain, etc.)
      if (fx) {
        const wgl: [string, number][] = [
          ["glitch", fx.glitch ?? 0],
          ["rgb-split", fx.rgbSplit ?? 0],
          ["vhs", fx.vhs ?? 0],
          ["film-grain", fx.filmGrain ?? 0],
          ["pixelate", fx.pixelate ?? 0],
          ["mirror", fx.mirror ?? 0],
          ["zoom-punch", fx.zoomPunch ?? 0],
          ["shake", fx.shake ?? 0],
          ["light-leak", fx.lightLeak ?? 0],
          ["vignette", fx.vignette ?? 0],
          ["blur-zoom", fx.blurZoom ?? 0],
        ];
        let src: TexImageSource = c;
        for (const [kind, intensity] of wgl) {
          if ((intensity as number) <= 0) continue;
          const out = renderWebglFx(
            src,
            kind as Parameters<typeof renderWebglFx>[1],
            intensity as number,
            w,
            h,
            localTime ?? 0
          );
          if (out) {
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(out, 0, 0, w, h);
            src = out;
          }
        }
      }
      // Beauty (skin smooth, brighten, teeth whiten) applied on CPU pixels
      if (beauty) {
        applyBeauty(c, w, h, beauty);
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
  }, [videoRef, w, h, fit, status, mask, localTime, lut, lutStrength, subject, portraitBlur, maskBlur, erase, fx, beauty]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: "100%", height: "100%", ...style }}
    />
  );
}
