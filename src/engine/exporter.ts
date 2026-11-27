import type { AudioBufferSource } from "mediabunny";
import {
  useEditorStore,
  type AudioClip,
  type AudioItem,
  type OverlayAsset,
  type OverlayItem,
  type Segment,
  type TextOverlay,
} from "../store/editorStore";
import { contentDuration, locate, segDur } from "../lib/timeline";
import { rampFactor, rampSourceTime } from "../lib/speedramp";
import { resolveRatio, needsBlurFill } from "../lib/aspect";
import { DUCK_GAIN, fadeMul, isVoiceName } from "../lib/audio";
import { resolveGainAt } from "../lib/gain";
import { denoiseBuffer } from "../lib/denoise";
import { applyCutoutMask } from "../lib/bgRemove";
import { blendToCanvas } from "../lib/blend";
import {
  REFRAME_STEP,
  detectFaceInVideo,
  smoothTrack,
  trackAt,
} from "../lib/faceTrack";
import { sliceRange, sliceTotal } from "../lib/slice";
import { fxToCss } from "../lib/fx";
import { applyGradePixels, drawVignette, hasGrade } from "../lib/grade";
import { adjustmentFxAt, mergeFx } from "../lib/adjust";
import { maskPathCentered, maskPathFrame } from "../lib/mask";
import { resolveFxAt } from "../lib/fxkeys";
import { applyRack, pitchRate, hasAudioFx } from "../lib/audioFx";
import { toGray, downscaleGray, estimateFlow, interpolateFrame } from "../lib/opticalFlow";
import { applyChroma } from "../lib/chroma";
import { resolveOverlay } from "../lib/animation";
import { drawAnimatedText } from "./textRender";
import { transitionAt } from "../lib/transition";
import { resolveXf } from "../lib/xform";
import { useProjectStore } from "../store/projectStore";

export type ExportOptions = {
  shortSide: number;
  fps: number;
  onProgress: (done: number, total: number, phase: string) => void;
  isCancelled: () => boolean;
  /** Non-fatal problems the user should know about (e.g. undecodable audio). */
  onWarning?: (message: string) => void;
  /** Face-tracked crop-fill for portrait exports (replaces blur/bars when viable). */
  reframe?: boolean;
  /** Export only this source range (null/undefined = whole timeline). */
  range?: { inT: number | null; outT: number | null } | null;
  /** Burn 2.39:1 cinematic bars. */
  letterbox?: boolean;
  /** Burn HH:MM:SS:FF timecode (bottom-right). */
  timecode?: boolean;
};

class ExportCancelled extends Error {
  constructor() {
    super("cancelled");
  }
}

type OverlayRuntime = {
  items: OverlayItem[];
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
  scratch: HTMLCanvasElement;
};

function loadVideo(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadeddata = () => resolve(v);
    v.onerror = () => reject(new Error("Could not load the video"));
    v.src = url;
  });
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load an overlay image"));
    img.src = url;
  });
}

function release(v: HTMLVideoElement) {
  v.removeAttribute("src");
  v.load();
}

function seekTo(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(
        new Error(
          "A video file could not be read while exporting. Try re-importing it."
        )
      );
    }, 10000);
    const done = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(
        new Error(
          "A video file could not be read while exporting. Try re-importing it."
        )
      );
    };
    const cleanup = () => {
      clearTimeout(timer);
      v.removeEventListener("seeked", done);
      v.removeEventListener("error", onError);
    };
    v.addEventListener("seeked", done);
    v.addEventListener("error", onError);
    v.currentTime = t;
  });
}

