"use client";

import {
  smoothTrack,
  toGray,
  trackSubject,
  type GrayFrame,
} from "../lib/track";
import type { Keyframe, Segment } from "../store/editorStore";
import { resolveOverlay } from "../lib/animation";
import type { Easing } from "../store/editorStore";

const SAMPLE_WIDTH = 240;

/** Loads a clip into a detached video element and waits for metadata. */
async function openVideo(url: string): Promise<HTMLVideoElement> {
  const v = document.createElement("video");
  v.src = url;
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    const done = () => {
      v.removeEventListener("loadeddata", done);
      v.removeEventListener("error", fail);
      resolve();
    };
    const fail = () => {
      v.removeEventListener("loadeddata", done);
      v.removeEventListener("error", fail);
      reject(new Error("Could not read this clip for tracking."));
    };
    v.addEventListener("loadeddata", done);
    v.addEventListener("error", fail);
  });
  return v;
}

function seek(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.currentTime = Math.max(0, t);
  });
}

export type TrackPath = { keys: { t: number; x: number; y: number }[]; score: number };

/**
 * Samples a segment a few times a second and follows the patch under `target`
 * (normalised 0 - 1, defaults to the centre). Times are local to the segment's
 * output, ready to be mapped onto an overlay's keyframes.
 */
export async function trackSegment(
  seg: Segment,
  url: string,
  opts: { target?: { x: number; y: number }; samples?: number; fps?: number } = {}
): Promise<TrackPath> {
  const speed = Math.max(0.0625, seg.speed ?? 1);
  const outDur = (seg.end - seg.start) / speed;
  if (outDur < 0.2) throw new Error("This clip is too short to track.");
  const fps = opts.fps ?? 4;
  const n = Math.max(4, Math.min(60, opts.samples ?? Math.round(outDur * fps)));
  const video = await openVideo(url);
  const canvas = document.createElement("canvas");
  const frames: GrayFrame[] = [];
  try {
    const scale = SAMPLE_WIDTH / Math.max(1, video.videoWidth);
    canvas.width = SAMPLE_WIDTH;
    canvas.height = Math.max(2, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas is not available for tracking.");
    for (let i = 0; i < n; i++) {
      const srcT = seg.start + ((seg.end - seg.start) * i) / (n - 1);
      await seek(video, srcT);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      frames.push(toGray(img.data, canvas.width, canvas.height));
    }
  } finally {
    video.removeAttribute("src");
    video.load();
  }

  const raw = trackSubject(frames, {
    start: opts.target,
    box: 0.18,
    radius: Math.round(canvas.width * 0.12),
  });
  const smoothed = smoothTrack(raw, 3);
  const keys = smoothed.map((p, i) => ({
    t: (outDur * i) / Math.max(1, n - 1),
    x: Math.round(p.x * 1000) / 10,
    y: Math.round(p.y * 1000) / 10,
  }));
  const score =
    raw.reduce((sum, p) => sum + (p.score > 0 ? p.score : 0), 0) /
    Math.max(1, raw.length);
  return { keys, score };
}

/**
 * Pins an overlay to whatever sits under it: tracks the clip behind the overlay
 * and rewrites its keyframes so the layer follows the subject.
 */
export async function pinOverlayToSubject(
  overlayId: string
): Promise<{ keys: number; score: number }> {
  const store = /* lazily imported to avoid a cycle */ await import("../store/editorStore");
  const state = store.useEditorStore.getState();
  const overlay = state.overlays.find((o) => o.id === overlayId);
  if (!overlay) throw new Error("Select a layer first.");

  // Find the clip under the overlay start.
  let at = 0;
  let seg: Segment | null = null;
  for (const s of state.timeline) {
    const out = (s.end - s.start) / Math.max(0.0625, s.speed ?? 1);
    if (overlay.start >= at && overlay.start < at + out) {
      seg = s;
      break;
    }
    at += out;
  }
  if (!seg) throw new Error("Move the layer over a clip to track it.");
  const clip = state.clips.find((c) => c.id === seg.clipId);
  if (!clip) throw new Error("The clip under this layer is missing.");

  const pose = resolveOverlay(overlay, 0);
  const path = await trackSegment(seg, clip.url, {
    target: { x: pose.x / 100, y: pose.y / 100 },
  });
  if (path.keys.length < 2) throw new Error("Not enough motion to track.");

  // Map segment-local times onto the overlay, keeping its own look.
  const keys: Keyframe[] = [];
  for (const k of path.keys) {
    // k.t is local to the clip; shift it so time 0 is the overlay start.
    const local = k.t + (overlay.start - at);
    if (local < -0.05 || local > overlay.duration + 0.05) continue;
    keys.push({
      t: Math.round(Math.max(0, Math.min(overlay.duration, local)) * 1000) / 1000,
      x: k.x,
      y: k.y,
      scale: pose.scale,
      rotation: pose.rotation,
      opacity: pose.opacity,
      ease: "linear" as Easing,
    });
  }
  if (keys.length < 2) throw new Error("The layer does not overlap the tracked clip.");

  state.beginEdit();
  state.setKeyframes(overlay.id, keys);
  return { keys: keys.length, score: path.score };
}
