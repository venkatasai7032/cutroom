"use client";

import { useEffect, useRef } from "react";
import { useEditorStore } from "../../store/editorStore";
import { drawVfxFrame, findVfxVariant } from "../../lib/vfx";

/**
 * Live procedural VFX layer for one overlay item. Deterministic in
 * timeline time, so scrubbing/pausing the playhead moves the effect
 * exactly like the exporter will render it.
 */
export default function VfxCanvas({
  variantId,
  seed,
  itemStart,
  offset,
}: {
  variantId: string;
  seed: number;
  itemStart: number;
  offset: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const variant = findVfxVariant(variantId);
    if (!variant) return;
    let raf = 0;
    let lastT = -1;
    const loop = () => {
      const c = ref.current;
      if (c) {
        const t = Math.max(
          0,
          useEditorStore.getState().playhead - itemStart + offset,
        );
        if (Math.abs(t - lastT) > 0.001 || c.width === 0) {
          lastT = t;
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const cw = Math.max(2, Math.round(c.clientWidth * dpr));
          const ch = Math.max(2, Math.round(c.clientHeight * dpr));
          if (c.width !== cw || c.height !== ch) {
            c.width = cw;
            c.height = ch;
          }
          const ctx = c.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, cw, ch);
            drawVfxFrame(ctx, cw, ch, variant, seed, t);
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [variantId, seed, itemStart, offset]);

  return <canvas ref={ref} className="h-full w-full" aria-hidden="true" />;
}
