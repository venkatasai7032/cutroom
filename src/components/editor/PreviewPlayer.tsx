"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useEditorStore, type TextOverlay } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { resolveRatio } from "../../lib/aspect";
import { fxToPreviewCss } from "../../lib/fx";
import { vignetteCss } from "../../lib/grade";
import { locate, totalDuration } from "../../lib/timeline";
import { transitionAt, transitionStyles } from "../../lib/transition";
import OverlayLayer from "./OverlayLayer";
import { withXf } from "../../lib/xform";
import { textAnimState, textTransform, typedParts } from "../../lib/animation";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function PreviewPlayer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const video2Ref = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const texts = useEditorStore((s) => s.texts);
  const selectedTextId = useEditorStore((s) => s.selectedTextId);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const aspect = useProjectStore((s) => s.aspect);

  const loc = locate(timeline, playhead);
  const seg = loc ? timeline[loc.index] : null;
  const clip = seg ? clips.find((c) => c.id === seg.clipId) : null;
  const sourceTime =
    seg && loc ? seg.start + loc.offset * (seg.speed ?? 1) : 0;

  const firstClip = clips.find((c) => c.id === timeline[0]?.clipId) ?? null;
  const ratio = resolveRatio(aspect, firstClip);
  const stageW = Math.max(0, Math.min(box.w, box.h * ratio));
  const stageH = stageW / ratio;
  const fxCss = fxToPreviewCss(seg?.fx, stageH, seg?.id);

  // Transition state (outgoing = a, incoming = b)
  const tr = transitionAt(timeline, playhead);
  const mainIsA = tr?.currentIs === "a";
  const other = tr ? (mainIsA ? tr.b : tr.a) : null;
  const otherSeg = other ? timeline[other.index] : null;
  const otherClip = otherSeg
    ? clips.find((c) => c.id === otherSeg.clipId)
    : null;
  const otherTime = other?.time ?? 0;
  const ts = tr ? transitionStyles(tr.type, tr.progress) : null;
  const mainTop = ts ? (mainIsA ? ts.aOnTop : !ts.aOnTop) : true;
  const mainLocal = seg ? Math.max(0, (sourceTime - seg.start) / (seg.speed ?? 1)) : 0;
  const mainStyle = withXf(ts ? (mainIsA ? ts.a : ts.b) : {}, seg?.xf, mainLocal);
  const otherLocal = otherSeg ? Math.max(0, (otherTime - otherSeg.start) / (otherSeg.speed ?? 1)) : 0;
  const otherStyle = withXf(ts ? (mainIsA ? ts.b : ts.a) : {}, otherSeg?.xf, otherLocal);

  // Available space track cheyyadam (stage size kosam)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Segment leda clip maarinappudu: src set chesi correct time ki seek
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!seg || !clip) {
      v.pause();
      return;
    }
    const go = () => {
      const st = useEditorStore.getState();
      const l = locate(st.timeline, st.playhead);
      const s = l ? st.timeline[l.index] : null;
      if (!l || !s) return;
      const target = s.start + l.offset * (s.speed ?? 1);
      if (Math.abs(v.currentTime - target) > 0.15) v.currentTime = target;
      v.playbackRate = s.speed ?? 1;
      if (st.isPlaying) v.play().catch(() => {});
    };
    if (v.getAttribute("data-url") !== clip.url) {
      v.setAttribute("data-url", clip.url);
      v.src = clip.url;
      v.addEventListener("loadedmetadata", go, { once: true });
    } else {
      go();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seg?.id, clip?.url]);

  // Transition lo "other" clip frozen frame
  useEffect(() => {
    const v = video2Ref.current;
    if (!v || !otherClip) return;
    const apply = () => {
      if (Math.abs(v.currentTime - otherTime) > 0.03) v.currentTime = otherTime;
    };
    if (v.getAttribute("data-url") !== otherClip.url) {
      v.setAttribute("data-url", otherClip.url);
      v.src = otherClip.url;
      v.addEventListener("loadedmetadata", apply, { once: true });
    } else {
      apply();
    }
  }, [otherClip?.url, otherTime]);

  // Segment volume + speed
  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.volume = seg?.volume ?? 1;
      v.playbackRate = seg?.speed ?? 1;
    }
  }, [seg?.id, seg?.volume, seg?.speed]);

  // Play / pause
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying) v.play().catch(() => {});
    else v.pause();
  }, [isPlaying]);

  // Paused unnappudu playhead ki video frame seek
  useEffect(() => {
    const v = videoRef.current;
    if (!v || isPlaying || !clip) return;
    if (v.readyState > 0) v.currentTime = sourceTime;
  }, [playhead, isPlaying, sourceTime, clip]);

  // Play avtunnappudu playhead ni munduku teesukelle clock
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const st = useEditorStore.getState();
      const total = totalDuration(st.timeline);
      const next = st.playhead + dt;
      if (next >= total) {
        st.setPlayhead(total);
        st.setPlaying(false);
        return;
      }
      st.setPlayhead(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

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
    const w = stageW || 1;
    const h = stageH || 1;
    const move = (ev: PointerEvent) => {
      useEditorStore.getState().updateText(t.id, {
        x: clamp(ox + ((ev.clientX - sx) / w) * 100, 0, 100),
        y: clamp(oy + ((ev.clientY - sy) / h) * 100, 0, 100),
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
    <div
      ref={wrapRef}
      className="flex h-full w-full items-center justify-center"
    >
      <div
        className="relative overflow-hidden bg-black ring-1 ring-neutral-800"
        style={{ width: stageW, height: stageH }}
      >
        {!clip && (
          <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-neutral-500">
            Import a video to preview
          </p>
        )}
        <video
          ref={video2Ref}
          playsInline
          muted
          preload="auto"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{
            visibility: tr && otherClip ? "visible" : "hidden",
            filter: fxToPreviewCss(otherSeg?.fx, stageH, otherSeg?.id),
            zIndex: mainTop ? 1 : 2,
            ...otherStyle,
          }}
        />
        <video
          ref={videoRef}
          playsInline
          className={`absolute inset-0 h-full w-full object-contain ${
            clip ? "" : "hidden"
          }`}
          style={{ filter: fxCss, zIndex: mainTop ? 2 : 1, ...mainStyle }}
        />
        {clip && (
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute inset-0" style={{ background: vignetteCss(seg?.fx, stageW, stageH) }} />
            <OverlayLayer />
          </div>
        )}
        {clip &&
          visible.map((t) => (
            <div
              key={t.id}
              onPointerDown={(e) => startDrag(e, t)}
              className={`absolute z-20 cursor-move touch-none select-none whitespace-pre-wrap text-center leading-tight ${
                t.id === selectedTextId
                  ? "outline outline-dashed outline-cyan-400"
                  : ""
              }`}
              style={{
                left: `${t.x}%`,
                top: `${t.y}%`,
                transform: textTransform(t, playhead, stageH),
                opacity: textAnimState(t, playhead).opacity,
                width: "max-content",
                maxWidth: "95%",
                fontSize: (stageH * t.size) / 100,
                color: t.color,
                fontWeight: t.bold ? 700 : 400,
                fontFamily: t.font,
                textShadow: "0 1px 4px rgba(0,0,0,0.8)",
              }}
            >
              {typedParts(t, playhead)[0]}<span style={{ visibility: "hidden" }}>{typedParts(t, playhead)[1]}</span>
            </div>
          ))}
      </div>
    </div>
  );
}