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
import { CSS_OBJECT_FIT, drawFitted, type FitMode } from "../../lib/fit";
import { applyMask, maskFor } from "../../engine/cutout";
import { applyShapeMask, clipShapeMask, resolveMask, type Mask } from "../../lib/mask";
import { blurRadius } from "../../lib/portrait";
import { useAiStore } from "../../store/aiStore";
import VfxCanvas from "./VfxCanvas";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function VideoOverlay({
  o,
  asset,
  visible,
  boxW,
  boxH,
  fit,
}: {
  o: OverlayItem;
  asset: OverlayAsset;
  visible: boolean;
  boxW: number;
  boxH: number;
  fit: FitMode;
}) {
  const vRef = useRef<HTMLVideoElement>(null);
  const cRef = useRef<HTMLCanvasElement>(null);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const chroma = o.chroma?.enabled ? o.chroma : null;
  const cutout = !!o.cutout;
  const chromaOn = chroma !== null;
  const enabled = chromaOn || cutout || !!o.mask?.enabled || (o.maskBlur ?? 0) > 0;
  const aiStatus = useAiStore((st) => st.status);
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
    const src = document.createElement("canvas");
    const sctx = src.getContext("2d", { willReadFrequently: true });
    if (!sctx) return;

    let mask: HTMLCanvasElement | null = null;
    let busy = false;
    let lastMask = 0;
    let last = "";
    let raf = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (v.readyState < 2 || v.videoWidth === 0) return;
      const scale = Math.min(1, 640 / Math.max(1, boxW));
      const cw = Math.max(2, Math.round(boxW * scale));
      const ch = Math.max(2, Math.round(boxH * scale));
      if (c.width !== cw || c.height !== ch) {
        c.width = cw;
        c.height = ch;
      }
      if (src.width !== cw || src.height !== ch) {
        src.width = cw;
        src.height = ch;
      }
      const stamp = `${v.currentTime}|${cw}|${ch}|${key}|${fit}|${cutout}`;
      const redraw = !chromaOn || stamp !== last;
      if (redraw) {
        last = stamp;
        sctx.clearRect(0, 0, cw, ch);
        drawFitted(sctx, v, v.videoWidth, v.videoHeight, 0, 0, cw, ch, fit);
        const cfg = useEditorStore
          .getState()
          .overlays.find((x) => x.id === o.id)?.chroma;
        if (cfg?.enabled) applyChroma(sctx, cw, ch, cfg);
      }
      if (cutout && aiStatus !== "error" && !busy && now - lastMask > 300) {
        lastMask = now;
        busy = true;
        const small = document.createElement("canvas");
        const k = Math.min(1, 320 / Math.max(cw, ch));
        small.width = Math.max(2, Math.round(cw * k));
        small.height = Math.max(2, Math.round(ch * k));
        const smallCtx = small.getContext("2d");
        if (smallCtx) {
          smallCtx.drawImage(src, 0, 0, small.width, small.height);
          maskFor(small, 320)
            .then((m) => {
              mask = m;
            })
            .catch(() => {
              // keep the previous mask and retry on the next tick
            })
            .finally(() => {
              busy = false;
            });
        } else {
          busy = false;
        }
      }
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(src, 0, 0);
      if (mask) applyMask(ctx, mask, cw, ch);
      const shape = useEditorStore.getState().overlays.find((x) => x.id === o.id)?.mask;
      const shapeBlur =
        useEditorStore.getState().overlays.find((x) => x.id === o.id)?.maskBlur ?? 0;
      if (shape?.enabled && shapeBlur > 0) {
        const t = useEditorStore.getState().playhead;
        const bc = document.createElement("canvas");
        bc.width = cw;
        bc.height = ch;
        const bctx = bc.getContext("2d");
        if (bctx) {
          bctx.filter = `blur(${blurRadius(shapeBlur, ch)}px)`;
          bctx.drawImage(c, 0, 0);
          ctx.save();
          clipShapeMask(ctx, cw, ch, shape, t - o.start);
          ctx.drawImage(bc, 0, 0);
          ctx.restore();
        }
      } else if (shape?.enabled) {
        const t = useEditorStore.getState().playhead;
        applyShapeMask(ctx, cw, ch, shape, t - o.start);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled, cutout, chromaOn, aiStatus, key, o.id, o.start, boxW, boxH, fit]);

  return (
    <>
      <video
        ref={vRef}
        src={asset.offline ? undefined : asset.url}
        playsInline
        preload="auto"
        className={
          enabled
            ? "pointer-events-none absolute h-px w-px opacity-0"
            : "pointer-events-none h-full w-full select-none"
        }
        style={enabled ? undefined : { objectFit: CSS_OBJECT_FIT[fit] }}
      />
      {enabled && <canvas ref={cRef} className="h-full w-full" />}
    </>
  );
}