async function renderAudio(
  timeline: Segment[],
  urlByClip: Map<string, string>,
  total: number,
  audio: AudioItem[],
  audioClips: AudioClip[],
  overlays: OverlayItem[],
  overlayAssets: OverlayAsset[],
  mix: { master: number; duck: boolean },
  opts: {
    onWarn: (msg: string) => void;
    shouldCancel: () => boolean;
  }
): Promise<AudioBuffer | null> {
  const sampleRate = 48000;
  const failed: string[] = [];
  const ctx = new AudioContext({ sampleRate });
  const decode = async (url: string) => {
    try {
      const data = await (await fetch(url)).arrayBuffer();
      return await ctx.decodeAudioData(data);
    } catch {
      return null;
    }
  };

  const denoiseOn = useEditorStore.getState().denoise;
  const pitched =
    timeline.some((x) => (x.audioFx?.pitch ?? 0) !== 0) ||
    audio.some((x) => (x.fx?.pitch ?? 0) !== 0);
  if (pitched) {
    opts.onWarn(
      "Pitch is tape-style: shifting it re-times audio. Formant-preserving pitch is not supported."
    );
  }
  const decoded = new Map<string, AudioBuffer>();
  for (const [id, url] of urlByClip) {
    if (opts.shouldCancel()) {
      await ctx.close();
      throw new ExportCancelled();
    }
    const clip = useEditorStore
      .getState()
      .clips.find((c) => c.id === id);
    const b = await decode(url);
    if (b) decoded.set(id, b);
    else failed.push(clip?.name ?? "a video");
  }
  const music = new Map<string, AudioBuffer>();
  for (const item of audio) {
    if (opts.shouldCancel()) {
      await ctx.close();
      throw new ExportCancelled();
    }
    if (music.has(item.audioId)) continue;
    const clip = audioClips.find((c) => c.id === item.audioId);
    if (!clip) continue;
    let b = await decode(clip.url);
    if (b && denoiseOn && isVoiceName(clip.name)) {
      try {
        b = denoiseBuffer(b);
      } catch {
        // Keep the raw buffer if denoising fails — export must never crash here.
      }
    }
    if (b) music.set(item.audioId, b);
    else failed.push(clip.name);
  }
  const ovAudio = new Map<string, AudioBuffer>();
  for (const o of overlays) {
    if (opts.shouldCancel()) {
      await ctx.close();
      throw new ExportCancelled();
    }
    if (ovAudio.has(o.assetId) || (o.volume ?? 1) <= 0) continue;
    const a = overlayAssets.find((x) => x.id === o.assetId);
    if (!a || a.kind !== "video") continue;
    const b = await decode(a.url);
    if (b) ovAudio.set(o.assetId, b);
    else failed.push(a.name);
  }
  await ctx.close();
  if (failed.length > 0) {
    opts.onWarn(
      `Could not decode audio for: ${failed.join(", ")}. That audio will be silent.`
    );
  }
  if (decoded.size === 0 && music.size === 0 && ovAudio.size === 0) {
    if (failed.length > 0) {
      opts.onWarn("No audio track was exported (all sources failed to decode).");
    }
    return null;
  }

  // Voiceover ranges (output seconds) for auto-ducking background audio.
  const voiceClipIds = new Set(
    audioClips.filter((c) => isVoiceName(c.name)).map((c) => c.id)
  );
  const isVoiceItem = (item: AudioItem) => voiceClipIds.has(item.audioId);
  const ducks = mix.duck
    ? audio
        .filter(isVoiceItem)
        .map((a) => ({ start: a.start, end: Math.min(total, a.start + a.duration) }))
    : [];
  const inDuck = (t: number) =>
    ducks.some((d) => t >= d.start && t < d.end);

  const valueAt = (
    t: number,
    base: number,
    windowStart: number,
    windowDur: number,
    fadeIn: number,
    fadeOut: number,
    duckable: boolean,
    gainKeys?: { t: number; gain: number }[]
  ) =>
    base *
    mix.master *
    fadeMul(t - windowStart, windowDur, fadeIn, fadeOut) *
    resolveGainAt(gainKeys, t - windowStart) *
    (duckable && inDuck(t) ? DUCK_GAIN : 1);

  const scheduleEnvelope = (
    gain: GainNode,
    base: number,
    a: number,
    b: number,
    fadeIn: number,
    fadeOut: number,
    duckable: boolean,
    gainKeys?: { t: number; gain: number }[]
  ) => {
    const dur = Math.max(0.01, b - a);
    const bp = new Set<number>([b]);
    if (fadeIn > 0 && a + fadeIn < b) bp.add(a + fadeIn);
    if (fadeOut > 0 && b - fadeOut > a) bp.add(b - fadeOut);
    for (const d of ducks) {
      if (d.start > a && d.start < b) bp.add(d.start);
      if (d.end > a && d.end < b) bp.add(d.end);
    }
    if (gainKeys) {
      for (const k of gainKeys) {
        const abs = a + k.t;
        if (abs > a && abs < b) bp.add(abs);
      }
    }
    gain.gain.setValueAtTime(
      valueAt(a, base, a, dur, fadeIn, fadeOut, duckable, gainKeys),
      a
    );
    for (const t of [...bp].sort((x, y) => x - y)) {
      gain.gain.linearRampToValueAtTime(
        valueAt(t, base, a, dur, fadeIn, fadeOut, duckable, gainKeys),
        t
      );
    }
  };

  const off = new OfflineAudioContext(
    2,
    Math.ceil(total * sampleRate),
    sampleRate
  );
  let at = 0;
  for (const seg of timeline) {
    const dur = seg.end - seg.start;
    const speed = seg.speed ?? 1;
    const outDur = dur / speed;
    const buf = decoded.get(seg.clipId);
    if (buf) {
      const src = off.createBufferSource();
      src.buffer = buf;
      const gain = off.createGain();
      scheduleEnvelope(
        gain,
        seg.volume,
        at,
        at + outDur,
        seg.fadeIn ?? 0,
        seg.fadeOut ?? 0,
        true
      );
      const rate = pitchRate(seg.audioFx);
      if (seg.speedRamp) {
        const N = 32;
        src.playbackRate.setValueAtTime(
          speed * rampFactor(seg.speedRamp, 0) * rate,
          at
        );
        for (let i = 1; i <= N; i++) {
          const p = i / N;
          src.playbackRate.linearRampToValueAtTime(
            speed * rampFactor(seg.speedRamp, p) * rate,
            at + p * outDur
          );
        }
      } else {
        src.playbackRate.value = speed * rate;
      }
      if (seg.audioFx) {
        const rack = applyRack(off, gain, seg.audioFx);
        src.connect(rack.input);
      } else {
        src.connect(gain);
      }
      gain.connect(off.destination);
      src.start(at, seg.start, dur);
    }
    at += outDur;
  }
  for (const item of audio) {
    const buf = music.get(item.audioId);
    if (!buf || item.start >= total) continue;
    const dur = Math.min(item.duration, total - item.start);
    const voice = isVoiceItem(item);
    const src = off.createBufferSource();
    src.buffer = buf;
    const rate = pitchRate(item.fx);
    if (rate !== 1) src.playbackRate.value = rate;
    const gain = off.createGain();
    scheduleEnvelope(
      gain,
      item.volume,
      item.start,
      item.start + dur,
      item.fadeIn ?? 0,
      item.fadeOut ?? 0,
      !voice,
      item.volumeKeys
    );
    if (item.fx && hasAudioFx(item.fx)) {
      const rack = applyRack(off, gain, item.fx);
      src.connect(rack.input);
    } else {
      src.connect(gain);
    }
    gain.connect(off.destination);
    src.start(item.start, item.offset, dur);
  }
  for (const o of overlays) {
    if (o.fx || o.muted) continue;
    const buf = ovAudio.get(o.assetId);
    if (!buf || o.start >= total) continue;
    const dur = Math.min(o.duration, total - o.start);
    const src = off.createBufferSource();
    src.buffer = buf;
    const gain = off.createGain();
    scheduleEnvelope(
      gain,
      o.volume ?? 1,
      o.start,
      o.start + dur,
      0,
      0,
      true
    );
    src.connect(gain);
    gain.connect(off.destination);
    src.start(o.start, o.offset, dur);
  }
  return off.startRendering();
}

