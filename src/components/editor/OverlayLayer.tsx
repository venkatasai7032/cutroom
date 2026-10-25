"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useEditorStore, type OverlayItem } from "../../store/editorStore";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function OverlayLayer() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const overlays = useEditorStore((s) => s.overlays);
  const assets = useEditorStore((s) => s.overlayAssets);
  const playhead = useEditorStore((s) => s.playhead);
  const selectedId = useEditorStore((s) => s.selectedOverlayId);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function track(
    move: (ev: PointerEvent) => void
  ) {
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function startMove(e: ReactPointerEvent, o: OverlayItem) {
    e.preventDefault();
    e.stopPropagation();
    const st = useEditorStore.getState();
    st.selectOverlay(o.id);
    st.setPlaying(false);
    st.beginEdit();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = o.x;
    const oy = o.y;
    const w = size.w || 1;
    const h = size.h || 1;
    track((ev) => {
      useEditorStore.getState().updateOverlay(o.id, {
        x: clamp(ox + ((ev.clientX - sx) / w) * 100, 0, 100),
        y: clamp(oy + ((ev.clientY - sy) / h) * 100, 0, 100),
      });
    });
  }

  function startScale(e: ReactPointerEvent, o: OverlayItem) {
    e.preventDefault();
    e.stopPropagation();
    const el = wrapRef.current;
    if (!el) return;
    const st = useEditorStore.getState();
    st.selectOverlay(o.id);
    st.setPlaying(false);
    st.beginEdit();
    const rect = el.getBoundingClientRect();
    const cx = rect.left + (o.x / 100) * rect.width;
    const cy = rect.top + (o.y / 100) * rect.height;
    const r0 = Math.max(1, Math.hypot(e.clientX - cx, e.clientY - cy));
    const s0 = o.scale;
    track((ev) => {
      const r = Math.hypot(ev.clientX - cx, ev.clientY - cy);
      useEditorStore.getState().updateOverlay(o.id, { scale: (s0 * r) / r0 });
    });
  }

  const visible = overlays
    .filter((o) => playhead >= o.start && playhead < o.start + o.duration)
    .sort((a, b) => b.row - a.row);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {visible.map((o) => {
        const a = assets.find((x) => x.id === o.assetId);
        if (!a || a.width <= 0) return null;
        const w = o.scale * size.w;
        const h = w * (a.height / a.width);
        const selected = o.id === selectedId;
        return (
          <div
            key={o.id}
            onPointerDown={(e) => startMove(e, o)}
            className={`pointer-events-auto absolute cursor-move touch-none select-none ${
              selected ? "outline outline-dashed outline-cyan-400" : ""
            }`}
            style={{
              left: `${o.x}%`,
              top: `${o.y}%`,
              width: w,
              height: h,
              opacity: o.opacity,
              transform: `translate(-50%, -50%) rotate(${o.rotation}deg)`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={a.url}
              alt=""
              draggable={false}
              className="h-full w-full select-none"
            />
            {selected && (
              <div
                onPointerDown={(e) => startScale(e, o)}
                className="absolute -right-2 -bottom-2 h-4 w-4 cursor-nwse-resize touch-none rounded-sm bg-cyan-400"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}