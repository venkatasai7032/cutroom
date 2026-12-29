import type { AudioBufferSource, AudioCodec, BufferTarget, StreamTargetChunk } from "mediabunny";
import {
  useEditorStore,
  type Adjustment,
  type AudioClip,
  type AudioItem,
  type OverlayAsset,
  type OverlayItem,
  type Segment,
  type TextOverlay,
} from "../store/editorStore";
import {
  locate,
  outputLocalAtSource,
  segDur,
  sourceTimeAt,
  speedAtSource,
  seekSourceTime,
  segOpacity,
  totalDuration,
} from "../lib/timeline";
import { audioWindow, needsMixer } from "../lib/jlCut";
import { masterWindow } from "../lib/masterAudio";
import { curveSamples, gainAt } from "../lib/volumeCurve";
import { cleanRange, sliceProject, type Range } from "../lib/exportRange";
import { offlineAudio, offlineClips } from "../lib/relink";
import { normalizeKeys } from "../lib/speed";
import { resolveRatio } from "../lib/aspect";
import { chunkWindows, DEFAULT_CHUNK_SECONDS } from "../lib/chunkedAudio";
import { fxToCss } from "../lib/fx";
import { applyGradePixels, drawVignette, hasGrade } from "../lib/grade";
import { applyChroma } from "../lib/chroma";
import { drawFitted, type FitMode } from "../lib/fit";
import { applyMask, maskFor } from "./cutout";
import { applyShapeMask, clipShapeMask } from "../lib/mask";
import { resolveOverlay } from "../lib/animation";
import { drawAnimatedText, loadTextFonts } from "./textRender";
import {
  SequentialFrameSource,
  createSequentialDecoder,
  eligibleSequentialClipIds,
  seqSourceTime,
} from "../lib/sequential";
import { getSpeechEnvelope } from "./ducking";
import { buildDuckCurve, duckAt as duckAtTime } from "../lib/duck";
import { buildVoiceChain } from "../lib/voiceEq";
import { activeAt, adjustmentActive } from "../lib/adjust";
import { tracePen } from "../lib/pen";
import { encodeGif, quantizeFrame } from "../lib/gif";
import { applyGain, integratedLoudness, normalizeGain } from "../lib/loudness";
import { spectralDenoise } from "../lib/denoise";
import { blurRadius } from "../lib/portrait";
import { fadeGain } from "../lib/audio";
import { transitionAt } from "../lib/transition";
import { applyErase } from "./erase";
import { drawVfxFrame, findVfxVariant } from "../lib/vfx";
import { rotoActive, rotoMaskCanvas } from "../lib/roto";
import { drawBlurPatch } from "../lib/faceBlur";
import { erasePolygonAt } from "../lib/erase";
import { resolveXf, xfScale } from "../lib/xform";
import { useProjectStore } from "../store/projectStore";
import { useLutStore } from "../store/lutStore";
import { applyLut } from "../lib/lutGl";
import { renderWebglFx, hasWebglFx } from "../lib/webglFx";
import { applyBeauty } from "../lib/beauty";

export type ExportOptions = {
  shortSide: number;
  fps: number;
  /** Container / file type. */
  format?: "mp4" | "webm";
  /** Target video bitrate in bits per second. */
  bitrate?: number;
  onProgress: (done: number, total: number, phase: string) => void;
  /** Export only this portion of the timeline (seconds). */
  range?: Range | null;
  /** Lets the UI hold the render between frames without losing progress. */
  isPaused?: () => boolean;
  isCancelled: () => boolean;
  /** Optional destination for streaming the encoded output (e.g. a
   *  `showSaveFilePicker` file stream). When given, the muxed file is written
   *  sequentially to this stream instead of being held in RAM, and `null` is
   *  returned. When omitted, a `BufferTarget` is used and a `Blob` is returned
   *  (the existing behaviour). */
  outputStream?: WritableStream<Uint8Array>;
  /** Use the sequential-decode fast path for eligible clips (default off).
   *  Reversed, frozen and repeated clips are never eligible. */
  useSequentialDecode?: boolean;
};

/** Stats reported back about sequential-decode fast-path usage. */
export type FastPathStats = {
  /** Clips that successfully used the fast path at least once. */
  used: number;
  /** Total eligible clips (only counted when useSequentialDecode is on). */
  total: number;
  /** Any clip fell back to the seek path due to a decode error. */
  fellBack: boolean;
};

type OverlayRuntime = {
  items: OverlayItem[];
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
  assets: Map<string, OverlayAsset>;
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

const rotoBgCache = new Map<string, HTMLImageElement | null>();

/** Cached loader for Roto Brush background images (data URLs). */
async function getRotoBgImage(src: string): Promise<HTMLImageElement | null> {
  const hit = rotoBgCache.get(src);
  if (hit !== undefined) return hit;
  const img = await loadImage(src).catch(() => null);
  rotoBgCache.set(src, img);
  return img;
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
  return new Promise((resolve) => {
    if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2) {
      resolve();
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      v.removeEventListener("seeked", done);
      resolve();
    };
    // Guard against stalled seeked events on mobile/WebView decoders.
    const timer = setTimeout(done, 3000);
    v.addEventListener("seeked", done);
    v.currentTime = t;
  });
}

/**
 * Mixes the timeline to one AudioBuffer (used by the audio export). When a range
 * is given, only that portion is mixed, so the audio files match a range export.
 */
export async function renderProjectAudio(
  opts: {
    only?: "all" | "dialogue" | "music";
    normalize?: boolean;
    range?: Range | null;
  } = {}
): Promise<AudioBuffer | null> {
  const s = useEditorStore.getState();
  const lost = offlineClips(s.timeline, s.clips);
  const lostAudio = offlineAudio(s.audio, s.audioClips);
  if (lost.length || lostAudio.length) {
    const count = lost.length + lostAudio.length;
    throw new Error(
      `Relink ${count} lost file${count === 1 ? "" : "s"} first (${[...lost, ...lostAudio].slice(0, 2).join(", ")}). Open Project check in the media panel.`
    );
  }
  const full = totalDuration(s.timeline);
  if (full <= 0) return null;
  let timeline = s.timeline;
  let audio = s.audio;
  let overlays = s.overlays;
  let total = full;
  const range = cleanRange(opts.range, full);
  if (range) {
    const sliced = sliceProject(
      {
        timeline: s.timeline,
        texts: s.texts,
        audio: s.audio,
        overlays: s.overlays,
        adjustments: s.adjustments,
        total: full,
      },
      range
    );
    if (sliced.timeline.length === 0) return null;
    timeline = sliced.timeline;
    audio = sliced.audio;
    overlays = sliced.overlays;
    total = sliced.duration;
  }
  const urlByClip = new Map(s.clips.map((c) => [c.id, c.url]));
  return renderAudio(
    timeline,
    urlByClip,
    total,
    audio,
    s.audioClips,
    overlays,
    s.overlayAssets,
    { ...opts, shift: range?.start ?? 0 }
  );
}