async function drawOverlayLayers(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  rt: OverlayRuntime,
  onWarn?: (msg: string) => void
) {
  const visible = rt.items
    .filter(
      (o) => !o.fx && t >= o.start && t < o.start + o.duration
    )
    .sort((a, b) => b.row - a.row);

  for (const o of visible) {
    const r = resolveOverlay(o, t - o.start);
    const w = r.scale * W;
    let source: CanvasImageSource | null = null;
    let ar = 1;

    const img = rt.images.get(o.assetId);
    const vid = rt.videos.get(o.assetId);
    if (img && img.naturalWidth > 0) {
      source = img;
      ar = img.naturalHeight / img.naturalWidth;
    } else if (vid && vid.videoWidth > 0) {
      const want = Math.min(
        Math.max(0, o.offset + (t - o.start)),
        Math.max(0, vid.duration - 0.001)
      );
      await seekTo(vid, want);
      ar = vid.videoHeight / vid.videoWidth;
      source = vid;
      if (o.chroma?.enabled || o.bgRemove?.enabled) {
        const sw = Math.max(2, Math.min(vid.videoWidth, Math.round(w)));
        const sh = Math.max(2, Math.round(sw * ar));
        const sc = rt.scratch;
        sc.width = sw;
        sc.height = sh;
        const sctx = sc.getContext("2d", { willReadFrequently: true });
        if (sctx) {
          sctx.clearRect(0, 0, sw, sh);
          sctx.drawImage(vid, 0, 0, sw, sh);
          if (o.chroma?.enabled) applyChroma(sctx, sw, sh, o.chroma);
          if (o.bgRemove?.enabled) {
            const ok = await applyCutoutMask(sc, sctx, sw, sh);
            if (!ok)
              onWarn?.(
                "AI cutout failed for an overlay — kept raw pixels instead."
              );
          }
          source = sc;
        }
      }
    }
    if (!source) continue;

    const gco = blendToCanvas(o.blend);
    const hasBlend = gco !== "source-over";
    if (hasBlend) {
      ctx.save();
      ctx.globalCompositeOperation = gco;
    }
    if (o.cover) {
      // Freeze-frame hold: cover the whole frame.
      const sw2 =
        source instanceof HTMLVideoElement
          ? source.videoWidth
          : (source as HTMLImageElement).naturalWidth;
      const sh2 =
        source instanceof HTMLVideoElement
          ? source.videoHeight
          : (source as HTMLImageElement).naturalHeight;
      if (sw2 > 0 && sh2 > 0) {
        const s2 = Math.max(W / sw2, H / sh2);
        const dw = sw2 * s2;
        const dh = sh2 * s2;
        ctx.save();
        ctx.globalAlpha = r.opacity;
        ctx.drawImage(source, (W - dw) / 2, (H - dh) / 2, dw, dh);
        ctx.restore();
      }
      if (hasBlend) ctx.restore();
      continue;
    }

    const h = w * ar;
    if (!hasBlend) ctx.save();
    ctx.globalAlpha = r.opacity;
    ctx.translate((r.x / 100) * W, (r.y / 100) * H);
    ctx.rotate((r.rotation * Math.PI) / 180);
    if (o.mask) {
      maskPathCentered(ctx, o.mask, w, h);
      ctx.clip();
    }
    ctx.drawImage(source, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

let scratchA: HTMLCanvasElement | null = null;
let scratchB: HTMLCanvasElement | null = null;

function getScratch(which: "a" | "b", W: number, H: number) {
  let c = which === "a" ? scratchA : scratchB;
  if (!c) {
    c = document.createElement("canvas");
    if (which === "a") scratchA = c;
    else scratchB = c;
  }
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  return c;
}

let scratchFlowA: HTMLCanvasElement | null = null;
let scratchFlowB: HTMLCanvasElement | null = null;

function getFlowScratch(which: "a" | "b", W: number, H: number) {
  let c = which === "a" ? scratchFlowA : scratchFlowB;
  if (!c) {
    c = document.createElement("canvas");
    if (which === "a") scratchFlowA = c;
    else scratchFlowB = c;
  }
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  return c;
}

let scratchBlend: HTMLCanvasElement | null = null;

function getBlendScratch(W: number, H: number) {
  if (!scratchBlend) scratchBlend = document.createElement("canvas");
  if (scratchBlend.width !== W || scratchBlend.height !== H) {
    scratchBlend.width = W;
    scratchBlend.height = H;
  }
  return scratchBlend;
}

let scratchG: HTMLCanvasElement | null = null;

function getGradeScratch(W: number, H: number) {
  if (!scratchG) scratchG = document.createElement("canvas");
  if (scratchG.width !== W || scratchG.height !== H) {
    scratchG.width = W;
    scratchG.height = H;
  }
  return scratchG;
}

function drawBlurBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  source: CanvasImageSource,
  srcW: number,
  srcH: number
) {
  if (srcW <= 0 || srcH <= 0) return;
  const s = Math.max(W / srcW, H / srcH) * 1.15;
  const dw = srcW * s;
  const dh = srcH * s;
  ctx.save();
  ctx.filter = "blur(28px) brightness(0.55)";
  ctx.drawImage(source, (W - dw) / 2, (H - dh) / 2, dw, dh);
  ctx.restore();
  ctx.filter = "none";
}

async function drawSegFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  seg: Segment,
  sourceTime: number,
  videos: Map<string, HTMLVideoElement>,
  blurFill = false,
  outLocal?: number,
  coverCx?: number,
  adjustment: import("../store/editorStore").Fx[] = []
) {
  const v = videos.get(seg.clipId);
  if (!v) return;
  let blendSource: HTMLCanvasElement | null = null;
  const target = Math.min(
    Math.max(0, sourceTime),
    Math.max(0, v.duration - 0.001)
  );
  // Slow-mo interpolation: frame blending or block-matching optical flow.
  // Source assumed 30 fps.
  if ((seg.slomo === "blend" || seg.slomo === "flow") && v.videoWidth > 0) {
    const frameDur = 1 / 30;
    const f0 = Math.floor(target / frameDur) * frameDur;
    const frac = Math.min(1, Math.max(0, (target - f0) / frameDur));
    if (frac <= 0.001) {
      await seekTo(v, target);
    } else if (seg.slomo === "flow") {
      const sw = v.videoWidth;
      const sh = v.videoHeight;
      const sa = getFlowScratch("a", sw, sh);
      const sb = getFlowScratch("b", sw, sh);
      const sctxA = sa.getContext("2d", { willReadFrequently: true });
      const sctxB = sb.getContext("2d", { willReadFrequently: true });
      if (sctxA && sctxB) {
        await seekTo(v, f0);
        sctxA.clearRect(0, 0, sw, sh);
        sctxA.drawImage(v, 0, 0);
        await seekTo(
          v,
          Math.min(Math.max(0, v.duration - 0.001), f0 + frameDur)
        );
        sctxB.clearRect(0, 0, sw, sh);
        sctxB.drawImage(v, 0, 0);
        const imgA = sctxA.getImageData(0, 0, sw, sh);
        const imgB = sctxB.getImageData(0, 0, sw, sh);
        // Estimation at ~270px on the short side — 4x downscale at 360p+.
        const factor = Math.max(1, Math.round(Math.min(sw, sh) / 270));
        const estA = downscaleGray(toGray(imgA.data, sw, sh), sw, sh, factor);
        const estB = downscaleGray(toGray(imgB.data, sw, sh), sw, sh, factor);
        const flow = estimateFlow(estA, estB, {
          block: 4,
          radius: 6,
          scale: estA.width / sw,
        });
        const mixed = interpolateFrame(imgA.data, imgB.data, sw, sh, flow, frac);
        const out = getBlendScratch(sw, sh);
        const octx = out.getContext("2d");
        if (octx) {
          octx.putImageData(new ImageData(mixed, sw, sh), 0, 0);
          blendSource = out;
        }
      } else {
        await seekTo(v, target);
      }
    } else {
      const bs = getBlendScratch(v.videoWidth, v.videoHeight);
      const bctx = bs.getContext("2d");
      if (bctx) {
        await seekTo(v, f0);
        bctx.globalAlpha = 1;
        bctx.clearRect(0, 0, bs.width, bs.height);
        bctx.drawImage(v, 0, 0);
        await seekTo(v, Math.min(Math.max(0, v.duration - 0.001), f0 + frameDur));
        bctx.globalAlpha = frac;
        bctx.drawImage(v, 0, 0);
        bctx.globalAlpha = 1;
        blendSource = bs;
      }
    }
  } else {
    await seekTo(v, target);
  }
  if (coverCx === undefined && blurFill) {
    drawBlurBackdrop(ctx, W, H, blendSource ?? v, v.videoWidth, v.videoHeight);
  }
  let s: number;
  let dw: number;
  let dh: number;
  // Horizontal pan beyond the centered position (crop-fill mode only).
  let panX = 0;
  if (coverCx !== undefined) {
    s = Math.max(W / v.videoWidth, H / v.videoHeight);
    dw = v.videoWidth * s;
    dh = v.videoHeight * s;
    panX = ((dw - W) * (0.5 - Math.min(1, Math.max(0, coverCx))));
  } else {
    s = Math.min(W / v.videoWidth, H / v.videoHeight);
    dw = v.videoWidth * s;
    dh = v.videoHeight * s;
  }
  const baseX = (W - dw) / 2 + panX;
  const baseY = (H - dh) / 2;
  const local =
    outLocal ?? Math.max(0, (sourceTime - seg.start) / (seg.speed ?? 1));
  const xf = resolveXf(seg.xf, local);
  // Clip FX keyframes animate the grade; adjustment layers grade on top.
  const resolvedFx = resolveFxAt(seg.fx, seg.fxKeys, local);
  const segFxMerged =
    adjustment.length > 0 ? mergeFx(resolvedFx, adjustment) : resolvedFx;

  let source: CanvasImageSource = blendSource ?? v;
  let sw = dw;
  let sh = dh;
  // If the grade path re-renders into a full-frame scratch, the pan is
  // already baked into that scratch — the final translate must not pan again.
  let finalPanX = panX;
  if (hasGrade(segFxMerged)) {
    const sc = getGradeScratch(W, H);
    const sctx = sc.getContext("2d", { willReadFrequently: true });
    if (sctx) {
      sctx.filter = "none";
      sctx.clearRect(0, 0, W, H);
      sctx.drawImage(v, baseX, baseY, dw, dh);
      applyGradePixels(sctx, W, H, segFxMerged);
      source = sc;
      sw = W;
      sh = H;
      finalPanX = 0;
    }
  }

  ctx.save();
  if (seg.mask) {
    maskPathFrame(ctx, seg.mask, W, H);
    ctx.clip();
  }
  ctx.translate(W / 2 + (xf.x / 100) * W + finalPanX, H / 2 + (xf.y / 100) * H);
  ctx.rotate((xf.rotation * Math.PI) / 180);
  ctx.scale(xf.scale, xf.scale);
  ctx.filter = fxToCss(segFxMerged, H);
  const swSafe = Number.isFinite(sw) ? sw : dw;
  const shSafe = Number.isFinite(sh) ? sh : dh;
  ctx.drawImage(source, -swSafe / 2, -shSafe / 2, swSafe, shSafe);
  ctx.restore();
  ctx.filter = "none";
  drawVignette(ctx, W, H, segFxMerged);
}
function drawBurnIn(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  opts: { letterbox?: boolean; timecode?: boolean; fps: number }
) {
  const bar = opts.letterbox ? Math.max(0, Math.round((H - W / 2.39) / 2)) : 0;
  if (bar > 0) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, bar);
    ctx.fillRect(0, H - bar, W, bar);
  }
  if (!opts.timecode) return;
  const fps = Math.max(1, Math.floor(opts.fps));
  const totalFrames = Math.floor(t * fps + 1e-6);
  const f = totalFrames % fps;
  const totalSec = Math.floor(totalFrames / fps);
  const s2 = totalSec % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const h = Math.floor(totalSec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  const tc = `${pad(h)}:${pad(m)}:${pad(s2)}:${pad(f)}`;
  const size = Math.max(12, Math.round(H * 0.032));
  ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const tw = ctx.measureText(tc).width;
  const padX = Math.round(size * 0.55);
  const boxW = Math.round(tw + padX * 2);
  const boxH = Math.round(size * 1.5);
  const x = W - boxW - Math.round(W * 0.012);
  const y =
    bar > 0
      ? H - bar + Math.round((bar - boxH) / 2)
      : H - boxH - Math.round(H * 0.02);
  if (bar === 0) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    if (typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, Math.round(size * 0.3));
      ctx.fill();
    } else {
      // Older canvas engines without roundRect — plain box, same look.
      ctx.fillRect(x, y, boxW, boxH);
    }
  }
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(tc, x + padX, y + boxH / 2 + 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

async function renderFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  timeline: Segment[],
  videos: Map<string, HTMLVideoElement>,
  texts: TextOverlay[],
  rt: OverlayRuntime,
  blurFill = false,
  onWarning?: (message: string) => void,
  reframeTrack: Float32Array | null = null,
  burnIn: { letterbox?: boolean; timecode?: boolean; fps: number } = { fps: 30 }
) {
  const coverCx = reframeTrack ? trackAt(reframeTrack, t) : undefined;
  // Adjustment layers grade the base track for this frame.
  const adjustment = adjustmentFxAt(rt.items, t);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  const tr = transitionAt(timeline, t);
  if (tr) {
    const ca = getScratch("a", W, H);
    const cb = getScratch("b", W, H);
    const ctxA = ca.getContext("2d");
    const ctxB = cb.getContext("2d");
    if (ctxA && ctxB) {
      for (const [c2, which] of [
        [ctxA, tr.a],
        [ctxB, tr.b],
      ] as const) {
        c2.fillStyle = "#000";
        c2.fillRect(0, 0, W, H);
        await drawSegFrame(
          c2,
          W,
          H,
          timeline[which.index],
          which.time,
          videos,
          blurFill,
          which.local,
          coverCx,
          adjustment
        );
      }
      const p = tr.progress;
      switch (tr.type) {
        case "fade":
          ctx.drawImage(ca, 0, 0);
          ctx.globalAlpha = p;
          ctx.drawImage(cb, 0, 0);
          ctx.globalAlpha = 1;
          break;
        case "dip-black":
          ctx.globalAlpha = Math.max(0, 1 - 2 * p);
          ctx.drawImage(ca, 0, 0);
          ctx.globalAlpha = Math.max(0, 2 * p - 1);
          ctx.drawImage(cb, 0, 0);
          ctx.globalAlpha = 1;
          break;
        case "slide-left":
          ctx.drawImage(ca, -p * W, 0);
          ctx.drawImage(cb, (1 - p) * W, 0);
          break;
        case "slide-right":
          ctx.drawImage(ca, p * W, 0);
          ctx.drawImage(cb, -(1 - p) * W, 0);
          break;
        case "zoom-in": {
          const k = 1 + p * 0.6;
          ctx.drawImage(cb, 0, 0);
          ctx.globalAlpha = 1 - p;
          ctx.drawImage(ca, (W - W * k) / 2, (H - H * k) / 2, W * k, H * k);
          ctx.globalAlpha = 1;
          break;
        }
        case "iris": {
          ctx.drawImage(ca, 0, 0);
          ctx.save();
          ctx.beginPath();
          ctx.arc(
            W / 2,
            H / 2,
            Math.max(1, p * Math.hypot(W, H) * 0.5),
            0,
            Math.PI * 2
          );
          ctx.clip();
          ctx.drawImage(cb, 0, 0);
          ctx.restore();
          break;
        }
        case "zoom-out": {
          const k = 1.25 - 0.25 * p;
          ctx.drawImage(cb, (W - W * k) / 2, (H - H * k) / 2, W * k, H * k);
          ctx.globalAlpha = 1 - p;
          ctx.drawImage(ca, 0, 0);
          ctx.globalAlpha = 1;
          break;
        }
        case "wipe-right":
          ctx.drawImage(ca, 0, 0);
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, W * p, H);
          ctx.clip();
          ctx.drawImage(cb, 0, 0);
          ctx.restore();
          break;
        case "wipe-left":
          ctx.drawImage(ca, 0, 0);
          ctx.save();
          ctx.beginPath();
          ctx.rect(W * (1 - p), 0, W * p, H);
          ctx.clip();
          ctx.drawImage(cb, 0, 0);
          ctx.restore();
          break;
        case "wipe-up":
          ctx.drawImage(ca, 0, 0);
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, H * (1 - p), W, H * p);
          ctx.clip();
          ctx.drawImage(cb, 0, 0);
          ctx.restore();
          break;
        case "flash": {
          ctx.globalAlpha = Math.max(0, 1 - 2 * p);
          ctx.drawImage(ca, 0, 0);
          ctx.globalAlpha = Math.max(0, 2 * p - 1);
          ctx.drawImage(cb, 0, 0);
          ctx.globalAlpha = 1;
          const fl = Math.max(0, 1 - Math.abs(2 * p - 1));
          if (fl > 0) {
            ctx.fillStyle = `rgba(255,255,255,${fl})`;
            ctx.fillRect(0, 0, W, H);
          }
          break;
        }
      }
    }
  } else {
    const loc = locate(timeline, t);
    if (loc) {
      const seg = timeline[loc.index];
      const outDur = Math.max(0.001, segDur(seg));
      const p = Math.min(1, Math.max(0, loc.offset / outDur));
      await drawSegFrame(
        ctx,
        W,
        H,
        seg,
        rampSourceTime(seg.speedRamp, p, seg.start, seg.end),
        videos,
        blurFill,
        loc.offset,
        coverCx,
        adjustment
      );
    }
  }

  await drawOverlayLayers(ctx, W, H, t, rt, onWarning);
  for (const tx of texts) {
    if (t >= tx.start && t < tx.start + tx.duration) drawAnimatedText(ctx, tx, W, H, t);
  }
  drawBurnIn(ctx, W, H, t, {
    letterbox: burnIn.letterbox,
    timecode: burnIn.timecode,
    fps: burnIn.fps,
  });
}

