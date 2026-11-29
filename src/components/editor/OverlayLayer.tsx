"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  useEditorStore,
  type OverlayAsset,
  type OverlayItem,
} from "../../store/editorStore";
import { applyChroma } from "../../lib/chroma";
import { resolveOverlay } from "../../lib/animation";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function VideoOverlay({
  o,
  asset,
  visible,
}: {
  o: OverlayItem;
  asset: OverlayAsset;
  visible: boolean;
}) {
  const vRef = useRef<HTMLVideoElement>(null);
  const cRef = useRef<HTMLCanvasElement>(null);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const chroma = o.chroma?.enabled ? o.chroma : null;
  const enabled = chroma !== null;
  const key = chroma
    ? `${chroma.color}|${chroma.similarity}|${chroma.smoothness}`
    : "";

  useEffect(() => {
    const v = vRef.current;
    if (v) v.volume = clamp(o.volume ?? 1, 0, 1);
  }, [o.volume]);

  useEffect(() => {
    const v = vRef.current;
    if (!v) return;
    if (!visible) {
      if (!v.paused) v.pause();
      return;
    }
    const maxT = Math.max(0, (v.duration || asset.duration) - 0.05);
    const want = Math.min(o.offset + (playhead - o.start), maxT);
    if (!isPlaying) {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - want) > 0.03) v.currentTime = want;
    } else {
      if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = want;
      if (v.paused) v.play().catch(() => {});
    }
  }, [playhead, isPlaying, visible, o.offset, o.start, asset.duration]);

  useEffect(() => {
    if (!enabled) return;
    const v = vRef.current;
    const c = cRef.current;
    if (!v || !c) return;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const cfg = useEditorStore
      .getState()
      .overlays.find((x) => x.id === o.id)?.chroma;
    if (!cfg) return;
    let raf = 0;
    let last = "";
    const loop = () => {
      if (v.readyState >= 2 && v.videoWidth > 0) {
        const scale = Math.min(1, 640 / v.videoWidth);
        const cw = Math.max(2, Math.round(v.videoWidth * scale));
        const ch = Math.max(2, Math.round(v.videoHeight * scale));
        const stamp = `${v.currentTime}|${cw}|${key}`;
        if (stamp !== last) {
          last = stamp;
          if (c.width !== cw || c.height !== ch) {
            c.width = cw;
            c.height = ch;
          }
          ctx.clearRect(0, 0, cw, ch);
          ctx.drawImage(v, 0, 0, cw, ch);
          applyChroma(ctx, cw, ch, cfg);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled, key, o.id]);

  return (
    <>
      <video
        ref={vRef}
        src={asset.url}
        playsInline
        preload="auto"
        className={
          enabled
            ? "pointer-events-none absolute h-px w-px opacity-0"
            : "pointer-events-none h-full w-full select-none object-fill"
        }
      />
      {enabled && <canvas ref={cRef} className="h-full w-full" />}
    </>
  );
}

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

  function track(move: (ev: PointerEvent) => void) {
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
    const ox = resolveOverlay(o, useEditorStore.getState().playhead - o.start).x;
    const oy = resolveOverlay(o, useEditorStore.getState().playhead - o.start).y;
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
    const rs = resolveOverlay(o, useEditorStore.getState().playhead - o.start);
    const cx = rect.left + (rs.x / 100) * rect.width;
    const cy = rect.top + (rs.y / 100) * rect.height;
    const r0 = Math.max(1, Math.hypot(e.clientX - cx, e.clientY - cy));
    const s0 = rs.scale;
    track((ev) => {
      const r = Math.hypot(ev.clientX - cx, ev.clientY - cy);
      useEditorStore.getState().updateOverlay(o.id, { scale: (s0 * r) / r0 });
    });
  }

  const ordered = [...overlays].sort((a, b) => b.row - a.row);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {ordered.map((o) => {
        const a = assets.find((x) => x.id === o.assetId);
        if (!a || a.width <= 0) return null;
        const visible = playhead >= o.start && playhead < o.start + o.duration;
        const r = resolveOverlay(o, playhead - o.start);
        const w = r.scale * size.w;
        const h = w * (a.height / a.width);
        const selected = o.id === selectedId;
        return (
          <div
            key={o.id}
            onPointerDown={(e) => startMove(e, o)}
            className={`absolute cursor-move touch-none select-none ${
              selected && visible
                ? "outline outline-dashed outline-cyan-400"
                : ""
            }`}
            style={{
              left: `${r.x}%`,
              top: `${r.y}%`,
              width: w,
              height: h,
              opacity: r.opacity,
              mixBlendMode: (o.blend ?? "normal") as React.CSSProperties["mixBlendMode"],
              visibility: visible ? "visible" : "hidden",
              pointerEvents: visible ? "auto" : "none",
              transform: `translate(-50%, -50%) rotate(${r.rotation}deg)`,
            }}
          >
            {a.kind === "video" ? (
              <VideoOverlay o={o} asset={a} visible={visible} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={a.url}
                alt=""
                draggable={false}
                className="h-full w-full select-none"
              />
            )}
            {selected && visible && (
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