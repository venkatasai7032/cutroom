"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { useEditorStore, type TextOverlay } from "../../store/editorStore";
import { drawAnimatedText, loadTextFonts, type TextRect } from "../../engine/textRender";
import { resolveTextStyle } from "../../lib/textStyles";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Pixel accurate text / caption layer. Everything is drawn on a canvas with
 * the same renderer used by the exporter, so the preview matches the MP4.
 * Invisible touch targets on top keep the text draggable.
 */
export default function TextLayer({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const texts = useEditorStore((s) => s.texts);
  const playhead = useEditorStore((s) => s.playhead);
  const selectedTextId = useEditorStore((s) => s.selectedTextId);

  useEffect(() => {
    // Ensure bundled Telugu / Devanagari fonts are loaded before the first
    // preview frame is drawn.
    void loadTextFonts();
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const boxes: { id: string; box: TextRect }[] = [];
    for (const tx of texts) {
      if (playhead < tx.start || playhead >= tx.start + tx.duration) continue;
      const box = drawAnimatedText(ctx, tx, width, height, playhead);
      if (box) boxes.push({ id: tx.id, box });
    }

    if (selectedTextId) {
      const found = boxes.find((b) => b.id === selectedTextId);
      if (found) {
        ctx.save();
        ctx.strokeStyle = "#22d3ee";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(
          found.box.x - 6,
          found.box.y - 6,
          found.box.w + 12,
          found.box.h + 12
        );
        ctx.restore();
      }
    }
  }, [texts, playhead, width, height, selectedTextId]);

  function startDrag(e: ReactPointerEvent, t: TextOverlay) {
    e.preventDefault();
    e.stopPropagation();
    const st = useEditorStore.getState();
    st.selectText(t.id);
    st.beginEdit();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = t.x;
    const oy = t.y;
    const move = (ev: PointerEvent) => {
      useEditorStore.getState().updateText(t.id, {
        x: clamp(ox + ((ev.clientX - sx) / Math.max(1, width)) * 100, 0, 100),
        y: clamp(oy + ((ev.clientY - sy) / Math.max(1, height)) * 100, 0, 100),
      });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const visible = texts.filter(
    (t) => playhead >= t.start && playhead < t.start + t.duration
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        style={{ width, height }}
      />
      {visible.map((t) => {
        const st = resolveTextStyle(t);
        const px = (height * t.size) / 100;
        const len = Math.max(1, t.text.length);
        const estW = Math.min(width * 0.95, Math.max(px * 1.2, len * px * 0.56));
        const estH = px * st.lineHeight * 1.35;
        return (
          <div
            key={t.id}
            onPointerDown={(e) => startDrag(e, t)}
            className="pointer-events-auto absolute cursor-move touch-none"
            style={{
              left: `${t.x}%`,
              top: `${t.y}%`,
              width: estW,
              height: estH,
              transform: "translate(-50%, -50%)",
            }}
          />
        );
      })}
    </div>
  );
}