const imageCache = new Map<string, HTMLImageElement>();

function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url);
  if (cached?.complete && cached.naturalWidth > 0) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = reject;
    img.src = url;
  });
}

function ImageEffect({
  asset,
  fit,
  boxW,
  boxH,
  cutout,
  mask,
  localTime,
  maskBlur = 0,
}: {
  asset: OverlayAsset;
  fit: FitMode;
  boxW: number;
  boxH: number;
  cutout: boolean;
  mask?: Mask;
  localTime: number;
  maskBlur?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const status = useAiStore((s) => s.status);
  const resolved = mask?.enabled ? resolveMask(mask, localTime) : null;
  const maskKey = resolved
    ? `${mask?.shape}|${mask?.invert}|${resolved.x.toFixed(1)}|${resolved.y.toFixed(1)}|${resolved.w.toFixed(1)}|${resolved.h.toFixed(1)}|${resolved.rotation.toFixed(1)}|${resolved.feather.toFixed(1)}|${resolved.angle.toFixed(1)}`
    : "";

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = Math.max(2, Math.round(boxW));
    const h = Math.max(2, Math.round(boxH));
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    let cancelled = false;
    loadImage(asset.url)
      .then((img) => {
        if (cancelled) return;
        ctx.clearRect(0, 0, w, h);
        drawFitted(ctx, img, img.naturalWidth, img.naturalHeight, 0, 0, w, h, fit);
        if (mask?.enabled && maskBlur > 0) {
          const bc = document.createElement("canvas");
          bc.width = w;
          bc.height = h;
          const bctx = bc.getContext("2d");
          if (bctx) {
            bctx.filter = `blur(${blurRadius(maskBlur, h)}px)`;
            bctx.drawImage(c, 0, 0);
            ctx.save();
            clipShapeMask(ctx, w, h, mask, localTime);
            ctx.drawImage(bc, 0, 0);
            ctx.restore();
          }
        } else if (mask?.enabled) {
          applyShapeMask(ctx, w, h, mask, localTime);
        }
        if (cutout && status !== "error") {
          maskFor(c, 384)
            .then((m) => {
              if (!cancelled) applyMask(ctx, m, w, h);
            })
            .catch(() => {
              // keep the uncut image; the toggle explains the error
            });
        }
      })
      .catch(() => {
        // unreadable image
      });
    return () => {
      cancelled = true;
    };
  }, [asset.url, fit, boxW, boxH, status, cutout, mask, localTime, maskKey, maskBlur]);

  return <canvas ref={ref} className="h-full w-full" />;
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
        const fit: FitMode = o.fit ?? "natural";
        const w = r.scale * size.w;
        const h = fit === "natural" ? w * (a.height / a.width) : r.scale * size.h;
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
            {a.vfx ? (
              <VfxCanvas
                variantId={a.vfx}
                seed={a.vfxSeed ?? 1}
                itemStart={o.start}
                offset={o.offset}
              />
            ) : a.kind === "video" ? (
              <VideoOverlay
                o={o}
                asset={a}
                visible={visible}
                boxW={w}
                boxH={h}
                fit={fit}
              />
            ) : o.cutout || o.mask?.enabled || (o.maskBlur ?? 0) > 0 ? (
              <ImageEffect
                asset={a}
                fit={fit}
                boxW={w}
                boxH={h}
                cutout={!!o.cutout}
                mask={o.mask}
                maskBlur={o.maskBlur ?? 0}
                localTime={playhead - o.start}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={a.offline ? undefined : a.url}
                alt=""
                draggable={false}
                className="h-full w-full select-none"
                style={{ objectFit: CSS_OBJECT_FIT[fit] }}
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