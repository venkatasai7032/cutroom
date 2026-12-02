"use client";

import { dbGet, dbSet } from "../lib/db";
import { rankItems, type RankedItem } from "../lib/clipSearch";
import type { Clip } from "../store/editorStore";

type FeatureOutput = { data: Float32Array | number[]; dims?: number[] };
type FeaturePipe = (
  input: unknown,
  opts?: Record<string, unknown>
) => Promise<FeatureOutput>;

let textPipe: Promise<FeaturePipe | null> | null = null;
let imagePipe: Promise<FeaturePipe | null> | null = null;

function device(): "webgpu" | "wasm" {
  return typeof navigator !== "undefined" && "gpu" in navigator ? "webgpu" : "wasm";
}

/**
 * CLIP runs in the browser: the quantised model (~90 MB) is downloaded once and
 * cached by the browser's Cache API. Search degrades gracefully to filename
 * matching when the model cannot load or the device is offline.
 */
async function loadPipe(kind: "text" | "image"): Promise<FeaturePipe | null> {
  try {
    const { pipeline } = await import("@huggingface/transformers");
    const pipe = await pipeline(
      kind === "text" ? "feature-extraction" : "image-feature-extraction",
      "Xenova/clip-vit-base-patch32",
      { device: device() }
    );
    return pipe as unknown as FeaturePipe;
  } catch {
    return null;
  }
}

function getTextPipe() {
  if (!textPipe) textPipe = loadPipe("text");
  return textPipe;
}

function getImagePipe() {
  if (!imagePipe) imagePipe = loadPipe("image");
  return imagePipe;
}

function toVector(out: FeatureOutput): number[] | null {
  const data = out?.data;
  if (!data || data.length === 0) return null;
  const arr = Array.from(data as ArrayLike<number>);
  const dims = out.dims ?? [];
  const last = dims.length ? dims[dims.length - 1] : arr.length;
  // Pool token embeddings by averaging when the model returns a sequence.
  if (last > 0 && arr.length === last) return arr;
  if (last > 0 && arr.length % last === 0) {
    const rows = arr.length / last;
    const pooled = new Array<number>(last).fill(0);
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < last; i++) pooled[i]! += arr[r * last + i]! / rows;
    }
    return pooled;
  }
  return arr;
}

export async function embedText(query: string): Promise<number[] | null> {
  const pipe = await getTextPipe();
  if (!pipe) return null;
  try {
    const out = await pipe(query, { pooling: "mean", normalize: true });
    return toVector(out);
  } catch {
    return null;
  }
}

/** Grabs a frame from a clip and turns it into a CLIP vector. */
export async function embedClip(clip: Clip): Promise<number[] | null> {
  const cacheKey = `clipsearch:${clip.id}`;
  const cached = await dbGet<{ name: string; vec: number[] }>(cacheKey).catch(
    () => undefined
  );
  if (cached && cached.name === clip.name && Array.isArray(cached.vec)) {
    return cached.vec;
  }
  const pipe = await getImagePipe();
  if (!pipe) return null;
  try {
    const video = document.createElement("video");
    video.src = clip.url;
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    await new Promise<void>((resolve, reject) => {
      const ok = () => {
        video.removeEventListener("loadeddata", ok);
        resolve();
      };
      video.addEventListener("loadeddata", ok);
      video.addEventListener("error", () => reject(new Error("decode")));
    });
    video.currentTime = Math.min(clip.duration * 0.1, 1.5);
    await new Promise<void>((resolve) => {
      const ok = () => {
        video.removeEventListener("seeked", ok);
        resolve();
      };
      video.addEventListener("seeked", ok);
    });
    const canvas = document.createElement("canvas");
    canvas.width = 224;
    canvas.height = 224;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const side = Math.min(video.videoWidth, video.videoHeight);
    ctx.drawImage(
      video,
      (video.videoWidth - side) / 2,
      (video.videoHeight - side) / 2,
      side,
      side,
      0,
      0,
      224,
      224
    );
    const out = await pipe(canvas);
    const vec = toVector(out);
    if (vec) {
      await dbSet(cacheKey, { name: clip.name, vec }).catch(() => undefined);
    }
    video.removeAttribute("src");
    video.load();
    return vec;
  } catch {
    return null;
  }
}

export type SearchOutcome = {
  results: RankedItem[];
  /** False when the CLIP model was unavailable and only names were matched. */
  ai: boolean;
};

/**
 * Semantic search across the media pool: "shots with a dog on the beach" works
 * because CLIP embeds the picture, not the filename.
 */
export async function searchClips(
  clips: Clip[],
  query: string,
  onProgress?: (done: number, total: number) => void
): Promise<SearchOutcome> {
  const textVec = await embedText(query);
  const vectors: Record<string, number[]> = {};
  let done = 0;
  for (const clip of clips) {
    const vec = await embedClip(clip);
    if (vec) vectors[clip.id] = vec;
    done++;
    onProgress?.(done, clips.length);
  }
  return { results: rankItems(clips, query, vectors, textVec), ai: !!textVec };
}

/** Forgets cached embeddings (used when clips are deleted or a model changes). */
export async function forgetClipEmbedding(clipId: string): Promise<void> {
  await dbSet(`clipsearch:${clipId}`, null).catch(() => undefined);
}
