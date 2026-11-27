"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useEditorStore, type TextOverlay } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { needsBlurFill, resolveRatio } from "../../lib/aspect";
import { fxToPreviewCss } from "../../lib/fx";
import { vignetteCss } from "../../lib/grade";
import { contentDuration, locate, segDur } from "../../lib/timeline";
import { DUCK_GAIN, duckActiveAt, fadeMul, isVoiceName } from "../../lib/audio";
import { transitionAt, transitionStyles } from "../../lib/transition";
import OverlayLayer from "./OverlayLayer";
import FreezeButton from "./FreezeButton";
import SnapButton from "./SnapButton";
import Scopes, { type ScopeMode } from "./Scopes";
import { withXf } from "../../lib/xform";
import { textAnimState, textTransform, typedParts } from "../../lib/animation";
import { activeWordIndex } from "../../lib/karaoke";
import { rampRate, rampSourceTime } from "../../lib/speedramp";
import { adjustmentFxAt, mergeFx } from "../../lib/adjust";
import { resolveFxAt } from "../../lib/fxkeys";
import { maskToCss } from "../../lib/mask";
import {
  applyRack,
  fxSignature,
  getPreviewAudioContext,
  pitchRate,
} from "../../lib/audioFx";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Output-local seconds -> source time, honoring speed ramps. */
const segSource = (
  seg: { start: number; end: number; speed?: number; speedRamp?: "in" | "out" | "punch" },
  outLocal: number
) => {
  const outDur = Math.max(0.001, (seg.end - seg.start) / (seg.speed ?? 1));
  const p = clamp(outLocal / outDur, 0, 1);
  return rampSourceTime(seg.speedRamp, p, seg.start, seg.end);
};

