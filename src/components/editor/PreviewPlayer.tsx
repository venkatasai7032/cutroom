"use client";

import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { useExportStore, markedRange } from "../../store/exportStore";
import { advancePlayhead } from "../../lib/loop";
import { useLutStore } from "../../store/lutStore";
import ScopesPanel from "./ScopesPanel";
import { useProxyStore } from "../../store/proxyStore";

import { resolveRatio } from "../../lib/aspect";
import { fxToPreviewCss } from "../../lib/fx";
import { vignetteCss } from "../../lib/grade";
import {
  locate,
  outputLocalAtSource,
  segDur,
  segOpacity,
  seekSourceTime,
  sourceTimeAt,
  speedAtSource,
  totalDuration,
} from "../../lib/timeline";
import { transitionAt, transitionStyles } from "../../lib/transition";
import OverlayLayer from "./OverlayLayer";
import { PreviewGuideLines } from "./PreviewGuides";
import TextLayer from "./TextLayer";
import EffectVideoCanvas from "./EffectVideoCanvas";
import { hasWebglFx } from "../../lib/webglFx";
import { cssFlip, withXf } from "../../lib/xform";
import { fadeGain } from "../../lib/audio";
import { attachVoiceEq, setPreviewVoiceEq } from "../../lib/voiceEq";
import { activeAt, adjustmentActive, warmthWash } from "../../lib/adjust";
import { penClipPath, penSvgPoints } from "../../lib/pen";
import { rotoActive } from "../../lib/roto";
import { drawBlurPatch } from "../../lib/faceBlur";
import RotoPaintOverlay from "./RotoPaintOverlay";
import { erasePolygonAt, hasErase } from "../../lib/erase";
import { needsMixer } from "../../lib/jlCut";
import { gainAt } from "../../lib/volumeCurve";