async function renderAudio(
  timeline: Segment[],
  urlByClip: Map<string, string>,
  total: number,
  audio: AudioItem[],
  audioClips: AudioClip[],
  overlays: OverlayItem[],
  overlayAssets: OverlayAsset[],
  opts: {
    only?: "all" | "dialogue" | "music";
    normalize?: boolean;
    /** Start of the exported range: the master camera moves with it. */
    shift?: number;
    /** Render in chunk-sized windows and feed each to `onChunk`. */
    chunkSize?: number;
    /** Feed each rendered chunk to this callback instead of returning one
     *  full buffer. Chunks can be released by the caller after feeding. */
    onChunk?: (buffer: AudioBuffer) => void | Promise<void>;
  } = {}
): Promise<AudioBuffer | null> {
  const sampleRate = 48000;
  const { chunkSize, onChunk } = opts;
  const ctx = new AudioContext({ sampleRate });
  const decode = async (url: string) => {
    try {
      const data = await (await fetch(url)).arrayBuffer();
      return await ctx.decodeAudioData(data);
    } catch {
      return null;
    }
  };

  const decoded = new Map<string, AudioBuffer>();
  if (opts.only !== "music") {
    for (const [id, url] of urlByClip) {
      const b = await decode(url);
      if (b) decoded.set(id, b);
    }
  }
  // Multicam audio lock: make sure the locked camera is decoded even when no
  // segment points at it any more.
  const masterLock = useProjectStore.getState().masterAudio;
  if (masterLock && opts.only !== "music" && !decoded.has(masterLock.clipId)) {
    const clip = useEditorStore.getState().clips.find((c) => c.id === masterLock.clipId);
    if (clip) {
      const b = await decode(clip.url);
      if (b) decoded.set(masterLock.clipId, b);
    }
  }
  // Optional noise reduction on the clips themselves (music and effects are
  // left alone so their detail survives).
  const denoise = useProjectStore.getState().denoise ?? "off";
  if (denoise !== "off" && typeof AudioBuffer !== "undefined") {
    const strength = denoise === "strong" ? 0.9 : 0.55;
    for (const [id, b] of decoded) {
      try {
        const channels = Array.from({ length: b.numberOfChannels }, (_, i) =>
          Float32Array.from(b.getChannelData(i))
        );
        spectralDenoise(channels, b.sampleRate, { strength });
        const clean = new AudioBuffer({
          length: b.length,
          numberOfChannels: b.numberOfChannels,
          sampleRate: b.sampleRate,
        });
        channels.forEach((data, i) => clean.copyToChannel(data, i));
        decoded.set(id, clean);
      } catch {
        // if the browser cannot allocate, keep the original audio
      }
    }
  }

  const music = new Map<string, AudioBuffer>();
  for (const item of opts.only === "dialogue" ? [] : audio) {
    if (music.has(item.audioId)) continue;
    const clip = audioClips.find((c) => c.id === item.audioId);
    if (!clip) continue;
    const b = await decode(clip.url);
    if (b) music.set(item.audioId, b);
  }
  const ovAudio = new Map<string, AudioBuffer>();
  for (const o of opts.only === "music" ? [] : overlays) {
    if (ovAudio.has(o.assetId) || (o.volume ?? 1) <= 0) continue;
    const a = overlayAssets.find((x) => x.id === o.assetId);
    if (!a || a.kind !== "video") continue;
    const b = await decode(a.url);
    if (b) ovAudio.set(o.assetId, b);
  }
  await ctx.close();
  if (decoded.size === 0 && music.size === 0 && ovAudio.size === 0) {
    return null;
  }

  // Split into chunk windows. When `onChunk` is provided, each rendered chunk
  // is fed to the caller and released, so we never hold more than one chunk's
  // worth of rendered audio in memory at a time.
  const windows =
    chunkSize && total > chunkSize
      ? chunkWindows(total, chunkSize)
      : [{ start: 0, end: total }];

  const renderedChunks: AudioBuffer[] = [];

  for (const { start: cStart, end: cEnd } of windows) {
    const chunkDur = cEnd - cStart;
    const off = new OfflineAudioContext(
      2,
      Math.ceil(chunkDur * sampleRate),
      sampleRate
    );

    // ---- per-chunk setup (same as full render, shifted to chunk-0) ----
    const ramp = (
      gain: GainNode,
      at: number,
      dur: number,
      volume: number,
      fadeIn = 0,
      fadeOut = 0
    ) => {
      const fi = Math.min(fadeIn, dur / 2);
      const fo = Math.min(fadeOut, dur / 2);
      const absAt = cStart + at;
      const absDurEnd = absAt + dur;
      // Value of the envelope right at the chunk start.
      const initial = rampValueAt(absAt, dur, volume, fadeIn, fadeOut, cStart);
      gain.gain.setValueAtTime(initial, 0);
      if (fi > 0.001 && absAt + fi > cStart) {
        gain.gain.linearRampToValueAtTime(
          volume,
          Math.max(0, absAt + fi - cStart)
        );
      }
      if (fo > 0.001 && absDurEnd > cStart) {
        const from = Math.max(cStart, absDurEnd - fo);
        if (from < absDurEnd) {
          gain.gain.setValueAtTime(
            rampValueAt(absAt, dur, volume, fadeIn, fadeOut, from),
            from - cStart
          );
          gain.gain.linearRampToValueAtTime(0, absDurEnd - cStart);
        }
      }
    };

    const voiceOn = useProjectStore.getState().voiceEnhance;
    const voiceChain = buildVoiceChain(off, voiceOn);
    const voiceOut: AudioNode = voiceChain.output;
    voiceOut.connect(off.destination);

    let duckCurve: Float32Array | null = null;
    let duckHop = 0.05;
    if (useProjectStore.getState().duckMusic) {
      try {
        const env = await getSpeechEnvelope();
        if (env) {
          duckCurve = buildDuckCurve(env);
          duckHop = env.hop;
        }
      } catch {
        // ducking is optional
      }
    }

    const joinFade = 0.06;
    const starts: number[] = [];
    let acc = 0;
    for (const seg of timeline) {
      starts.push(acc);
      acc += segDur(seg);
    }
    const touching = (a: number, b: number) => Math.abs(a - b) < 1e-4;
    const jlOn = needsMixer(timeline);

    // ---- timeline segments overlapping this chunk ----
    for (let i = 0; i < timeline.length; i++) {
      const seg = timeline[i];
      const at = starts[i];
      const outDur = segDur(seg);
      const prev = timeline[i - 1];
      const next = timeline[i + 1];
      const joinIn =
        !!prev && touching((starts[i - 1] ?? 0) + segDur(prev), at);
      const joinOut = !!next && touching(at + outDur, starts[i + 1] ?? 0);
      const buf = masterLock || seg.reverse ? null : decoded.get(seg.clipId);
      if (!buf) continue;

      // Overlap of this segment's output range with the chunk window.
      const segOutStart = at;
      const segOutEnd = at + outDur;
      const ovStart = Math.max(segOutStart, cStart);
      const ovEnd = Math.min(segOutEnd, cEnd);
      if (ovStart >= ovEnd) continue;

      const ovDur = ovEnd - ovStart;
      const relStart = ovStart - cStart;

      // Ramped clips (J/L cut windows).
      const win = jlOn && !normalizeKeys(seg.speedKeys) ? audioWindow(seg, at, buf.duration) : null;
      const auto = seg.volumeKeys && seg.volumeKeys.length > 1 ? seg.volumeKeys : null;
      if (win) {
        const rate = Math.max(
          0.0625,
          Math.min(16, (seg.end - seg.start) / Math.max(0.01, segDur(seg)))
        );
        const outStart = Math.max(0, win.outStart);
        const outEnd = Math.min(total, win.outEnd);
        const span = outEnd - outStart;
        if (span > 0.01) {
          const wOvStart = Math.max(outStart, cStart);
          const wOvEnd = Math.min(outEnd, cEnd);
          if (wOvStart >= wOvEnd) continue;
          const wRelStart = wOvStart - cStart;
          const wSpan = wOvEnd - wOvStart;
          const src = off.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = rate;
          const gain = off.createGain();
          if (auto) {
            gain.gain.setValueCurveAtTime(
              curveSamples(auto, seg.volume ?? 1, 64),
              wRelStart,
              Math.max(0.02, wSpan)
            );
          } else {
            ramp(gain, wRelStart, wSpan, seg.volume ?? 1, 0.03, 0.03);
          }
          src.connect(gain);
          gain.connect(voiceChain.input);
          const offset = win.srcStart + (wOvStart - win.outStart) * rate;
          src.start(wRelStart, Math.max(0, offset), wSpan * rate);
          continue;
        }
      }

      const src = off.createBufferSource();
      src.buffer = buf;
      const gain = off.createGain();
      const keys = normalizeKeys(seg.speedKeys);
      const rate = seg.speed ?? 1;
      const overlap =
        joinOut && !keys && rate === 1
          ? Math.min(joinFade, Math.max(0, buf.duration - seg.end))
          : 0;

      // Source offset into the buffer at the chunk-relative overlap start.
      const srcStartAt = sourceTimeAt(seg, ovStart - at);
      const srcSpan = ovDur / rate;

      if (auto && ovDur > 0.01) {
        gain.gain.setValueCurveAtTime(
          curveSamples(auto, seg.volume ?? 1, 64),
          relStart,
          Math.max(0.02, ovDur)
        );
      } else {
        ramp(gain, relStart, ovDur, seg.volume ?? 1, Math.max(seg.fadeIn ?? 0, joinIn ? joinFade : 0), Math.max(seg.fadeOut ?? 0, joinOut ? joinFade : 0));
      }

      if (keys && ovDur > 0.01) {
        const steps = 64;
        const curve = new Float32Array(steps);
        for (let k = 0; k < steps; k++) {
          const u = (k / (steps - 1)) * ovDur;
          const absT = ovStart + u;
          curve[k] = Math.max(
            0.0625,
            Math.min(16, speedAtSource(seg, sourceTimeAt(seg, absT - at)))
          );
        }
        src.playbackRate.setValueCurveAtTime(curve, relStart, ovDur);
        src.connect(gain);
        gain.connect(voiceChain.input);
        src.start(relStart, Math.max(0, srcStartAt));
        src.stop(relStart + ovDur);
      } else {
        src.playbackRate.value = rate;
        src.connect(gain);
        gain.connect(voiceChain.input);
        src.start(relStart, Math.max(0, srcStartAt), srcSpan);
        if (overlap > 0 && ovEnd >= segOutEnd - 1e-4) {
          src.stop(relStart + ovDur + overlap);
        }
      }
    }

    // ---- master audio lock ----
    if (masterLock && opts.only !== "music") {
      const lockBuf = decoded.get(masterLock.clipId);
      const win = lockBuf
        ? masterWindow(total, masterLock.offset + (opts.shift ?? 0), lockBuf.duration)
        : null;
      if (lockBuf && win) {
        const wOvStart = Math.max(win.start, cStart);
        const wOvEnd = Math.min(win.start + win.duration, cEnd);
        if (wOvStart < wOvEnd) {
          const src = off.createBufferSource();
          src.buffer = lockBuf;
          const gain = off.createGain();
          ramp(gain, wOvStart - cStart, wOvEnd - wOvStart, 1, 0.02, 0.02);
          src.connect(gain);
          gain.connect(voiceChain.input);
          src.start(wOvStart - cStart, Math.max(0, win.srcStart + (wOvStart - win.start)), wOvEnd - wOvStart);
        }
      }
    }

    // ---- music ----
    for (const item of opts.only === "dialogue" ? [] : audio) {
      const buf = music.get(item.audioId);
      if (!buf || item.start >= cEnd) continue;
      const mStart = Math.max(item.start, cStart);
      const mEnd = Math.min(item.start + item.duration, cEnd);
      if (mStart >= mEnd) continue;
      const dur = mEnd - mStart;
      const src = off.createBufferSource();
      src.buffer = buf;
      const gain = off.createGain();
      const autoKeys = item.volumeKeys && item.volumeKeys.length > 1 ? item.volumeKeys : null;
      if (duckCurve || autoKeys) {
        const pts = 96;
        const mix = new Float32Array(pts);
        for (let i = 0; i < pts; i++) {
          const t = mStart + (dur * i) / (pts - 1);
          const local = dur > 0 ? (t - item.start) / dur : 0;
          mix[i] =
            (duckCurve ? duckAtTime(duckCurve, duckHop, t) : 1) *
            gainAt(autoKeys ?? undefined, local, 1) *
            item.volume *
            fadeGain(t - item.start, dur, item.fadeIn, item.fadeOut);
        }
        gain.gain.setValueCurveAtTime(mix, mStart - cStart, Math.max(0.02, dur));
      } else {
        ramp(gain, mStart - cStart, dur, item.volume, item.fadeIn, item.fadeOut);
      }
      src.connect(gain);
      gain.connect(off.destination);
      const srcOffset = item.offset + (mStart - item.start);
      src.start(mStart - cStart, Math.max(0, srcOffset), dur);
    }

    // ---- overlays ----
    for (const o of opts.only === "music" ? [] : overlays) {
      const buf = ovAudio.get(o.assetId);
      if (!buf || o.start >= cEnd) continue;
      const oStart = Math.max(o.start, cStart);
      const oEnd = Math.min(o.start + o.duration, cEnd);
      if (oStart >= oEnd) continue;
      const dur = oEnd - oStart;
      const src = off.createBufferSource();
      src.buffer = buf;
      const gain = off.createGain();
      gain.gain.value = o.volume ?? 1;
      src.connect(gain);
      gain.connect(voiceChain.input);
      const srcOffset = o.offset + (oStart - o.start);
      src.start(oStart - cStart, Math.max(0, srcOffset), dur);
    }

    const rendered = await off.startRendering();
    renderedChunks.push(rendered);
  }

  if (onChunk) {
    for (const buf of renderedChunks) {
      if (onChunk) await Promise.resolve(onChunk(buf));
    }
    return null;
  }

  // Concatenate chunks into a single buffer (for renderProjectAudio).
  if (renderedChunks.length === 0) return null;
  if (renderedChunks.length === 1) {
    const single = renderedChunks[0];
    const normalize = opts.normalize ?? useProjectStore.getState().normalizeAudio;
    if (normalize) {
      const channels = Array.from(
        { length: single.numberOfChannels },
        (_, i) => single.getChannelData(i)
      );
      const target = useProjectStore.getState().targetLufs ?? -14;
      const { gain } = normalizeGain(channels, single.sampleRate, target);
      applyGain(channels, gain);
    }
    return single;
  }
  const sampleCount = renderedChunks.reduce((acc, b) => acc + b.length, 0);
  const channels = renderedChunks[0].numberOfChannels;
  const merged = new AudioBuffer({
    length: sampleCount,
    numberOfChannels: channels,
    sampleRate,
  });
  let offset = 0;
  for (const b of renderedChunks) {
    for (let c = 0; c < channels; c++) {
      merged.getChannelData(c).set(b.getChannelData(c), offset);
    }
    offset += b.length;
  }
  const normalize = opts.normalize ?? useProjectStore.getState().normalizeAudio;
  if (normalize) {
    const chans = Array.from(
      { length: merged.numberOfChannels },
      (_, i) => merged.getChannelData(i)
    );
    const target = useProjectStore.getState().targetLufs ?? -14;
    const { gain } = normalizeGain(chans, merged.sampleRate, target);
    applyGain(chans, gain);
  }
  return merged;
}