export async function exportProject(opts: ExportOptions): Promise<Blob | null> {
  if (typeof VideoEncoder === "undefined") {
    throw new Error(
      "Export is not supported in this browser. Please use Chrome or Edge."
    );
  }
  const state = useEditorStore.getState();
  const {
    clips,
    audioClips,
    overlayAssets,
    duck,
    master,
  } = state;
  const fullTotal = contentDuration(
    state.timeline,
    state.audio,
    state.overlays,
    state.texts
  );
  if (state.timeline.length === 0 || fullTotal <= 0) {
    throw new Error("The timeline is empty. Import a video first.");
  }
  // In/Out range — slice every track, re-zero to 0 (all downstream code is 0-based).
  const range = sliceTotal(opts.range?.inT ?? null, opts.range?.outT ?? null, fullTotal);
  const sliced = range
    ? sliceRange(state.timeline, state.texts, state.audio, state.overlays, range.inT, range.outT)
    : null;
  const timeline = sliced?.timeline ?? state.timeline;
  const texts = sliced?.texts ?? state.texts;
  const audio = sliced?.audio ?? state.audio;
  const overlays = sliced?.overlays ?? state.overlays;
  const total = contentDuration(timeline, audio, overlays, texts);

  const mb = await import("mediabunny");
  const videos = new Map<string, HTMLVideoElement>();
  const urlByClip = new Map<string, string>();
  const rt: OverlayRuntime = {
    items: overlays,
    images: new Map(),
    videos: new Map(),
    scratch: document.createElement("canvas"),
  };

  try {
    opts.onProgress(0, 1, "Preparing videos");
    for (const id of new Set(timeline.map((s) => s.clipId))) {
      if (opts.isCancelled()) return null;
      const clip = clips.find((c) => c.id === id);
      if (!clip) continue;
      urlByClip.set(id, clip.url);
      videos.set(id, await loadVideo(clip.url));
    }
    for (const o of overlays) {
      if (opts.isCancelled()) return null;
      if (o.fx) continue;
      if (rt.images.has(o.assetId) || rt.videos.has(o.assetId)) continue;
      const a = overlayAssets.find((x) => x.id === o.assetId);
      if (!a) continue;
      if (a.kind === "image") rt.images.set(a.id, await loadImage(a.url));
      else rt.videos.set(a.id, await loadVideo(a.url));
    }

    const first = videos.get(timeline[0].clipId);
    if (!first) throw new Error("Clip not found");

    const srcW = first.videoWidth;
    const srcH = first.videoHeight;
    const scale = Math.min(1, opts.shortSide / Math.min(srcW, srcH));
    const { aspect, bgFill } = useProjectStore.getState();
    const blurFill = needsBlurFill(aspect, bgFill, srcW, srcH);
    const ratio = resolveRatio(aspect, { width: srcW, height: srcH });
    let W = Math.max(2, Math.round((srcW * scale) / 2) * 2);
    let H = Math.max(2, Math.round((srcH * scale) / 2) * 2);
    if (aspect !== "original") {
      if (ratio >= 1) {
        H = opts.shortSide;
        W = H * ratio;
      } else {
        W = opts.shortSide;
        H = W / ratio;
      }
      W = Math.max(2, Math.round(W / 2) * 2);
      H = Math.max(2, Math.round(H / 2) * 2);
    }

    // Warn only when bars eat more than half the frame (roughly 1:1 and
    // taller). Normal 16:9 → 2.39:1 letterboxing is unaffected.
    if (opts.letterbox && W < 1.195 * H) {
      opts.onWarning?.(
        "Letterbox bars on a square/tall frame are very thick (content would be under half the frame). For the classic look, export in landscape."
      );
    }

    // --- Auto reframe analysis (face tracking) ---
    let reframeTrack: Float32Array | null = null;
    if (opts.reframe && aspect !== "original" && total > 0) {
      if (srcW / srcH > ratio) {
        opts.onProgress(0, 1, "Analyzing faces for auto-reframe");
        try {
          const samples: { t: number; cx: number | null }[] = [];
          let faceCount = 0;
          for (let t = 0; t < total; t += REFRAME_STEP) {
            if (opts.isCancelled()) return null;
            const loc = locate(timeline, t);
            if (!loc) break;
            const seg = timeline[loc.index];
            const outDur = Math.max(0.001, segDur(seg));
            const p = Math.min(1, Math.max(0, loc.offset / outDur));
            const st = rampSourceTime(seg.speedRamp, p, seg.start, seg.end);
            const video = videos.get(seg.clipId);
            if (!video) continue;
            const cx = await detectFaceInVideo(video, st, seekTo);
            if (cx !== null) faceCount++;
            samples.push({ t, cx });
          }
          if (faceCount > 0 && samples.length > 1) {
            reframeTrack = smoothTrack(samples);
          } else {
            opts.onWarning?.(
              "No faces detected — exported with the usual framing."
            );
          }
        } catch {
          opts.onWarning?.(
            "Face tracking failed — exported with the usual framing."
          );
        }
      } else {
        opts.onWarning?.(
          "Auto reframe pans horizontally; this source is too narrow for that crop — kept the usual framing."
        );
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create the canvas");

    opts.onProgress(0, 1, "Mixing audio");
    const warn = opts.onWarning ?? (() => {});
    const audioBuffer = await renderAudio(
      timeline,
      urlByClip,
      total,
      audio,
      audioClips,
      overlays,
      overlayAssets,
      { master, duck },
      { onWarn: warn, shouldCancel: opts.isCancelled }
    );

    const output = new mb.Output({
      format: new mb.Mp4OutputFormat(),
      target: new mb.BufferTarget(),
    });
    const videoSource = new mb.CanvasSource(canvas, {
      codec: "avc",
      bitrate: mb.QUALITY_HIGH,
    });
    output.addVideoTrack(videoSource);

    let audioSource: AudioBufferSource | null = null;
    if (audioBuffer) {
      const codec = (await mb.canEncodeAudio("aac")) ? "aac" : "opus";
      audioSource = new mb.AudioBufferSource({ codec, bitrate: 128e3 });
      output.addAudioTrack(audioSource);
    }

    await output.start();
    if (audioSource && audioBuffer) await audioSource.add(audioBuffer);

    const frames = Math.max(1, Math.round(total * opts.fps));
    for (let i = 0; i < frames; i++) {
      if (opts.isCancelled()) {
        await output.cancel();
        return null;
      }
      const t = Math.min(i / opts.fps, total - 0.001);
      await renderFrame(ctx, W, H, t, timeline, videos, texts, rt, blurFill, opts.onWarning, reframeTrack, {
        letterbox: opts.letterbox,
        timecode: opts.timecode,
        fps: opts.fps,
      });
      await videoSource.add(i / opts.fps, 1 / opts.fps);
      if (i % 3 === 0 || i === frames - 1) {
        opts.onProgress(i + 1, frames, "Rendering frames");
      }
    }

    videoSource.close();
    audioSource?.close();
    await output.finalize();

    const buffer = output.target.buffer;
    if (!buffer) throw new Error("Could not create the export file");
    return new Blob([buffer], { type: "video/mp4" });
  } catch (e) {
    if (e instanceof ExportCancelled) return null;
    throw e;
  } finally {
    videos.forEach(release);
    rt.videos.forEach(release);
  }
}