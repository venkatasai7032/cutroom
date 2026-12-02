"use client";

import { useEditorStore, type XfKey } from "../store/editorStore";
import { segDur, seekSourceTime, sourceTimeAt } from "../lib/timeline";
import {
  corrections,
  cumulative,
  estimateShift,
  keysFromCorrections,
  maxShiftOf,
  smoothPath,
  type Shift,
} from "../lib/stabilize";

const ANALYSIS_WIDTH = 96;

function loadVideo(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "auto";
    v.muted = true;
    v.playsInline = true;
    v.src = url;
    v.onloadeddata = () => resolve(v);
    v.onerror = () => reject(new Error("Could not open that clip"));
  });
}

function seek(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    const target = Math.max(0, Math.min(t, Math.max(0, v.duration - 0.03)));
    if (Math.abs(v.currentTime - target) < 0.005) {
      resolve();
      return;
    }
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.currentTime = target;
  });
}

async function grayFrame(
  v: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  at: number,
  W: number,
  H: number
): Promise<Float32Array> {
  await seek(v, at);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return new Float32Array(W * H);
  ctx.drawImage(v, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;
  const out = new Float32Array(W * H);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  return out;
}

export type StabilizeResult = { samples: number; maxShift: number };

/**
 * Estimates camera shake on a clip and bakes the opposite motion into transform
 * keyframes. Approximate but fast, and entirely on the device.
 */
export async function stabilizeSegment(
  segId: string,
  opts: { smoothness?: number; onStatus?: (msg: string, progress?: number) => void } = {}
): Promise<StabilizeResult> {
  const st = useEditorStore.getState();
  const seg = st.timeline.find((x) => x.id === segId);
  if (!seg) throw new Error("Select a clip first");
  const clip = st.clips.find((c) => c.id === seg.clipId);
  if (!clip) throw new Error("This clip has no source video");

  const outDur = segDur(seg);
  if (outDur < 0.25) throw new Error("That clip is too short to stabilise");

  const samples = Math.max(8, Math.min(120, Math.ceil(outDur * 8)));

  opts.onStatus?.("Reading frames", 0);
  const video = await loadVideo(clip.url);
  const ratio = video.videoHeight / Math.max(1, video.videoWidth);
  const W = ANALYSIS_WIDTH;
  const H = Math.max(16, Math.round(W * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;

  try {
    const frames: Float32Array[] = [];
    for (let i = 0; i < samples; i++) {
      const local = (i / Math.max(1, samples - 1)) * outDur;
      const src = seekSourceTime(seg, sourceTimeAt(seg, local));
      frames.push(await grayFrame(video, canvas, src, W, H));
      opts.onStatus?.("Analysing motion", (i + 1) / samples);
    }

    const shifts: Shift[] = [];
    for (let i = 1; i < frames.length; i++) {
      shifts.push(estimateShift(frames[i - 1], frames[i], W, H, 6));
    }
    const path = cumulative([{ dx: 0, dy: 0 }, ...shifts]);
    const window = Math.max(3, Math.round(opts.smoothness ?? 9));
    const smooth = smoothPath(path, window);
    const corr = corrections(path, smooth);

    const times = path.map((_, i) => (i / Math.max(1, path.length - 1)) * outDur);
    const base = seg.xf;
    const keys: XfKey[] = keysFromCorrections(corr, times, W, H, {
      baseRotation: base?.rotation ?? 0,
    });

    useEditorStore.getState().beginEdit();
    useEditorStore.getState().setXfKeys(seg.id, keys);
    return { samples, maxShift: maxShiftOf(corr) };
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}