/** Compute the gain envelope value at absolute time `t` for a ramp that starts
 *  at `absAt` with duration `dur`, initial `volume`, and optional fade in/out. */
function rampValueAt(
  absAt: number,
  dur: number,
  volume: number,
  fadeIn: number,
  fadeOut: number,
  t: number
): number {
  const fi = Math.min(fadeIn, dur / 2);
  const fo = Math.min(fadeOut, dur / 2);
  const absDurEnd = absAt + dur;
  if (t <= absAt) return fi > 0.001 ? 0 : volume;
  if (t >= absDurEnd) return 0;
  if (fi > 0.001 && t < absAt + fi) return volume * ((t - absAt) / fi);
  if (fo > 0.001 && t > absDurEnd - fo)
    return volume * ((absDurEnd - t) / fo);
  return volume;
}

/** Measured loudness of the current mix, for the export dialog. */
export async function measureProjectLoudness(): Promise<number> {
  const buffer = await renderProjectAudio({ normalize: false });
  if (!buffer) return -Infinity;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i)
  );
  return integratedLoudness(channels, buffer.sampleRate);
}

async function drawOverlayLayers(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  rt: OverlayRuntime
) {
  const visible = rt.items
    .filter((o) => t >= o.start && t < o.start + o.duration)
    .sort((a, b) => b.row - a.row);

  for (const o of visible) {
    const r = resolveOverlay(o, t - o.start);
    const fit: FitMode = o.fit ?? "natural";
    const w = r.scale * W;

    // Procedural VFX overlays draw live (same engine as the preview).
    const vfxAsset = rt.assets.get(o.assetId);
    if (vfxAsset?.vfx) {
      const variant = findVfxVariant(vfxAsset.vfx);
      if (variant) {
        const vh =
          fit === "natural" ? w * (vfxAsset.height / vfxAsset.width) : r.scale * H;
        ctx.save();
        ctx.globalAlpha = r.opacity;
        if (o.blend && o.blend !== "normal") {
          ctx.globalCompositeOperation = o.blend as GlobalCompositeOperation;
        }
        ctx.translate((r.x / 100) * W, (r.y / 100) * H);
        ctx.rotate((r.rotation * Math.PI) / 180);
        ctx.translate(-w / 2, -vh / 2);
        drawVfxFrame(
          ctx,
          w,
          vh,
          variant,
          vfxAsset.vfxSeed ?? 1,
          Math.max(0, t - o.start + o.offset),
        );
        ctx.restore();
        continue;
      }
    }

    let source: CanvasImageSource | null = null;
    let ar = 1;
    let srcW = 0;
    let srcH = 0;
    let preFitted = false;

    const img = rt.images.get(o.assetId);
    const vid = rt.videos.get(o.assetId);
    if (img && img.naturalWidth > 0) {
      source = img;
      srcW = img.naturalWidth;
      srcH = img.naturalHeight;
      ar = srcH / srcW;
    } else if (vid && vid.videoWidth > 0) {
      const want = Math.min(
        Math.max(0, o.offset + (t - o.start)),
        Math.max(0, vid.duration - 0.001)
      );
      await seekTo(vid, want);
      ar = vid.videoHeight / vid.videoWidth;
      srcW = vid.videoWidth;
      srcH = vid.videoHeight;
      source = vid;
    }
    if (!source) continue;

    const h = fit === "natural" ? w * ar : r.scale * H;

    if (vid && o.chroma?.enabled && fit !== "natural" && !o.cutout) {
      // Bake the crop / letterbox into the chroma scratch buffer.
      const cap = 960;
      const s = Math.min(1, cap / Math.max(w, h, 1));
      const cw = Math.max(2, Math.round(w * s));
      const ch = Math.max(2, Math.round(h * s));
      const sc = rt.scratch;
      sc.width = cw;
      sc.height = ch;
      const sctx = sc.getContext("2d", { willReadFrequently: true });
      if (sctx) {
        sctx.clearRect(0, 0, cw, ch);
        drawFitted(sctx, vid, srcW, srcH, 0, 0, cw, ch, fit);
        applyChroma(sctx, cw, ch, o.chroma);
        source = sc;
        srcW = cw;
        srcH = ch;
        preFitted = true;
      }
    } else if (vid && o.chroma?.enabled && !o.cutout) {
      const sw = Math.max(2, Math.min(vid.videoWidth, Math.round(w)));
      const sh = Math.max(2, Math.round(sw * ar));
      const sc = rt.scratch;
      sc.width = sw;
      sc.height = sh;
      const sctx = sc.getContext("2d", { willReadFrequently: true });
      if (sctx) {
        sctx.clearRect(0, 0, sw, sh);
        sctx.drawImage(vid, 0, 0, sw, sh);
        applyChroma(sctx, sw, sh, o.chroma);
        source = sc;
        srcW = sw;
        srcH = sh;
        preFitted = true;
      }
    }

    if (o.cutout || o.mask?.enabled) {
      const cap = 640;
      const k = Math.min(1, cap / Math.max(w, h, 1));
      const cw = Math.max(2, Math.round(w * k));
      const ch = Math.max(2, Math.round(h * k));
      const sc = getCutoutScratch(cw, ch);
      const sctx = sc.getContext("2d", { willReadFrequently: true });
      if (sctx) {
        sctx.clearRect(0, 0, cw, ch);
        drawFitted(sctx, source, srcW, srcH, 0, 0, cw, ch, fit);
        if (vid && o.chroma?.enabled) applyChroma(sctx, cw, ch, o.chroma);
        if (o.cutout) {
          const cut = await maskFor(sc, 512);
          applyMask(sctx, cut, cw, ch);
        }
        if (o.mask?.enabled && (o.maskBlur ?? 0) > 0) {
          const blurred = getPortraitScratch(cw, ch, 1);
          const bctx = blurred.getContext("2d");
          if (bctx) {
            bctx.clearRect(0, 0, cw, ch);
            bctx.filter = `blur(${blurRadius(o.maskBlur ?? 0, ch)}px)`;
            bctx.drawImage(sc, 0, 0);
            bctx.filter = "none";
            sctx.save();
            clipShapeMask(sctx, cw, ch, o.mask, t - o.start);
            sctx.drawImage(blurred, 0, 0);
            sctx.restore();
          }
        } else if (o.mask?.enabled) {
          applyShapeMask(sctx, cw, ch, o.mask, t - o.start);
        }
        source = sc;
        preFitted = true;
      }
    }

    ctx.save();
    ctx.globalAlpha = r.opacity;
    if (o.blend && o.blend !== "normal") {
      ctx.globalCompositeOperation = o.blend as GlobalCompositeOperation;
    }
    ctx.translate((r.x / 100) * W, (r.y / 100) * H);
    ctx.rotate((r.rotation * Math.PI) / 180);
    if (preFitted) {
      ctx.drawImage(source, -w / 2, -h / 2, w, h);
    } else {
      drawFitted(ctx, source, srcW, srcH, -w / 2, -h / 2, w, h, fit);
    }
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

let scratchG: HTMLCanvasElement | null = null;

let scratchFx: HTMLCanvasElement | null = null;
function getFxScratch(W: number, H: number) {
  if (!scratchFx) scratchFx = document.createElement("canvas");
  if (scratchFx.width !== W || scratchFx.height !== H) {
    scratchFx.width = W;
    scratchFx.height = H;
  }
  return scratchFx;
}

let scratchC: HTMLCanvasElement | null = null;
function getCutoutScratch(W: number, H: number) {
  if (!scratchC) scratchC = document.createElement("canvas");
  if (scratchC.width !== W || scratchC.height !== H) {
    scratchC.width = W;
    scratchC.height = H;
  }
  return scratchC;
}

const portraitScratch: (HTMLCanvasElement | null)[] = [null, null];
function getPortraitScratch(W: number, H: number, slot: 0 | 1) {
  if (!portraitScratch[slot]) portraitScratch[slot] = document.createElement("canvas");
  const c = portraitScratch[slot]!;
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  return c;
}

function getGradeScratch(W: number, H: number) {
  if (!scratchG) scratchG = document.createElement("canvas");
  if (scratchG.width !== W || scratchG.height !== H) {
    scratchG.width = W;
    scratchG.height = H;
  }
  return scratchG;
}

/** Mutable accumulator for fast-path stats during a single export. */
type FastPathAccum = {
  /** Clip ids that successfully produced at least one fast-path frame. */
  clipIds: Set<string>;
  /** Set to true if any clip fell back to the seek path due to an error. */
  fellBack: boolean;
};

async function drawSegFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  seg: Segment,
  sourceTime: number,
  videos: Map<string, HTMLVideoElement>,
  seqSources: Map<string, SequentialFrameSource> = new Map(),
  eligibleIds: Set<string> = new Set(),
  urlByClip: Map<string, string> = new Map(),
  fastPath: FastPathAccum = { clipIds: new Set(), fellBack: false },
  useSequentialDecode: boolean = false
) {
  // Sequential-decode fast path: draw the mediabunny CanvasSink frame at or
  // before `sourceTime`, decoded once in presentation order instead of
  // seeking the video element to every export frame. Enabled only when
  // useSequentialDecode is true; skipped for reversed, frozen or
  // non-monotonic segments (handled by eligibleIds).
  let source: CanvasImageSource | null = null;
  let sw = 0;
  let sh = 0;
  if (useSequentialDecode && eligibleIds.has(seg.clipId)) {
    let seq: SequentialFrameSource | undefined = seqSources.get(
      seg.clipId
    );
    if (!seq) {
      // Create lazily on first use for this eligible clip.
      const url = urlByClip.get(seg.clipId);
      if (url) {
        const created = await createSequentialDecoder(url);
        if (created) {
          seq = created;
          seqSources.set(seg.clipId, seq);
        }
      }
    }
    if (seq) {
      try {
        // Same source-time mapping as the seek fallback below.
        const seqTime = seqSourceTime(seg, sourceTime);
        const frame = await seq.frameAtOrBefore(seqTime);
        if (frame) {
          fastPath.clipIds.add(seg.clipId);
          const s = Math.min(W / frame.width, H / frame.height);
          source = frame;
          sw = frame.width * s;
          sh = frame.height * s;
        }
      } catch {
        // Any decode/iterator error: drop this source and fall back to the
        // seek path for the rest of the export.
        fastPath.fellBack = true;
        seq.dispose();
        seqSources.delete(seg.clipId);
      }
    }
  }
  if (!source) {
    // Seek-path fallback (existing behaviour, unchanged).
    const v = videos.get(seg.clipId);
    if (!v) return;
    const seekTime = seekSourceTime(seg, sourceTime);
    const target = Math.min(
      Math.max(0, seekTime),
      Math.max(0, v.duration - 0.001)
    );
    await seekTo(v, target);
    const s = Math.min(W / v.videoWidth, H / v.videoHeight);
    source = v;
    sw = v.videoWidth * s;
    sh = v.videoHeight * s;
  }
  const local = Math.max(0, outputLocalAtSource(seg, sourceTime));
  const xf = resolveXf(seg.xf, local);

  if (hasGrade(seg.fx)) {
    const sc = getGradeScratch(W, H);
    const sctx = sc.getContext("2d", { willReadFrequently: true });
    if (sctx) {
      sctx.filter = "none";
      sctx.clearRect(0, 0, W, H);
      sctx.drawImage(source, (W - sw) / 2, (H - sh) / 2, sw, sh);
      applyGradePixels(sctx, W, H, seg.fx);
      source = sc;
      sw = W;
      sh = H;
    }
  }

  const lut = seg.lutId
    ? useLutStore.getState().luts.find((l) => l.id === seg.lutId)
    : undefined;
  if (lut) {
    const mapped = applyLut(
      source,
      Math.round(sw),
      Math.round(sh),
      lut,
      (seg.lutStrength ?? 100) / 100
    );
    if (mapped) source = mapped;
  }

  const pen = seg.pen && seg.pen.length >= 3 ? seg.pen : null;
  if (pen) {
    ctx.save();
    tracePen(ctx, W, H, pen);
    ctx.clip();
  }

  ctx.save();
  ctx.translate(W / 2 + (xf.x / 100) * W, H / 2 + (xf.y / 100) * H);
  ctx.rotate((xf.rotation * Math.PI) / 180);
  const { sx, sy } = xfScale(xf, seg.flipX);
  ctx.scale(sx, sy);
  ctx.filter = fxToCss(seg.fx, H);
  ctx.drawImage(source, -sw / 2, -sh / 2, sw, sh);
  ctx.restore();
  if (pen) ctx.restore();
  ctx.filter = "none";

  // Export parity: WebGL effects applied to this segment frame, same as preview.
  if (hasWebglFx(seg.fx)) {
    const fx = getFxScratch(W, H);
    const fxCtx = fx.getContext("2d", { willReadFrequently: true });
    if (fxCtx) {
      fxCtx.clearRect(0, 0, W, H);
      fxCtx.drawImage(ctx.canvas, 0, 0);
      let src: TexImageSource = fx;
      const effects: [string, number][] = [
        ["glitch", seg.fx.glitch ?? 0],
        ["rgb-split", seg.fx.rgbSplit ?? 0],
        ["vhs", seg.fx.vhs ?? 0],
        ["film-grain", seg.fx.filmGrain ?? 0],
        ["pixelate", seg.fx.pixelate ?? 0],
        ["mirror", seg.fx.mirror ?? 0],
        ["zoom-punch", seg.fx.zoomPunch ?? 0],
        ["shake", seg.fx.shake ?? 0],
        ["light-leak", seg.fx.lightLeak ?? 0],
        ["vignette", seg.fx.vignette ?? 0],
        ["blur-zoom", seg.fx.blurZoom ?? 0],
      ];
      for (const [kind, intensity] of effects) {
        if ((intensity as number) <= 0) continue;
        const out = renderWebglFx(
          src,
          kind as Parameters<typeof renderWebglFx>[1],
          intensity as number,
          W,
          H,
          sourceTime
        );
        if (out) {
          fxCtx.clearRect(0, 0, W, H);
          fxCtx.drawImage(out, 0, 0);
          src = out;
        }
      }
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(fx, 0, 0);
    }
  }

  drawVignette(ctx, W, H, seg.fx);
}
/**
 * Draws one clip including AI cutout and shape masks. Used for the normal
 * timeline path and for both sides of a transition, so masking keeps working
 * while clips cross-fade.
 */
async function drawSegComposited(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  seg: Segment,
  sourceTime: number,
  videos: Map<string, HTMLVideoElement>,
  seqSources: Map<string, SequentialFrameSource> = new Map(),
  eligibleIds: Set<string> = new Set(),
  urlByClip: Map<string, string> = new Map(),
  fastPath: FastPathAccum = { clipIds: new Set(), fellBack: false },
  useSequentialDecode: boolean = false
) {
  const portrait = seg.portraitBlur ?? 0;
  const rotoCfg = rotoActive(seg.roto) ? (seg.roto ?? null) : null;
  const privacy = (seg.maskBlur ?? 0) > 0 && !!seg.mask?.enabled;
  // Tracked erase (v2): polygon position at this frame's segment-local
  // time; falls back to the static polygon when there are no keys.
  const erasePts =
    erasePolygonAt(seg.eraseKeys, seg.erase, outputLocalAtSource(seg, sourceTime)) ??
    null;
  if (!seg.cutout && !seg.mask?.enabled && portrait <= 0 && !rotoCfg) {
    await drawSegFrame(
      ctx,
      W,
      H,
      seg,
      sourceTime,
      videos,
      seqSources,
      eligibleIds,
      urlByClip,
      fastPath,
      useSequentialDecode
    );
    if (erasePts) applyErase(ctx, W, H, erasePts);
    return;
  }
  const sc = getCutoutScratch(W, H);
  const sctx = sc.getContext("2d", { willReadFrequently: true });
  if (!sctx) {
    await drawSegFrame(
      ctx,
      W,
      H,
      seg,
      sourceTime,
      videos,
      seqSources,
      eligibleIds,
      urlByClip,
      fastPath,
      useSequentialDecode
    );
    if (erasePts) applyErase(ctx, W, H, erasePts);
    return;
  }
  sctx.clearRect(0, 0, W, H);
  await drawSegFrame(
    sctx,
    W,
    H,
    seg,
    sourceTime,
    videos,
    seqSources,
    eligibleIds,
    urlByClip,
    fastPath,
    useSequentialDecode
  );
  // Magic erase cleans the raw frame before cutout/portrait/mask work.
  if (erasePts) applyErase(sctx, W, H, erasePts);
  if (seg.cutout || portrait > 0 || rotoCfg) {
    const rawMask = await maskFor(sc, 512);
    // Roto Brush: bake the painted stroke corrections into the AI mask.
    const maskLocal = Math.max(0, outputLocalAtSource(seg, sourceTime));
    const mask = rotoCfg
      ? (rotoMaskCanvas(rawMask, rotoCfg, maskLocal) ?? rawMask)
      : rawMask;
    const blurComposite = (strength: number) => {
      // Blurred background, sharp subject composited on top.
      const radius = blurRadius(strength, H);
      const blurred = getPortraitScratch(W, H, 0);
      const bctx = blurred.getContext("2d");
      const subject = getPortraitScratch(W, H, 1);
      const xctx = subject.getContext("2d");
      if (bctx && xctx) {
        bctx.clearRect(0, 0, W, H);
        bctx.filter = `blur(${radius}px)`;
        bctx.drawImage(sc, 0, 0);
        bctx.filter = "none";
        xctx.clearRect(0, 0, W, H);
        xctx.drawImage(sc, 0, 0);
        applyMask(xctx, mask, W, H);
        sctx.clearRect(0, 0, W, H);
        sctx.drawImage(blurred, 0, 0);
        sctx.drawImage(subject, 0, 0);
      }
    };
    if (rotoCfg && rotoCfg.mode === "remove") {
      applyMask(sctx, mask, W, H);
    } else if (rotoCfg && rotoCfg.mode === "blur" && rotoCfg.blur > 0) {
      blurComposite(rotoCfg.blur);
    } else if (
      rotoCfg &&
      (rotoCfg.mode === "color" || rotoCfg.mode === "image")
    ) {
      const subject = getPortraitScratch(W, H, 1);
      const xctx = subject.getContext("2d");
      if (xctx) {
        xctx.clearRect(0, 0, W, H);
        xctx.drawImage(sc, 0, 0);
        applyMask(xctx, mask, W, H);
        sctx.clearRect(0, 0, W, H);
        if (rotoCfg.mode === "color") {
          sctx.fillStyle = rotoCfg.color;
          sctx.fillRect(0, 0, W, H);
        } else {
          const bg = rotoCfg.bgImage
            ? await getRotoBgImage(rotoCfg.bgImage)
            : null;
          if (bg) {
            drawFitted(sctx, bg, bg.naturalWidth || 2, bg.naturalHeight || 2, 0, 0, W, H, "cover");
          } else {
            sctx.fillStyle = rotoCfg.color;
            sctx.fillRect(0, 0, W, H);
          }
        }
        sctx.drawImage(subject, 0, 0);
      }
    } else if (seg.cutout) {
      applyMask(sctx, mask, W, H);
    } else {
      blurComposite(portrait);
    }
  }
  const local = Math.max(0, outputLocalAtSource(seg, sourceTime));
  if (privacy && seg.mask) {
    // Privacy blur: the shape selects what to hide, the rest stays sharp.
    const blurred = getPortraitScratch(W, H, 0);
    const bctx = blurred.getContext("2d");
    if (bctx) {
      bctx.clearRect(0, 0, W, H);
      bctx.filter = `blur(${blurRadius(seg.maskBlur ?? 0, H)}px)`;
      bctx.drawImage(sc, 0, 0);
      bctx.filter = "none";
      sctx.save();
      clipShapeMask(sctx, W, H, seg.mask, local);
      sctx.drawImage(blurred, 0, 0);
      sctx.restore();
    }
  } else if (seg.mask?.enabled) {
    applyShapeMask(sctx, W, H, seg.mask, local);
  }
  // Tracked face blur: pixelated patch following the detected face.
  if (seg.blurTrack?.length) {
    drawBlurPatch(
      sctx,
      W,
      H,
      seg.blurTrack,
      Math.max(0, Math.min(seg.end - seg.start, sourceTime - seg.start)),
    );
  }
  ctx.drawImage(sc, 0, 0);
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
  adjustments?: Adjustment[],
  seqSources: Map<string, SequentialFrameSource> = new Map(),
  eligibleIds: Set<string> = new Set(),
  urlByClip: Map<string, string> = new Map(),
  fastPath: FastPathAccum = { clipIds: new Set(), fellBack: false },
  useSequentialDecode: boolean = false
) {
  const bg = useProjectStore.getState();
  ctx.fillStyle = bg.bgKind === "colour" ? bg.bgColor : "#000";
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
        c2.globalAlpha = segOpacity(timeline[which.index]);
        await drawSegComposited(
          c2,
          W,
          H,
          timeline[which.index],
          which.time,
          videos,
          seqSources,
          eligibleIds,
          urlByClip,
          fastPath,
          useSequentialDecode
        );
        c2.globalAlpha = 1;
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
        case "zoom-out": {
          const kb = 1.2 - p * 0.2;
          ctx.drawImage(cb, (W - W * kb) / 2, (H - H * kb) / 2, W * kb, H * kb);
          const ka = 1 - p * 0.25;
          ctx.globalAlpha = 1 - p;
          ctx.drawImage(ca, (W - W * ka) / 2, (H - H * ka) / 2, W * ka, H * ka);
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
        case "slide-up":
          ctx.drawImage(ca, 0, -p * H);
          ctx.drawImage(cb, 0, (1 - p) * H);
          break;
        case "slide-down":
          ctx.drawImage(ca, 0, p * H);
          ctx.drawImage(cb, 0, -(1 - p) * H);
          break;
      }
    }
  } else {
    const loc = locate(timeline, t);
    if (loc) {
      const seg = timeline[loc.index];
      const sourceTime = sourceTimeAt(seg, loc.offset);
      ctx.save();
      ctx.globalAlpha = segOpacity(seg);
      await drawSegComposited(
        ctx,
        W,
        H,
        seg,
        sourceTime,
        videos,
        seqSources,
        eligibleIds,
        urlByClip,
        fastPath,
        useSequentialDecode
      );
      ctx.restore();
    }
  }

  // Adjustment layers grade the composed video, under overlays and text.
  const adjLayer = activeAt(
    adjustments ?? useEditorStore.getState().adjustments,
    t
  );
  if (adjLayer && adjustmentActive(adjLayer.fx)) {
    const sc = getGradeScratch(W, H);
    const sctx = sc.getContext("2d", { willReadFrequently: true });
    if (sctx) {
      sctx.clearRect(0, 0, W, H);
      sctx.drawImage(ctx.canvas, 0, 0);
      applyGradePixels(sctx, W, H, adjLayer.fx);
      ctx.save();
      ctx.filter = fxToCss(adjLayer.fx, H);
      ctx.drawImage(sc, 0, 0);
      ctx.restore();
      ctx.filter = "none";
      drawVignette(ctx, W, H, adjLayer.fx);
    }
  }

  await drawOverlayLayers(ctx, W, H, t, rt);
  for (const tx of texts) {
    if (t >= tx.start && t < tx.start + tx.duration) drawAnimatedText(ctx, tx, W, H, t);
  }

  // Export parity: beauty applied to the composed frame, same as preview.
  // Skips silently if the face model is not loaded (consent not given or
  // model file missing) — the UI notice already covers this.
  const beauty = bg.beauty;
  if (
    beauty.skinSmooth > 0 ||
    beauty.brighten > 0 ||
    beauty.teethWhiten > 0
  ) {
    applyBeauty(ctx.canvas, W, H, beauty);
  }
}

