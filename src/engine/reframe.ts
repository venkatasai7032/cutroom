"use client";

import { maskFor } from "./cutout";
import { beautyState, loadBeautyModel } from "../lib/beauty";
import { faceCentreSample, type SubjectSample } from "../lib/reframe";

function waitEvent(el: HTMLVideoElement, name: string) {
  return new Promise<void>((resolve, reject) => {
    const ok = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error("Could not read this video."));
    };
    const cleanup = () => {
      el.removeEventListener(name, ok);
      el.removeEventListener("error", fail);
    };
    el.addEventListener(name, ok, { once: true });
    el.addEventListener("error", fail, { once: true });
  });
}

function seekTo(v: HTMLVideoElement, t: number) {
  const target = Math.max(0, Math.min(t, Math.max(0, (v.duration || 0) - 0.02)));
  if (Math.abs(v.currentTime - target) < 0.01) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.currentTime = target;
  });
}

/** Centre and coverage of the subject in a mask canvas. */
function measure(mask: HTMLCanvasElement) {
  const ctx = mask.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { cx: 0.5, cy: 0.5, coverage: 0 };
  let sx = 0;
  let sy = 0;
  let weight = 0;
  let count = 0;
  const { width, height } = mask;
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > 24) {
        sx += x * a;
        sy += y * a;
        weight += a;
        if (a > 128) count++;
      }
    }
  }
  if (!weight) return { cx: 0.5, cy: 0.5, coverage: 0 };
  return {
    cx: Math.min(1, Math.max(0, sx / weight / width)),
    cy: Math.min(1, Math.max(0, sy / weight / height)),
    coverage: count / (width * height),
  };
}

export type TrackOptions = {
  url: string;
  start: number;
  end: number;
  samples?: number;
  onProgress?: (done: number, total: number, phase: string) => void;
  isCancelled?: () => boolean;
};

/** Seek-sample a video range, measuring one position per sampled frame. */
async function sampleFrames(
  opts: TrackOptions,
  width: number,
  measureOne: (
    canvas: HTMLCanvasElement,
    t: number,
  ) => Promise<{ cx: number; cy: number; coverage: number }>,
): Promise<SubjectSample[]> {
  const { url, start, end } = opts;
  const span = Math.max(0.1, end - start);
  const total = Math.max(
    4,
    Math.min(48, Math.ceil(opts.samples ?? span / 0.5)),
  );

  const v = document.createElement("video");
  v.src = url;
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.crossOrigin = "anonymous";

  await waitEvent(v, "loadedmetadata");
  if (!v.videoWidth || !v.videoHeight) throw new Error("Could not read this video.");

  const W = width;
  const H = Math.max(2, Math.round((W * v.videoHeight) / v.videoWidth));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available.");

  const samples: SubjectSample[] = [];
  try {
    for (let i = 0; i < total; i++) {
      if (opts.isCancelled?.()) throw new Error("cancelled");
      const t = start + (span * i) / Math.max(1, total - 1);
      await seekTo(v, t);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(v, 0, 0, W, H);
      const m = await measureOne(canvas, t);
      samples.push({ t, cx: m.cx, cy: m.cy, coverage: m.coverage });
      opts.onProgress?.(i + 1, total, "tracking");
    }
  } finally {
    v.removeAttribute("src");
    v.load();
  }
  return samples;
}

/**
 * Samples a video with the on-device person segmenter and returns where the
 * subject sits in each sampled frame. Nothing is uploaded.
 */
export async function trackSubject(opts: TrackOptions): Promise<SubjectSample[]> {
  return sampleFrames(opts, 224, async (canvas) => {
    const mask = await maskFor(canvas, 224);
    return measure(mask);
  });
}

/**
 * Face-centre variant of {@link trackSubject}: uses the bundled
 * FaceLandmarker (same model as beauty) and returns the largest detected
 * face's centre per sampled frame. Frames with no face get coverage 0,
 * which the reframe planner holds over from the last known position.
 * Throws a friendly error when the face model is not in this build.
 */
export async function trackFace(opts: TrackOptions): Promise<SubjectSample[]> {
  await loadBeautyModel();
  const state = beautyState();
  if (state.kind !== "ready") {
    throw new Error(
      state.kind === "error"
        ? `Face model unavailable (${state.message}). Subject mode still works.`
        : "Face model is not ready yet. Subject mode still works.",
    );
  }
  const { landmarker } = state;
  return sampleFrames(opts, 384, async (canvas, t) => {
    let landmarks: readonly { x: number; y: number }[] = [];
    try {
      const result = landmarker.detect(canvas);
      landmarks = result.faceLandmarks?.[0] ?? [];
    } catch {
      landmarks = [];
    }
    return faceCentreSample(t, landmarks);
  });
}
