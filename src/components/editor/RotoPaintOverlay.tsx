"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { useEditorStore } from "../../store/editorStore";
import { strokeWeightAt, type RotoStroke } from "../../lib/roto";

/**
 * Pointer layer for painting Roto Brush strokes over the preview.
 * Cyan = subject (keep), rose = background (remove). Stroke opacity
 * follows the same time falloff the mask uses, so faded strokes are
 * visibly faded here too. Commits one stroke per pointer-up.
 */
export default function RotoPaintOverlay({
  segId,
  localTime,
  strokes,
}: {
  segId: string;
  localTime: number;
  strokes: RotoStroke[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<RotoStroke | null>(null);
  const cursorRef = useRef<{ x: number; y: number } | null>(null);
  const localRef = useRef(localTime);
  const strokesRef = useRef(strokes);

  useEffect(() => {
    localRef.current = localTime;
    strokesRef.current = strokes;
  });

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const c = canvasRef.current;
      if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(2, Math.round(c.clientWidth * dpr));
      const ch = Math.max(2, Math.round(c.clientHeight * dpr));
      if (c.width !== cw || c.height !== ch) {
        c.width = cw;
        c.height = ch;
      }
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, cw, ch);
      const t = localRef.current;
      const minWH = Math.min(cw, ch);
      const paint = (s: RotoStroke, live: boolean) => {
        if (!s.points.length) return;
        const wgt = live ? 1 : strokeWeightAt(s, t);
        if (!live && wgt < 0.02) return;
        ctx.save();
        ctx.globalAlpha = live ? 0.9 : 0.15 + 0.75 * wgt;
        ctx.strokeStyle = s.sign > 0 ? "#22d3ee" : "#fb7185";
        ctx.lineWidth = Math.max(1, s.size * minWH);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        s.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x * cw, p.y * ch);
          else ctx.lineTo(p.x * cw, p.y * ch);
        });
        if (s.points.length === 1) {
          const p = s.points[0];
          ctx.lineTo(p.x * cw + 0.01, p.y * ch + 0.01);
        }
        ctx.stroke();
        ctx.restore();
      };
      for (const s of strokesRef.current) paint(s, false);
      if (liveRef.current) paint(liveRef.current, true);
      const cur = cursorRef.current;
      if (cur) {
        const st = useEditorStore.getState();
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = st.rotoSign > 0 ? "#22d3ee" : "#fb7185";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          cur.x * cw,
          cur.y * ch,
          Math.max(2, (st.rotoSize * minWH) / 2),
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toPos = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  };

  const commit = () => {
    const live = liveRef.current;
    liveRef.current = null;
    cursorRef.current = null;
    if (live && live.points.length) {
      useEditorStore.getState().addRotoStroke(segId, live);
    }
  };

  return (
    <div
      className="absolute inset-0 z-30 cursor-none touch-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const st = useEditorStore.getState();
        const p = toPos(e);
        liveRef.current = {
          sign: st.rotoSign,
          size: st.rotoSize,
          t: localRef.current,
          points: [p],
        };
        cursorRef.current = p;
      }}
      onPointerMove={(e) => {
        const p = toPos(e);
        cursorRef.current = p;
        const live = liveRef.current;
        if (!live) return;
        const last = live.points[live.points.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) > 0.004) {
          live.points.push(p);
        }
      }}
      onPointerUp={commit}
      onPointerCancel={commit}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />
      <p className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-cyan-200">
        Paint the subject to keep it, the background to remove it · paint
        again at other moments for moving areas
      </p>
    </div>
  );
}
