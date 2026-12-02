"use client";

import { useEditorStore } from "../store/editorStore";
import { outputLocalAtSource, segDur } from "../lib/timeline";
import { pickSceneCuts } from "../lib/scenes";

function loadVideo(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.src = url;
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.crossOrigin = "anonymous";
    v.onloadedmetadata = () => resolve(v);
    v.onerror = () => reject(new Error("Could not read this video."));
  });
}

function seekTo(v: HTMLVideoElement, t: number) {
  const target = Math.max(0, Math.min(t, Math.max(0, (v.duration || 0) - 0.02)));
  if (Math.abs(v.currentTime - target) < 0.005) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.currentTime = target;
  });
}

/**
 * Detects shot changes on the whole timeline by comparing downscaled frames.
 * Returns output times. Purely local, no model download.
 */
export async function detectTimelineScenes(opts: {
  sensitivity?: number;
  onProgress?: (done: number, total: number) => void;
}): Promise<number[]> {
  const { timeline, clips } = useEditorStore.getState();
  if (timeline.length === 0) return [];

  const W = 64;
  const H = 36;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  const videos = new Map<string, HTMLVideoElement>();
  const results: number[] = [];
  let outStart = 0;
  const totalSegs = timeline.length;

  try {
    for (let si = 0; si < timeline.length; si++) {
      const seg = timeline[si];
      const clip = clips.find((c) => c.id === seg.clipId);
      if (!clip) {
        outStart += segDur(seg);
        continue;
      }
      let v = videos.get(clip.id);
      if (!v) {
        try {
          v = await loadVideo(clip.url);
          videos.set(clip.id, v);
        } catch {
          outStart += segDur(seg);
          continue;
        }
      }

      const span = Math.max(0.1, seg.end - seg.start);
      const step = Math.max(1 / 6, span / 240);
      const count = Math.max(3, Math.min(240, Math.floor(span / step) + 1));
      const diffs: number[] = [];
      const times: number[] = [];
      let prev: Uint8ClampedArray | null = null;

      for (let i = 0; i < count; i++) {
        const t = seg.start + Math.min(span, i * step);
        await seekTo(v, t);
        ctx.drawImage(v, 0, 0, W, H);
        const data = ctx.getImageData(0, 0, W, H).data;
        if (prev) {
          let sum = 0;
          for (let p = 0; p < data.length; p += 4) {
            sum += Math.abs(data[p] - prev[p]);
            sum += Math.abs(data[p + 1] - prev[p + 1]);
            sum += Math.abs(data[p + 2] - prev[p + 2]);
          }
          diffs.push(sum / (W * H * 3 * 255));
        } else {
          diffs.push(0);
        }
        times.push(t - seg.start);
        prev = data;
      }

      const cuts = pickSceneCuts(diffs, times, {
        sensitivity: opts.sensitivity,
      });
      for (const local of cuts) {
        const out =
          outStart + Math.max(0, outputLocalAtSource(seg, local));
        if (out > 0.05) results.push(out);
      }
      outStart += segDur(seg);
      opts.onProgress?.(si + 1, totalSegs);
    }
  } finally {
    for (const v of videos.values()) {
      v.removeAttribute("src");
      v.load();
    }
  }

  return [...new Set(results.map((t) => Math.round(t * 1000) / 1000))].sort(
    (a, b) => a - b
  );
}