/** Dev-only benchmarking flag. Flip to `true` locally to time export phases. */
const __EXPORT_BENCH__ = false;

/** Times an async step and logs the result when `__EXPORT_BENCH__` is on. */
async function bench<T>(label: string, task: () => Promise<T>): Promise<T> {
  if (!__EXPORT_BENCH__) return task();
  console.time(label);
  try {
    return await task();
  } finally {
    console.timeEnd(label);
  }
}

/** Adapts a byte sink (e.g. from `showSaveFilePicker`) into the chunk stream
 *  that mediabunny's `StreamTarget` expects, writing sequentially (no RAM buffer). */
function toChunkWritable(
  sink: WritableStream<Uint8Array>
): WritableStream<StreamTargetChunk> {
  const writer = sink.getWriter();
  return new WritableStream<StreamTargetChunk>({
    write(chunk: StreamTargetChunk) {
      return writer.write(chunk.data);
    },
    close() {
      return writer.close();
    },
    abort(err?: unknown) {
      return writer.abort(err);
    },
  });
}

/**
 * Picks an audio codec for the given container format based on what the
 * browser reports it can encode. Pure and side-effect free so it can be
 * unit-tested without a browser.
 *
 * MP4: tries "aac", falls back to "opus".
 * WebM: tries "opus", falls back to "vorbis".
 *
 * Returns `{ codec: null, hasAudio: false }` when no candidate is supported,
 * in which case the export still proceeds but the output has no audio track.
 */
