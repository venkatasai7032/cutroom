import type { AudioBufferSource } from "mediabunny";
import {
  useEditorStore,
  type Segment,
  type TextOverlay,
  type OverlayItem,
  type AudioItem,
  type AudioClip,
} from "../store/editorStore";
import { locate, totalDuration } from "../lib/timeline";
import { resolveRatio } from "../lib/aspect";
import { fxToCss } from "../lib/fx";
import { useProjectStore } from "../store/projectStore";

export type ExportOptions = {
  shortSide: number;
  fps: number;
  onProgress: (done: number, total: number, phase: string) => void;
  isCancelled: () => boolean;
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

function seekTo(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2) {
      resolve();
      return;
    }
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.currentTime = t;
  });
}

async function renderAudio(
  timeline: Segment[],
  urlByClip: Map<string, string>,
  total: number,
  audio: AudioItem[],
  audioClips: AudioClip[]
): Promise<AudioBuffer | null> {
  const sampleRate = 48000;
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
  for (const [id, url] of urlByClip) {
    const b = await decode(url);
    if (b) decoded.set(id, b);
  }
  const music = new Map<string, AudioBuffer>();
  for (const item of audio) {
    if (music.has(item.audioId)) continue;
    const clip = audioClips.find((c) => c.id === item.audioId);
    if (!clip) continue;
    const b = await decode(clip.url);
    if (b) music.set(item.audioId, b);
  }
  await ctx.close();
  if (decoded.size === 0 && music.size === 0) return null;

  const off = new OfflineAudioContext(
    2,
    Math.ceil(total * sampleRate),
    sampleRate
  );
  let at = 0;
  for (const seg of timeline) {
    const dur = seg.end - seg.start;
    const buf = decoded.get(seg.clipId);
    if (buf) {
      const src = off.createBufferSource();
      src.buffer = buf;
      const gain = off.createGain();
      gain.gain.value = seg.volume;
      src.playbackRate.value = seg.speed ?? 1;
      src.connect(gain);
      gain.connect(off.destination);
      src.start(at, seg.start, dur);
    }
    at += dur / (seg.speed ?? 1);
  }
  for (const item of audio) {
    const buf = music.get(item.audioId);
    if (!buf || item.start >= total) continue;
    const dur = Math.min(item.duration, total - item.start);
    const src = off.createBufferSource();
    src.buffer = buf;
    const gain = off.createGain();
    gain.gain.value = item.volume;
    src.connect(gain);
    gain.connect(off.destination);
    src.start(item.start, item.offset, dur);
  }
  return off.startRendering();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number
): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const test = line ? line + " " + word : word;
      if (line && ctx.measureText(test).width > maxW) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  tx: TextOverlay,
  W: number,
  H: number
) {
  const px = (H * tx.size) / 100;
  ctx.font = `${tx.bold ? 700 : 400} ${px}px ${tx.font}`;
  ctx.fillStyle = tx.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = Math.max(2, H * 0.008);
  ctx.shadowOffsetY = Math.max(1, H * 0.003);
  const lines = wrapLines(ctx, tx.text, W * 0.95);
  const lh = px * 1.25;
  const top = (tx.y / 100) * H - ((lines.length - 1) * lh) / 2;
  lines.forEach((ln, i) => {
    ctx.fillText(ln, (tx.x / 100) * W, top + i * lh);
  });
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

async function renderFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  timeline: Segment[],
  videos: Map<string, HTMLVideoElement>,
  texts: TextOverlay[]
) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  const loc = locate(timeline, t);
  if (loc) {
    const seg = timeline[loc.index];
    const v = videos.get(seg.clipId);
    if (v) {
      const target = Math.min(
        Math.max(0, seg.start + loc.offset * (seg.speed ?? 1)),
        Math.max(0, v.duration - 0.001)
      );
      await seekTo(v, target);
      const s = Math.min(W / v.videoWidth, H / v.videoHeight);
      const dw = v.videoWidth * s;
      const dh = v.videoHeight * s;
      ctx.filter = fxToCss(seg.fx, H);
      ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.filter = "none";
    }
  }
  drawOverlayLayers(ctx, W, H, t);
  for (const tx of texts) {
    if (t >= tx.start && t < tx.start + tx.duration) drawText(ctx, tx, W, H);
  }
}

type OverlayRuntime = {
  items: OverlayItem[];
  images: Map<string, HTMLImageElement>;
};
let overlayRuntime: OverlayRuntime | null = null;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load an overlay image"));
    img.src = url;
  });
}

function drawOverlayLayers(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number
) {
  const rt = overlayRuntime;
  if (!rt) return;
  const visible = rt.items
    .filter((o) => t >= o.start && t < o.start + o.duration)
    .sort((a, b) => b.row - a.row);
  for (const o of visible) {
    const img = rt.images.get(o.assetId);
    if (!img || img.naturalWidth === 0) continue;
    const w = o.scale * W;
    const h = w * (img.naturalHeight / img.naturalWidth);
    ctx.save();
    ctx.globalAlpha = o.opacity;
    ctx.translate((o.x / 100) * W, (o.y / 100) * H);
    ctx.rotate((o.rotation * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

export async function exportProject(opts: ExportOptions): Promise<Blob | null> {
  if (typeof VideoEncoder === "undefined") {
    throw new Error(
      "Export is not supported in this browser. Please use Chrome or Edge."
    );
  }
  const { timeline, clips, texts, audio, audioClips } = useEditorStore.getState();
  const total = totalDuration(timeline);
  if (timeline.length === 0 || total <= 0) {
    throw new Error("The timeline is empty. Import a video first.");
  }

  const mb = await import("mediabunny");

  const stNow = useEditorStore.getState();
  const overlayImages = new Map<string, HTMLImageElement>();
  for (const o of stNow.overlays) {
    if (overlayImages.has(o.assetId)) continue;
    const a = stNow.overlayAssets.find((x) => x.id === o.assetId);
    if (a && a.kind === "image") {
      overlayImages.set(o.assetId, await loadImage(a.url));
    }
  }
  overlayRuntime = { items: stNow.overlays, images: overlayImages };
  const videos = new Map<string, HTMLVideoElement>();
  const urlByClip = new Map<string, string>();

  try {
    opts.onProgress(0, 1, "Preparing videos");
    for (const id of new Set(timeline.map((s) => s.clipId))) {
      const clip = clips.find((c) => c.id === id);
      if (!clip) continue;
      urlByClip.set(id, clip.url);
      videos.set(id, await loadVideo(clip.url));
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

    opts.onProgress(0, 1, "Mixing audio");
    const audioBuffer = await renderAudio(timeline, urlByClip, total, audio, audioClips);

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
      await renderFrame(ctx, W, H, t, timeline, videos, texts);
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
  } finally {
    overlayRuntime = null;
    videos.forEach((v) => {
      v.removeAttribute("src");
      v.load();
    });
  }
}