export default function PreviewPlayer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const video2Ref = useRef<HTMLVideoElement>(null);
  const bgRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [showGrid, setShowGrid] = useState(false);
  const [scopeMode, setScopeMode] = useState<ScopeMode | null>(null);
  // FX-rack chain for the main video element (EQ / compressor / reverb).
  const videoChainRef = useRef<{
    src: MediaElementAudioSourceNode;
    terminal: AudioNode | null;
    key: string;
  } | null>(null);

  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const texts = useEditorStore((s) => s.texts);
  const selectedTextId = useEditorStore((s) => s.selectedTextId);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const playRate = useEditorStore((s) => s.playRate);
  const aspect = useProjectStore((s) => s.aspect);
  const bgFill = useProjectStore((s) => s.bgFill);
  const master = useEditorStore((s) => s.master);
  const duck = useEditorStore((s) => s.duck);
  const overlays = useEditorStore((s) => s.overlays);

  const loc = locate(timeline, playhead);
  const seg = loc ? timeline[loc.index] : null;
  const clip = seg ? clips.find((c) => c.id === seg.clipId) : null;
  const sourceTime = seg && loc ? segSource(seg, loc.offset) : 0;

  const firstClip = clips.find((c) => c.id === timeline[0]?.clipId) ?? null;
  const needBlurBg = needsBlurFill(
    aspect,
    bgFill,
    firstClip?.width ?? 0,
    firstClip?.height ?? 0
  );
  const ratio = resolveRatio(aspect, firstClip);
  const stageW = Math.max(0, Math.min(box.w, box.h * ratio));
  const stageH = stageW / ratio;
  // CapCut-style adjustment layers grade the base video underneath them.
  const adjust = adjustmentFxAt(overlays, playhead);
  const mainLocalRaw = seg && loc ? loc.offset : 0;
  const resolvedFx = seg ? resolveFxAt(seg.fx, seg.fxKeys, mainLocalRaw) : undefined;
  const baseFx = adjust.length > 0 ? mergeFx(resolvedFx, adjust) : resolvedFx;
  const fxCss = fxToPreviewCss(baseFx, stageH, seg?.id);

  // Transition state (outgoing = a, incoming = b)
  const tr = transitionAt(timeline, playhead);
  const mainIsA = tr?.currentIs === "a";
  const other = tr ? (mainIsA ? tr.b : tr.a) : null;
  const otherSeg = other ? timeline[other.index] : null;
  const otherClip = otherSeg
    ? clips.find((c) => c.id === otherSeg.clipId)
    : null;
  const otherUrl = otherClip?.url ?? null;
  const otherTime = other?.time ?? 0;
  const otherLocalRaw = other?.local ?? 0;
  const otherResolved = otherSeg
    ? resolveFxAt(otherSeg.fx, otherSeg.fxKeys, otherLocalRaw)
    : undefined;
  const otherFx =
    adjust.length > 0 ? mergeFx(otherResolved, adjust) : otherResolved;
  const ts = tr ? transitionStyles(tr.type, tr.progress) : null;
  const mainTop = ts ? (mainIsA ? ts.aOnTop : !ts.aOnTop) : true;
  const mainLocal = seg && loc ? loc.offset : 0;
  const mainStyle = withXf(ts ? (mainIsA ? ts.a : ts.b) : {}, seg?.xf, mainLocal);
  const otherLocal = other?.local ?? 0;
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
    if (otherUrl && v.getAttribute("data-url") !== otherUrl) {
      v.setAttribute("data-url", otherUrl);
      v.src = otherUrl;
      v.addEventListener("loadedmetadata", apply, { once: true });
    } else {
      apply();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherUrl, otherTime]);

  // FX rack for the main video's audio (rebuilt on segment / fx change)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const fx = seg?.audioFx;
    const key = `${seg?.id ?? "none"}|${fxSignature(fx)}`;
    let c = videoChainRef.current;
    if (!c) {
      const ctx = getPreviewAudioContext();
      const src = ctx.createMediaElementSource(v);
      c = { src, terminal: null, key: "" };
      videoChainRef.current = c;
    }
    if (c.key === key) return;
    const ctx = getPreviewAudioContext();
    if (c.terminal) {
      try {
        c.terminal.disconnect();
      } catch {
        // stale rack
      }
    }
    const rack = applyRack(ctx, ctx.destination, fx);
    c.src.connect(rack.input);
    c.terminal = rack.terminal;
    c.key = key;
  }, [seg?.id, seg?.audioFx]);

  // Segment volume + speed (with fade envelope, master gain and ducking)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const st = useEditorStore.getState();
    let segStartOut = 0;
    if (loc) {
      for (let i = 0; i < loc.index; i++) segStartOut += segDur(timeline[i]);
    }
    const elapsed = Math.max(0, playhead - segStartOut);
    const dur = seg ? segDur(seg) : 1;
    const fade = seg
      ? fadeMul(elapsed, dur, seg.fadeIn ?? 0, seg.fadeOut ?? 0)
      : 1;
    const voice =
      st.duck &&
      duckActiveAt(
        playhead,
        st.audio,
        (id) => isVoiceName(st.audioClips.find((c) => c.id === id)?.name)
      );
    v.volume = clamp(
      (seg?.volume ?? 1) * master * fade * (voice ? DUCK_GAIN : 1),
      0,
      1
    );
    const shuttle = Math.abs(st.playRate ?? 1) || 1;
    if (seg && loc) {
      const outDur = Math.max(
        0.001,
        (seg.end - seg.start) / (seg.speed ?? 1)
      );
      const p = clamp(loc.offset / outDur, 0, 1);
      v.playbackRate = clamp(
        (seg.speed ?? 1) * rampRate(seg.speedRamp, p) * shuttle * pitchRate(seg?.audioFx),
        0.0625,
        16
      );
    } else {
      v.playbackRate = clamp(
        (seg?.speed ?? 1) * shuttle * pitchRate(seg?.audioFx),
        0.0625,
        16
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playhead, seg?.id, seg?.volume, seg?.speed, seg?.fadeIn, seg?.fadeOut, seg?.speedRamp, seg?.audioFx, master, duck]);

  // Blurred backdrop: src + playback sync
  useEffect(() => {
    const v = bgRef.current;
    if (!v || !needBlurBg) return;
    if (!clip) {
      v.pause();
      return;
    }
    if (v.getAttribute("data-url") !== clip.url) {
      v.setAttribute("data-url", clip.url);
      v.src = clip.url;
    }
    v.muted = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clip?.url is the intentional trigger
  }, [clip?.url, needBlurBg]);

  useEffect(() => {
    const v = bgRef.current;
    if (!v || !needBlurBg) return;
    if (isPlaying) {
      v.playbackRate = seg?.speed ?? 1;
      v.play().catch(() => {});
    } else {
      v.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, needBlurBg]);

  useEffect(() => {
    const v = bgRef.current;
    if (!v || !needBlurBg) return;
    if (v.readyState >= 2 && Math.abs(v.currentTime - sourceTime) > 0.35) {
      v.currentTime = sourceTime;
    }
  }, [playhead, needBlurBg, sourceTime]);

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

  // Ramped playback or shuttle: video element cannot track the store
  // clock then, so hard-correct currentTime whenever drift grows ~0.2s.
  useEffect(() => {
    const rate = Math.abs(playRate ?? 1);
    if (!isPlaying || (!seg?.speedRamp && rate === 1)) return;
    const v = videoRef.current;
    if (!v) return;
    if (Math.abs(v.currentTime - sourceTime) > 0.2) v.currentTime = sourceTime;
  }, [playhead, isPlaying, seg?.speedRamp, sourceTime, playRate]);

  // Reverse shuttle (J/K/L): pause native playback and step the element
  // frame-by-frame from the playhead each rAF tick.
  useEffect(() => {
    if (!isPlaying || playRate >= 0) return;
    const v = videoRef.current;
    if (v) {
      if (!v.paused) v.pause();
      if (v.readyState > 0) v.currentTime = sourceTime;
    }
    const bg = bgRef.current;
    if (bg && needBlurBg) {
      if (!bg.paused) bg.pause();
      if (bg.readyState >= 2) bg.currentTime = sourceTime;
    }
  }, [playhead, isPlaying, playRate, sourceTime, needBlurBg]);

  // Play avtunnappudu playhead ni munduku teesukelle clock
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const st = useEditorStore.getState();
      const total = contentDuration(st.timeline, st.audio, st.overlays, st.texts);
      const rate = st.playRate ?? 1;
      const next = st.playhead + dt * rate;
      if (rate >= 0 && next >= total) {
        st.setPlayhead(total);
        st.setPlaying(false);
        return;
      }
      if (rate < 0 && next <= 0) {
        st.setPlayhead(0);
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

  const letterbox = useProjectStore((st) => st.letterbox);
  const setLetterbox = useProjectStore((st) => st.setLetterbox);
  const timecodeOn = useProjectStore((st) => st.timecode);
  const setTimecode = useProjectStore((st) => st.setTimecode);
  const letterboxBar = letterbox
    ? Math.max(0, Math.round((stageH - stageW / 2.39) / 2))
    : 0;
  const fpsGuess = 30;
  const totalFrames = Math.floor(playhead * fpsGuess + 1e-6);
  const tc = (() => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const f = totalFrames % fpsGuess;
    const ss = Math.floor(playhead) % 60;
    const mm = Math.floor(playhead / 60) % 60;
    const hh = Math.floor(playhead / 3600);
    return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(f)}`;
  })();

  const visible = texts.filter(
    (t) => playhead >= t.start && playhead < t.start + t.duration
  );

  return (
    <div
      ref={wrapRef}
      className="flex h-full w-full items-center justify-center"
    >
      <div
        id="preview-stage"
        className="relative overflow-hidden bg-black ring-1 ring-neutral-800"
        style={{ width: stageW, height: stageH }}
      >
        {needBlurBg && clip && (
          <video
            ref={bgRef}
            playsInline
            muted
            preload="auto"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            style={{
              filter: "blur(28px) brightness(0.55)",
              transform: "scale(1.15)",
              zIndex: 0,
            }}
          />
        )}
        {!clip && (
          <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-neutral-500">
            Import a video to preview
          </p>
        )}
        <FreezeButton videoRef={videoRef} />
        <SnapButton videoRef={videoRef} />
        {scopeMode && <Scopes source={videoRef} mode={scopeMode} />}
        <div className="absolute top-2 right-2 z-30 flex gap-1">
          <button
            onClick={() => setShowGrid((v) => !v)}
            title="Toggle rule-of-thirds + center grid (safe margins)"
            aria-pressed={showGrid}
            className={`rounded px-2 py-1 text-[10px] font-semibold tracking-wide hover:text-white ${showGrid ? "bg-cyan-400/20 text-cyan-300" : "bg-black/60 text-neutral-300"}`}
          >
            GRID
          </button>
          <button
            onClick={() => setLetterbox(!letterbox)}
            title="Cinematic 2.39:1 letterbox bars (preview + export)"
            aria-pressed={letterbox}
            className={`rounded px-2 py-1 text-[10px] font-semibold tracking-wide hover:text-white ${letterbox ? "bg-cyan-400/20 text-cyan-300" : "bg-black/60 text-neutral-300"}`}
          >
            BARS
          </button>
          <button
            onClick={() =>
              setScopeMode((m) =>
                m === null ? "wfm" : m === "wfm" ? "rgb" : null
              )
            }
            title={
              scopeMode === null
                ? "Scopes off — click for luma waveform (click again for RGB parade)"
                : scopeMode === "wfm"
                  ? "Luma waveform (click for RGB parade)"
                  : "RGB parade (click to hide scopes)"
            }
            aria-pressed={scopeMode !== null}
            className={`rounded px-2 py-1 text-[10px] font-semibold tracking-wide hover:text-white ${scopeMode !== null ? "bg-cyan-400/20 text-cyan-300" : "bg-black/60 text-neutral-300"}`}
          >
            {scopeMode === "rgb" ? "RGB" : "SCP"}
          </button>
          <button
            onClick={() => setTimecode(!timecodeOn)}
            title="Burn HH:MM:SS:FF timecode (preview + export)"
            aria-pressed={timecodeOn}
            className={`rounded px-2 py-1 text-[10px] font-semibold tracking-wide hover:text-white ${timecodeOn ? "bg-cyan-400/20 text-cyan-300" : "bg-black/60 text-neutral-300"}`}
          >
            TC
          </button>
        </div>
        <video
          ref={video2Ref}
          playsInline
          muted
          preload="auto"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{
            visibility: tr && otherClip ? "visible" : "hidden",
            filter: fxToPreviewCss(otherFx, stageH, otherSeg?.id),
            zIndex: mainTop ? 1 : 2,
            ...(otherSeg?.mask
              ? { clipPath: maskToCss(otherSeg.mask) }
              : {}),
            ...otherStyle,
          }}
        />
        {ts?.flash && ts.flash > 0 && (
          <div
            className="pointer-events-none absolute inset-0 bg-white"
            style={{ opacity: ts.flash, zIndex: 12 }}
          />
        )}
        <video
          ref={videoRef}
          playsInline
          className={`absolute inset-0 h-full w-full object-contain ${
            clip ? "" : "hidden"
          }`}
          style={{
            filter: fxCss,
            zIndex: mainTop ? 2 : 1,
            ...(seg?.mask ? { clipPath: maskToCss(seg.mask) } : {}),
            ...mainStyle,
          }}
        />
        {seg?.slomo && (
          <div className="pointer-events-none absolute bottom-2 right-2 z-[30] rounded bg-black/60 px-2 py-0.5 text-[9px] uppercase tracking-wider text-violet-300">
            {seg.slomo === "flow" ? "Optical flow" : "Frame blend"} on export
          </div>
        )}
        {letterboxBar > 0 && (
          <>
            <div
              className="pointer-events-none absolute inset-x-0 top-0 z-[25] bg-black"
              style={{ height: letterboxBar }}
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] bg-black"
              style={{ height: letterboxBar }}
            />
          </>
        )}
        {timecodeOn && (
          <div
            className="pointer-events-none absolute bottom-2 right-2 z-[25] rounded bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-widest text-white"
          >
            {tc}
          </div>
        )}
        {clip && (
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute inset-0" style={{ background: vignetteCss(seg?.fx, stageW, stageH) }} />
            {showGrid && (
              <>
                {[1 / 3, 2 / 3].map((f) => (
                  <div
                    key={`v${f}`}
                    className="absolute top-0 bottom-0 w-px bg-cyan-400/60"
                    style={{ left: `${f * 100}%` }}
                  />
                ))}
                {[1 / 3, 2 / 3].map((f) => (
                  <div
                    key={`h${f}`}
                    className="absolute right-0 left-0 h-px bg-cyan-400/60"
                    style={{ top: `${f * 100}%` }}
                  />
                ))}
                <div className="absolute top-1/2 left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 border border-cyan-400/60" style={{ borderRadius: "50%" }} />
              </>
            )}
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
                ...(t.strokeWidth
                  ? {
                      WebkitTextStroke: `${t.strokeWidth}px ${t.strokeColor ?? "#000000"}`,
                      paintOrder: "stroke fill",
                    }
                  : {}),
                ...(t.bg
                  ? {
                      background: t.bg,
                      padding: "0.08em 0.4em",
                      borderRadius: "0.22em",
                      WebkitBoxDecorationBreak: "clone",
                      boxDecorationBreak: "clone",
                    }
                  : { textShadow: "0 1px 4px rgba(0,0,0,0.8)" }),
              }}
            >
              {t.karaoke && t.words && t.words.length > 0 ? (
                <>
                  {t.words.map((w, i) => {
                    const local = playhead - t.start;
                    const active = activeWordIndex(t.words ?? [], local) === i;
                    return (
                      <span
                        key={i}
                        style={
                          active
                            ? {
                                background: "#facc15",
                                color: "#111111",
                                borderRadius: "0.18em",
                                padding: "0 0.08em",
                                boxDecorationBreak: "clone",
                                WebkitBoxDecorationBreak: "clone",
                              }
                            : undefined
                        }
                      >
                        {w.text}
                        {i < (t.words?.length ?? 0) - 1 ? " " : ""}
                      </span>
                    );
                  })}
                </>
              ) : (
                <>
                  {typedParts(t, playhead)[0]}<span style={{ visibility: "hidden" }}>{typedParts(t, playhead)[1]}</span>
                </>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}