export function pickAudioCodec(
  format: "mp4" | "webm",
  supports: Record<string, boolean>
): { codec: string | null; hasAudio: boolean } {
  const candidates = format === "mp4" ? ["aac", "opus"] : ["opus", "vorbis"];
  for (const codec of candidates) {
    if (supports[codec]) return { codec, hasAudio: true };
  }
  return { codec: null, hasAudio: false };
}

export async function exportProject(opts: ExportOptions): Promise<{
  blob: Blob | null;
  fastPath: FastPathStats;
  /** Set when no audio codec could be encoded; the UI should warn the user. */
  audioWarning?: string;
}> {
  // Refuse to render black frames: lost media must be relinked first.
  const st0 = useEditorStore.getState();
  const lost = offlineClips(st0.timeline, st0.clips);
  const lostAudio = offlineAudio(st0.audio, st0.audioClips);
  if (lost.length || lostAudio.length) {
    const names = [...lost, ...lostAudio].slice(0, 2).join(", ");
    const count = lost.length + lostAudio.length;
    throw new Error(
      `Relink ${count} lost file${count === 1 ? "" : "s"} first (${names}). Open Project check in the media panel.`
    );
  }
  if (typeof VideoEncoder === "undefined") {
    throw new Error(
      "Export needs WebCodecs, which this browser or Android version does not have. Please update Chrome or Android System WebView."
    );
  }
  const stored = useEditorStore.getState();
  const { clips, audioClips, overlayAssets } = stored;
  let { timeline, texts, audio, overlays } = stored;
  let adjustments = stored.adjustments;
  let total = totalDuration(timeline);
  if (timeline.length === 0 || total <= 0) {
    throw new Error("The timeline is empty. Import a video first.");
  }

  const range = cleanRange(opts.range, total);
  if (range) {
    const sliced = sliceProject(
      { timeline, texts, audio, overlays, adjustments, total },
      range
    );
    if (sliced.timeline.length === 0) {
      throw new Error("That range has no video in it.");
    }
    timeline = sliced.timeline;
    texts = sliced.texts;
    audio = sliced.audio;
    overlays = sliced.overlays;
    adjustments = sliced.adjustments;
    total = sliced.duration;
  }

  const mb = await import("mediabunny");
  const videos = new Map<string, HTMLVideoElement>();
  const urlByClip = new Map<string, string>();
  // Sequential-decode fast path: mediabunny Input + CanvasSink per clip,
  // created lazily (only for eligible clips) with the HTMLVideoElement seek
  // path preserved as the fallback. Enabled only when opts.useSequentialDecode
  // is true; reversed, frozen and repeated clips are never eligible.
  const seqSources = new Map<string, SequentialFrameSource>();
  const fastPathClipIds = new Set<string>();
  const fastPathFellBack = false;
  const eligibleIds = opts.useSequentialDecode
    ? new Set(eligibleSequentialClipIds(timeline))
    : new Set<string>();
  const rt: OverlayRuntime = {
    items: overlays,
    images: new Map(),
    videos: new Map(),
    assets: new Map(overlayAssets.map((a) => [a.id, a])),
    scratch: document.createElement("canvas"),
  };

  try {
    // Ensure bundled Telugu / Devanagari fonts are loaded before any canvas
    // text is measured or drawn, so captions never fall back to the wrong glyph set.
    await loadTextFonts();
    opts.onProgress(0, 1, "Preparing videos");
    for (const id of new Set(timeline.map((s) => s.clipId))) {
      const clip = clips.find((c) => c.id === id);
      if (!clip) continue;
      urlByClip.set(id, clip.url);
      videos.set(id, await loadVideo(clip.url));
    }
    for (const o of overlays) {
      if (rt.images.has(o.assetId) || rt.videos.has(o.assetId)) continue;
      const a = overlayAssets.find((x) => x.id === o.assetId);
      if (!a) continue;
      if (a.kind === "image" && !a.vfx) rt.images.set(a.id, await loadImage(a.url));
      else rt.videos.set(a.id, await loadVideo(a.url));
    }

    const first = videos.get(timeline[0].clipId);
    if (!first) throw new Error("Clip not found");

    const srcW = first.videoWidth;
    const srcH = first.videoHeight;
    const scale = Math.min(1, opts.shortSide / Math.min(srcW, srcH));
    const aspect = useProjectStore.getState().aspect;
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

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create the canvas");

    const webm = opts.format === "webm";
    opts.onProgress(0, 1, "Checking encoders");
    let videoCodec: "avc" | "vp9" | "vp8" = webm ? "vp9" : "avc";
    let codecOk = await mb.canEncodeVideo(videoCodec, {
      width: W,
      height: H,
      frameRate: opts.fps,
    });
    if (!codecOk) {
      const fallback = webm ? "vp8" : "vp9";
      codecOk = await mb.canEncodeVideo(fallback, {
        width: W,
        height: H,
        frameRate: opts.fps,
      });
      if (codecOk) videoCodec = fallback;
    }
    if (!codecOk) {
      throw new Error(
        "This browser cannot encode that video format. Try MP4 on Chrome or Edge."
      );
    }

    const streamed = Boolean(opts.outputStream);
    const output = new mb.Output({
      format: webm
        ? new mb.WebMOutputFormat()
        : new mb.Mp4OutputFormat(),
      target: streamed
        ? new mb.StreamTarget(toChunkWritable(opts.outputStream!))
        : new mb.BufferTarget(),
    });
    const videoSource = new mb.CanvasSource(canvas, {
      codec: videoCodec,
      ...(opts.bitrate && opts.bitrate > 100_000
        ? { bitrate: opts.bitrate }
        : { quality: mb.QUALITY_HIGH }),
    });
    output.addVideoTrack(videoSource);

    // Create the audio sink before mixing so chunks can be fed as they render.
    let audioSource: AudioBufferSource | null = null;
    let audioWarning: string | undefined;
    const audioSupports: Record<string, boolean> = {};
    for (const c of ["aac", "opus", "vorbis"]) {
      audioSupports[c] = await mb.canEncodeAudio(c as AudioCodec);
    }
    const { codec: chosenAudioCodec, hasAudio } = pickAudioCodec(
      webm ? "webm" : "mp4",
      audioSupports
    );
    if (hasAudio && chosenAudioCodec) {
      audioSource = new mb.AudioBufferSource({
        codec: chosenAudioCodec as AudioCodec,
        quality: mb.QUALITY_HIGH,
      });
      output.addAudioTrack(audioSource);
    } else {
      audioWarning =
        "Audio could not be encoded on this browser. The file has no sound.";
    }

    await output.start();

    opts.onProgress(0, 1, "Mixing audio");
    if (audioSource) {
      // Chunked mode: feed each rendered chunk to the sink and release it.
      await bench("Mixing audio", () =>
        renderAudio(
          timeline,
          urlByClip,
          total,
          audio,
          audioClips,
          overlays,
          overlayAssets,
          {
            shift: range?.start ?? 0,
            chunkSize: DEFAULT_CHUNK_SECONDS,
            onChunk: async (buf) => {
              if (audioSource) await audioSource.add(buf);
            },
          }
        )
      );
    }

    const fastPath: FastPathAccum = {
      clipIds: fastPathClipIds,
      fellBack: fastPathFellBack,
    };

    const frames = Math.max(1, Math.round(total * opts.fps));
    for (let i = 0; i < frames; i++) {
      while (!opts.isCancelled() && opts.isPaused?.()) {
        await new Promise((r) => setTimeout(r, 120));
      }
      if (opts.isCancelled()) {
        await output.cancel();
        return { blob: null, fastPath: { used: 0, total: 0, fellBack: false } };
      }
      const t = Math.min(i / opts.fps, total - 0.001);
      await renderFrame(
        ctx,
        W,
        H,
        t,
        timeline,
        videos,
        texts,
        rt,
        adjustments,
        seqSources,
        eligibleIds,
        urlByClip,
        fastPath,
        opts.useSequentialDecode
      );
      await videoSource.add(i / opts.fps, 1 / opts.fps);
      if (i % 3 === 0 || i === frames - 1) {
        opts.onProgress(i + 1, frames, "Rendering frames");
      }
    }

    videoSource.close();
    audioSource?.close();
    await bench("Finalize", () => output.finalize());

    if (streamed) {
      // Written sequentially to the caller's stream: nothing held in RAM.
      return {
        blob: null,
        fastPath: {
          used: fastPath.clipIds.size,
          total: eligibleIds.size,
          fellBack: fastPath.fellBack,
        },
        ...(audioWarning ? { audioWarning } : {}),
      };
    }
    const buffer = (output.target as BufferTarget).buffer;
    if (!buffer) throw new Error("Could not create the export file");
    return {
      blob: new Blob([buffer], { type: webm ? "video/webm" : "video/mp4" }),
      fastPath: {
        used: fastPath.clipIds.size,
        total: eligibleIds.size,
        fellBack: fastPath.fellBack,
      },
      ...(audioWarning ? { audioWarning } : {}),
    };
  } finally {
    videos.forEach(release);
    rt.videos.forEach(release);
    seqSources.forEach((s) => s.dispose());
  }
}