export default function PreviewPlayer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const video2Ref = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const timeline = useEditorStore((s) => s.timeline);
  // J/L cuts move the sound off the picture, so the Web Audio mixer takes over.
  const soundOffPicture = useEditorStore((s) => needsMixer(s.timeline));
  const masterAudio = useProjectStore((s) => s.masterAudio);
  const clips = useEditorStore((s) => s.clips);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const aspect = useProjectStore((s) => s.aspect);
  const bgKind = useProjectStore((s) => s.bgKind);
  const bgColor = useProjectStore((s) => s.bgColor);
  const luts = useLutStore((s) => s.luts);
  const proxyUrls = useProxyStore((s) => s.urls);
  const voiceEnhance = useProjectStore((s) => s.voiceEnhance);
  const fastPreview = useProjectStore((s) => s.fastPreview);
  const softness = useProjectStore((s) => s.previewSoftness);
  const beauty = useProjectStore((s) => s.beauty);
  const adjustments = useEditorStore((s) => s.adjustments);
  const penEditId = useEditorStore((s) => s.penEditId);
  const eraseEditId = useEditorStore((s) => s.eraseEditId);
  const rotoEditId = useEditorStore((s) => s.rotoEditId);
  const rotoView = useEditorStore((s) => s.rotoView);
  const addErasePoint = useEditorStore((s) => s.addErasePoint);
  const addPenPoint = useEditorStore((s) => s.addPenPoint);

  // Dialogue EQ runs in the browser on the preview element, so what you hear
  // matches the export. Attach once per element, then just re-tune the chain.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (voiceEnhance) attachVoiceEq(v);
    setPreviewVoiceEq(voiceEnhance);
  }, [voiceEnhance]);

  const loc = locate(timeline, playhead);
  const seg = loc ? timeline[loc.index] : null;
  const clip = seg ? clips.find((c) => c.id === seg.clipId) : null;
  const rawSource = seg && loc ? sourceTimeAt(seg, loc.offset) : 0;
  const sourceTime = seg ? seekSourceTime(seg, rawSource) : 0;

  const firstClip = clips.find((c) => c.id === timeline[0]?.clipId) ?? null;
  const ratio = resolveRatio(aspect, firstClip);
  const fitW = Math.max(0, Math.min(box.w, box.h * ratio));
  // Proxy preview: render the stage smaller so the GPU has far less to do.
  const stageW = fastPreview ? Math.min(fitW, 854) : fitW;
  const stageH = stageW / ratio;
  const heavyFx = !fastPreview;
  const fxCss = fxToPreviewCss(seg?.fx, stageH, seg?.id);
  // Preview softness blurs only the preview, so exports stay crisp.
  const soft = softness > 0.01 ? `blur(${(softness * 0.45).toFixed(2)}px)` : "";
  const softFilter = (base: string) =>
    soft ? `${base === "none" ? "" : base} ${soft}`.trim() : base;
  const lutFor = (id?: string) => luts.find((l) => l.id === id) ?? null;

  // Transition state (outgoing = a, incoming = b)
  const tr = transitionAt(timeline, playhead);
  const mainIsA = tr?.currentIs === "a";
  const other = tr ? (mainIsA ? tr.b : tr.a) : null;
  const otherSeg = other ? timeline[other.index] : null;
  const otherClip = otherSeg
    ? clips.find((c) => c.id === otherSeg.clipId)
    : null;
  const otherTime = otherSeg
    ? seekSourceTime(otherSeg, other?.time ?? 0)
    : (other?.time ?? 0);
  const ts = tr ? transitionStyles(tr.type, tr.progress) : null;
  const mainTop = ts ? (mainIsA ? ts.aOnTop : !ts.aOnTop) : true;
  const mainLocal = seg && loc ? Math.max(0, Math.min(segDur(seg), loc.offset)) : 0;
  const blurCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mainLocalRef = useRef(0);
  useEffect(() => {
    mainLocalRef.current = mainLocal;
  }, [mainLocal]);
  const blurPatch = seg?.blurTrack;
  useEffect(() => {
    if (!blurPatch?.length) return;
    let raf = 0;
    const tick = () => {
      const canvas = blurCanvasRef.current;
      const video = videoRef.current;
      if (canvas && video && video.videoWidth) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          drawBlurPatch(ctx, canvas.width, canvas.height, blurPatch, mainLocalRef.current);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [blurPatch, seg]);
  // Erase polygon shown/filled at the current frame (tracked if keys exist).
  const eraseOverlayPts = seg
    ? erasePolygonAt(seg.eraseKeys, seg.erase, mainLocal)
    : undefined;
  const mainStyle = withXf(ts ? (mainIsA ? ts.a : ts.b) : {}, seg?.xf, mainLocal);
  if (seg?.flipX) mainStyle.transform = cssFlip(mainStyle.transform, true);
  const otherLocal = otherSeg
    ? Math.max(0, outputLocalAtSource(otherSeg, other?.time ?? 0))
    : 0;
  const otherStyle = withXf(ts ? (mainIsA ? ts.b : ts.a) : {}, otherSeg?.xf, otherLocal);
  if (otherSeg?.flipX) otherStyle.transform = cssFlip(otherStyle.transform, true);
  // Per-clip opacity multiplies any transition opacity (export does the same).
  const mainOp = segOpacity(seg);
  if (mainOp < 1) {
    mainStyle.opacity = (((mainStyle.opacity as number | undefined) ?? 1) * mainOp);
  }
  const otherOp = segOpacity(otherSeg);
  if (otherOp < 1) {
    otherStyle.opacity = (((otherStyle.opacity as number | undefined) ?? 1) * otherOp);
  }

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
    if (!seg || !clip || !clip.url) {
      // Offline media has no source: drop the stale frame instead of showing it.
      v.pause();
      if (v.hasAttribute("data-url")) {
        v.removeAttribute("data-url");
        v.removeAttribute("src");
        v.load();
      }
      return;
    }
    const go = () => {
      const st = useEditorStore.getState();
      const l = locate(st.timeline, st.playhead);
      const s = l ? st.timeline[l.index] : null;
      if (!l || !s) return;
      const raw = sourceTimeAt(s, l.offset);
      const target = seekSourceTime(s, raw);
      if (Math.abs(v.currentTime - target) > 0.15) v.currentTime = target;
      v.playbackRate = Math.max(
        0.0625,
        Math.min(16, speedAtSource(s, raw))
      );
      if (st.isPlaying && !s.reverse) v.play().catch(() => {});
    };
    const src = proxyUrls[clip.id] ?? clip.url;
    if (v.getAttribute("data-url") !== src) {
      v.setAttribute("data-url", src);
      v.src = src;
      v.addEventListener("loadedmetadata", go, { once: true });
    } else {
      go();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seg?.id, clip?.url, proxyUrls]);

  // Transition lo "other" clip frozen frame
  useEffect(() => {
    const v = video2Ref.current;
    if (!v || !otherClip) return;
    const apply = () => {
      if (Math.abs(v.currentTime - otherTime) > 0.03) v.currentTime = otherTime;
    };
    if (!otherClip.url) {
      v.pause();
      if (v.hasAttribute("data-url")) {
        v.removeAttribute("data-url");
        v.removeAttribute("src");
        v.load();
      }
      return;
    }
    const otherSrc = proxyUrls[otherClip.id] ?? otherClip.url;
    if (v.getAttribute("data-url") !== otherSrc) {
      v.setAttribute("data-url", otherSrc);
      v.src = otherSrc;
      v.addEventListener("loadedmetadata", apply, { once: true });
    } else {
      apply();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherClip?.url, otherTime, proxyUrls]);

  // Segment volume (+ fade in / out) and speed
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!seg) {
      v.volume = 1;
      return;
    }
    const dur = segDur(seg);
    const local = Math.max(
      0,
      Math.min(dur, playhead - (loc?.segStart ?? 0))
    );
    v.volume = Math.max(
      0,
      Math.min(
        1,
        seg.volume *
          gainAt(seg.volumeKeys, dur > 0 ? local / dur : 0, 1) *
          fadeGain(local, dur, seg.fadeIn, seg.fadeOut)
      )
    );
    v.playbackRate = Math.max(
      0.0625,
      Math.min(16, speedAtSource(seg, seg.reverse ? rawSource : sourceTime))
    );
    // Speed ramps make the media element drift; gently pull it back.
    if (isPlaying && Math.abs(v.currentTime - sourceTime) > 0.35) {
      v.currentTime = sourceTime;
    }
  }, [seg, playhead, sourceTime, rawSource, isPlaying, loc?.segStart]);

  // Play / pause (reversed clips are driven by seeking instead)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying && !seg?.reverse) v.play().catch(() => {});
    else v.pause();
  }, [isPlaying, seg?.reverse]);

  // Reversed clips: follow the playhead backwards by seeking.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !seg?.reverse || !clip) return;
    if (v.readyState > 0 && Math.abs(v.currentTime - sourceTime) > 0.02) {
      v.currentTime = sourceTime;
    }
  }, [sourceTime, seg?.reverse, clip]);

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
      const ex = useExportStore.getState();
      const adv = advancePlayhead(
        st.playhead,
        dt,
        total,
        markedRange(ex),
        ex.loopEnabled,
      );
      if (adv.ended) {
        st.setPlayhead(total);
        st.setPlaying(false);
        return;
      }
      st.setPlayhead(adv.next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <div
      ref={wrapRef}
      className="flex h-full w-full items-center justify-center"
    >
      <div
        data-tour="preview"
        className="relative overflow-hidden rounded-xl bg-black shadow-[0_30px_90px_-25px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
        style={{
          width: stageW,
          height: stageH,
          background: bgKind === "colour" ? bgColor : "#000",
        }}
      >
        <ScopesPanel videoRef={videoRef} />
        <PreviewGuideLines />
        {!clip && (
          <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-neutral-500">
            Import a video to preview
          </p>
        )}
        {clip?.offline && (
          <p className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-black/70 p-4 text-center text-sm text-amber-200">
            <span className="text-lg">🔗</span>
            <span>
              Media offline — relink the file in Project check
            </span>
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
            filter: softFilter(
              fxToPreviewCss(otherSeg?.fx, stageH, otherSeg?.id)
            ),
            zIndex: mainTop ? 1 : 2,
            ...otherStyle,
          }}
        />
        {heavyFx &&
          tr &&
          otherSeg &&
          (otherSeg.cutout ||
            otherSeg.mask?.enabled ||
            otherSeg.lutId ||
            (otherSeg.portraitBlur ?? 0) > 0 ||
            (otherSeg.maskBlur ?? 0) > 0 ||
            rotoActive(otherSeg.roto) ||
            hasErase(otherSeg) ||
            hasWebglFx(otherSeg.fx)) && (
          <EffectVideoCanvas
            videoRef={video2Ref}
            width={stageW}
            height={stageH}
            fit="contain"
            mask={otherSeg.mask}
            localTime={otherLocal}
            lut={lutFor(otherSeg.lutId)}
            lutStrength={(otherSeg.lutStrength ?? 100) / 100}
            subject={!!otherSeg.cutout}
            roto={otherSeg.roto ?? null}
            portraitBlur={otherSeg.portraitBlur ?? 0}
            maskBlur={otherSeg.maskBlur ?? 0}
            erase={erasePolygonAt(otherSeg.eraseKeys, otherSeg.erase, otherLocal)}
            fx={otherSeg.fx ?? undefined}
            beauty={beauty}
            className="pointer-events-none absolute inset-0"
            style={{
              filter: softFilter(
                fxToPreviewCss(otherSeg?.fx, stageH, otherSeg?.id)
              ),
              zIndex: mainTop ? 1 : 2,
              ...otherStyle,
            }}
          />
        )}
        <video
          ref={videoRef}
          playsInline
          muted={soundOffPicture || masterAudio !== null}
          className={`absolute inset-0 h-full w-full object-contain ${
            clip ? "" : "hidden"
          }`}
          style={{
            filter: softFilter(fxCss),
            zIndex: mainTop ? 2 : 1,
            ...mainStyle,
            clipPath: penClipPath(seg?.pen),
            ...(heavyFx &&
            (seg?.cutout ||
              seg?.mask?.enabled ||
              seg?.lutId ||
              (seg?.portraitBlur ?? 0) > 0 ||
              (seg?.maskBlur ?? 0) > 0 ||
              hasErase(seg) ||
              rotoActive(seg?.roto))
              ? { opacity: 0 }
              : null),
          }}
        />
        {heavyFx &&
          seg &&
          (seg.cutout ||
            seg.mask?.enabled ||
            seg.lutId ||
            (seg.portraitBlur ?? 0) > 0 ||
            (seg.maskBlur ?? 0) > 0 ||
            rotoActive(seg.roto) ||
            hasErase(seg) ||
            hasWebglFx(seg.fx)) && (
          <EffectVideoCanvas
            videoRef={videoRef}
            width={stageW}
            height={stageH}
            fit="contain"
            mask={seg.mask}
            localTime={mainLocal}
            lut={lutFor(seg.lutId)}
            lutStrength={(seg.lutStrength ?? 100) / 100}
            subject={!!seg.cutout}
            roto={seg.roto ?? null}
            rotoView={rotoView}
            portraitBlur={seg.portraitBlur ?? 0}
            maskBlur={seg.maskBlur ?? 0}
            erase={eraseOverlayPts}
            fx={seg.fx ?? undefined}
            beauty={beauty}
            className="pointer-events-none absolute inset-0"
            style={{
              filter: softFilter(fxCss),
              zIndex: mainTop ? 2 : 1,
              ...mainStyle,
              clipPath: penClipPath(seg?.pen),
            }}
          />
        )}
        {seg?.blurTrack?.length ? (
          <canvas
            ref={blurCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            style={{ zIndex: 6 }}
          />
        ) : null}
        {seg && penEditId === seg.id && (
          <div
            className="absolute inset-0 z-30 cursor-crosshair"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              addPenPoint(seg.id, {
                x: ((e.clientX - r.left) / r.width) * 100,
                y: ((e.clientY - r.top) / r.height) * 100,
              });
            }}
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polygon
                points={penSvgPoints(seg.pen)}
                fill="rgba(34,211,238,0.18)"
                stroke="#22d3ee"
                strokeWidth="0.4"
                vectorEffect="non-scaling-stroke"
              />
              {(seg.pen ?? []).map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r="0.9"
                  fill={i === 0 ? "#fbbf24" : "#22d3ee"}
                />
              ))}
            </svg>
            <p className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-cyan-200">
              Click to add points · 3+ closes the mask
            </p>
          </div>
        )}
        {seg && eraseEditId === seg.id && (
          <div
            className="absolute inset-0 z-30 cursor-crosshair"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              addErasePoint(seg.id, {
                x: ((e.clientX - r.left) / r.width) * 100,
                y: ((e.clientY - r.top) / r.height) * 100,
              });
            }}
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polygon
                points={penSvgPoints(eraseOverlayPts ?? seg.erase)}
                fill="rgba(251,113,133,0.18)"
                stroke="#fb7185"
                strokeWidth="0.4"
                vectorEffect="non-scaling-stroke"
              />
              {(eraseOverlayPts ?? seg.erase ?? []).map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r="0.9"
                  fill={i === 0 ? "#fbbf24" : "#fb7185"}
                />
              ))}
            </svg>
            <p className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-rose-200">
              Click points around what to erase · 3+ closes the area
            </p>
          </div>
        )}
        {seg && rotoEditId === seg.id && (
          <RotoPaintOverlay
            segId={seg.id}
            localTime={mainLocal}
            strokes={seg.roto?.strokes ?? []}
          />
        )}
        {(() => {
          const adj = activeAt(adjustments, playhead);
          if (!adj || !adjustmentActive(adj.fx)) return null;
          const wash = warmthWash(adj.fx);
          const blurPx = ((adj.fx.blur ?? 0) * stageH) / 500;
          const backdrop = [
            `brightness(${adj.fx.brightness})`,
            `contrast(${adj.fx.contrast})`,
            `saturate(${adj.fx.saturation})`,
            blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                zIndex: 9,
                backdropFilter: backdrop,
                WebkitBackdropFilter: backdrop,
              }}
            >
              {wash && (
                <div
                  className="absolute inset-0"
                  style={{
                    background: wash.color,
                    opacity: wash.opacity,
                    mixBlendMode: wash.mode,
                  }}
                />
              )}
              <div
                className="absolute inset-0"
                style={{ background: vignetteCss(adj.fx, stageW, stageH) }}
              />
            </div>
          );
        })()}
        {clip && (
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute inset-0" style={{ background: vignetteCss(seg?.fx, stageW, stageH) }} />
            <OverlayLayer />
          </div>
        )}
        {clip && <TextLayer width={stageW} height={stageH} />}
        {fastPreview && (
          <span className="pointer-events-none absolute right-1 top-1 z-40 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-amber-300">
            proxy preview · effects simplified
          </span>
        )}
      </div>
    </div>
  );
}