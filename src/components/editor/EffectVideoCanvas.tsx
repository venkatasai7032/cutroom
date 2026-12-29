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
import { rotoActive, rotoMaskCanvas, type RotoConfig } from "../../lib/roto";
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
  roto,
  rotoView = false,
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
  /** Roto Brush config: stroke-corrected subject mask + background mode. */
  roto?: RotoConfig | null;
  /** Show the corrected mask as a tinted overlay instead of compositing. */
  rotoView?: boolean;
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
  const baseMaskRef = useRef<HTMLCanvasElement | null>(null);
  const rotoRef = useRef<RotoConfig | null>(null);
  const rotoViewRef = useRef(false);
  const localTimeRef = useRef(0);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const tintRef = useRef<HTMLCanvasElement | null>(null);
  const tintBgRef = useRef<HTMLCanvasElement | null>(null);
  const combineKeyRef = useRef("");
  useEffect(() => {
    rotoRef.current = roto ?? null;
    rotoViewRef.current = rotoView;
    localTimeRef.current = localTime;
  });

  // Background image for roto "image" mode (decoded once per source).
  useEffect(() => {
    const src = roto?.mode === "image" ? roto.bgImage : undefined;
    if (!src) {
      bgImgRef.current = null;
      return;
    }
    if (bgImgRef.current?.src === src) return;
    const img = new Image();
    img.onload = () => {
      bgImgRef.current = img;
    };
    img.onerror = () => {
      bgImgRef.current = null;
    };
    img.src = src;
  }, [roto]);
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
      if (!subject && portraitBlur <= 0 && !rotoActive(rotoRef.current)) return;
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
          if (stopped) return;
          baseMaskRef.current = mask;
          const cfg = rotoRef.current;
          maskRef.current =
            rotoActive(cfg) && cfg
              ? (rotoMaskCanvas(mask, cfg, localTimeRef.current) ?? mask)
              : mask;
          combineKeyRef.current = "";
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
      // Re-bake stroke corrections when strokes/feather/time changed
      // (covers painting while paused without waiting for the AI refresh).
      const rotoCfgNow = rotoRef.current;
      if (rotoActive(rotoCfgNow) && rotoCfgNow && baseMaskRef.current) {
        const key = `${rotoCfgNow.strokes.length}|${rotoCfgNow.feather}|${Math.floor(localTimeRef.current * 2)}`;
        if (key !== combineKeyRef.current) {
          combineKeyRef.current = key;
          const combined = rotoMaskCanvas(
            baseMaskRef.current,
            rotoCfgNow,
            localTimeRef.current,
          );
          if (combined) maskRef.current = combined;
        }
      }
      const subjectMask = maskRef.current;
      const rotoCfg = rotoActive(rotoCfgNow) ? rotoCfgNow : null;
      ctx.clearRect(0, 0, w, h);
      const drawSubject = () => {
        if (!subjectCanvas.current) subjectCanvas.current = document.createElement("canvas");
        const sc = subjectCanvas.current;
        sc.width = w;
        sc.height = h;
        const sctx = sc.getContext("2d");
        if (sctx) {
          sctx.clearRect(0, 0, w, h);
          drawFitted(sctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
          if (subjectMask) applyMask(sctx, subjectMask, w, h);
          ctx.drawImage(sc, 0, 0);
        }
      };
      if (rotoCfg && rotoViewRef.current && subjectMask) {
        // Mask view: green = subject kept, red = background removed.
        drawFitted(ctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
        if (!tintRef.current) tintRef.current = document.createElement("canvas");
        if (!tintBgRef.current) tintBgRef.current = document.createElement("canvas");
        const tc = tintRef.current;
        tc.width = w;
        tc.height = h;
        const tctx = tc.getContext("2d");
        const bc = tintBgRef.current;
        bc.width = w;
        bc.height = h;
        const bctx2 = bc.getContext("2d");
        if (tctx && bctx2) {
          tctx.clearRect(0, 0, w, h);
          tctx.drawImage(subjectMask, 0, 0, w, h);
          tctx.globalCompositeOperation = "source-in";
          tctx.fillStyle = "rgba(34,197,94,0.5)";
          tctx.fillRect(0, 0, w, h);
          tctx.globalCompositeOperation = "source-over";
          bctx2.clearRect(0, 0, w, h);
          bctx2.fillStyle = "rgba(244,63,94,0.4)";
          bctx2.fillRect(0, 0, w, h);
          bctx2.globalCompositeOperation = "destination-out";
          bctx2.drawImage(subjectMask, 0, 0, w, h);
          bctx2.globalCompositeOperation = "source-over";
          ctx.drawImage(bc, 0, 0);
          ctx.drawImage(tc, 0, 0);
        }
      } else if (rotoCfg && subjectMask && rotoCfg.mode === "color") {
        ctx.fillStyle = rotoCfg.color;
        ctx.fillRect(0, 0, w, h);
        drawSubject();
      } else if (rotoCfg && subjectMask && rotoCfg.mode === "image" && bgImgRef.current) {
        const bg = bgImgRef.current;
        drawFitted(ctx, bg, bg.naturalWidth || 2, bg.naturalHeight || 2, 0, 0, w, h, "cover");
        drawSubject();
      } else if (rotoCfg && subjectMask && rotoCfg.mode === "blur" && rotoCfg.blur > 0) {
        ctx.filter = `blur(${blurRadius(rotoCfg.blur, h)}px)`;
        drawFitted(ctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
        ctx.filter = "none";
        drawSubject();
      } else if (portraitBlur > 0 && subjectMask && !rotoCfg) {
        // Blurred background, then the sharp subject on top.
        const radius = blurRadius(portraitBlur, h);
        ctx.filter = `blur(${radius}px)`;
        drawFitted(ctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
        ctx.filter = "none";
        drawSubject();
      } else {
        drawFitted(ctx, v, v.videoWidth, v.videoHeight, 0, 0, w, h, fit);
        const doCut = rotoCfg ? rotoCfg.mode === "remove" : subject;
        if (doCut && subjectMask) applyMask(ctx, subjectMask, w, h);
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
  }, [videoRef, w, h, fit, status, mask, localTime, lut, lutStrength, subject, roto, portraitBlur, maskBlur, erase, fx, beauty]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: "100%", height: "100%", ...style }}
    />
  );
}