export type GifOptions = {
  /** Target width in pixels; height follows the project aspect. */
  width: number;
  fps: number;
  /** Only this portion of the timeline, in seconds. */
  range?: Range | null;
  onProgress: (done: number, total: number, phase: string) => void;
  isCancelled?: () => boolean;
  isPaused?: () => boolean;
};

/**
 * Renders the timeline to an animated GIF on the device. GIF has no audio and a
 * 3-3-2 palette, so the frame count is capped to keep memory sane.
 */
export async function exportGif(opts: GifOptions): Promise<Blob | null> {
  const stored = useEditorStore.getState();
  const { clips, overlayAssets, adjustments } = stored;
  let { timeline, texts, overlays } = stored;
  let total = totalDuration(timeline);
  if (timeline.length === 0 || total <= 0) {
    throw new Error("The timeline is empty. Import a video first.");
  }
  const range = cleanRange(opts.range, total);
  if (range) {
    const sliced = sliceProject(
      { timeline, texts, audio: stored.audio, overlays, adjustments, total },
      range
    );
    if (sliced.timeline.length === 0) {
      throw new Error("That range has no video in it.");
    }
    timeline = sliced.timeline;
    texts = sliced.texts;
    overlays = sliced.overlays;
    total = sliced.duration;
  }

  const videos = new Map<string, HTMLVideoElement>();
  const rt: OverlayRuntime = {
    items: overlays,
    images: new Map(),
    videos: new Map(),
    assets: new Map(overlayAssets.map((a) => [a.id, a])),
    scratch: document.createElement("canvas"),
  };

  try {
    opts.onProgress(0, 1, "Preparing videos");
    for (const id of new Set(timeline.map((s) => s.clipId))) {
      const clip = clips.find((c) => c.id === id);
      if (!clip) continue;
      videos.set(id, await loadVideo(clip.url));
    }
    for (const o of overlays) {
      if (rt.images.has(o.assetId) || rt.videos.has(o.assetId)) continue;
      const a = overlayAssets.find((x) => x.id === o.assetId);
      if (!a) continue;
      if (a.kind === "image" && !a.vfx) rt.images.set(a.id, await loadImage(a.url));
      else rt.videos.set(a.id, await loadVideo(a.url));
    }

    const first = videos.get(timeline[0].clipId);
    if (!first) throw new Error("Clip not found");
    const aspect = useProjectStore.getState().aspect;
    const ratio = resolveRatio(aspect, {
      width: first.videoWidth,
      height: first.videoHeight,
    });
    const W = Math.max(16, Math.round(Math.min(opts.width, first.videoWidth) / 2) * 2);
    const H = Math.max(16, Math.round(W / ratio / 2) * 2);

    // 3-3-2 GIFs get big fast: cap at 400 frames and thin the frame rate.
    const maxFrames = 400;
    const fps = Math.max(4, Math.min(opts.fps, maxFrames / Math.max(0.2, total)));
    const frames = Math.max(1, Math.round(total * fps));

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Could not create the canvas");

    const list: { indices: Uint8Array; delayCs: number }[] = [];
    for (let i = 0; i < frames; i++) {
      while (!opts.isCancelled?.() && opts.isPaused?.()) {
        await new Promise((r) => setTimeout(r, 120));
      }
      if (opts.isCancelled?.()) return null;
      const t = Math.min(i / fps, total - 0.001);
      await renderFrame(ctx, W, H, t, timeline, videos, texts, rt, adjustments);
      const img = ctx.getImageData(0, 0, W, H);
      list.push({
        indices: quantizeFrame(img.data, W * H),
        delayCs: Math.round(100 / fps),
      });
      if (i % 3 === 0 || i === frames - 1) {
        opts.onProgress(i + 1, frames, "Rendering GIF frames");
      }
    }
    opts.onProgress(frames, frames, "Encoding GIF");
    return encodeGif(list, W, H);
  } finally {
    videos.forEach(release);
    rt.videos.forEach(release);
  }
}
