"use client";

import { useAiStore } from "../store/aiStore";

type RawImageLike = {
  width: number;
  height: number;
  toCanvas: () => HTMLCanvasElement;
};

type Remover = (input: HTMLCanvasElement) => Promise<RawImageLike>;

let pipePromise: Promise<Remover> | null = null;

/**
 * On-device background removal. The model (Xenova/modnet, ~25 MB quantised)
 * is downloaded once by the browser and cached. Nothing leaves the machine.
 */
export function cutoutSupported() {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

async function load(device: "webgpu" | "wasm"): Promise<Remover> {
  const { pipeline } = await import("@huggingface/transformers");
  const store = useAiStore.getState();
  const pipe = await pipeline("background-removal", "Xenova/modnet", {
    device,
    progress_callback: (p: { status?: string; progress?: number }) => {
      if (p?.status === "progress" && typeof p.progress === "number") {
        useAiStore.getState().set({ progress: Math.round(p.progress) });
      }
    },
  });
  store.set({ device });
  return pipe as unknown as Remover;
}

export function getRemover(): Promise<Remover> {
  if (!pipePromise) {
    const gpu =
      typeof navigator !== "undefined" &&
      !!(navigator as unknown as { gpu?: unknown }).gpu;
    useAiStore.getState().set({ status: "loading", progress: 0, error: "" });
    pipePromise = (async () => {
      try {
        const remover = await load(gpu ? "webgpu" : "wasm");
        useAiStore.getState().set({ status: "ready", progress: 100 });
        return remover;
      } catch (err) {
        if (gpu) {
          try {
            const remover = await load("wasm");
            useAiStore.getState().set({ status: "ready", progress: 100 });
            return remover;
          } catch (err2) {
            pipePromise = null;
            useAiStore
              .getState()
              .set({ status: "error", error: message(err2 ?? err) });
            throw err2;
          }
        }
        pipePromise = null;
        useAiStore.getState().set({ status: "error", error: message(err) });
        throw err;
      }
    })();
  }
  return pipePromise;
}

function message(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

/** Warms the model up in the background (used when the user enables cutout). */
export function preloadCutout() {
  if (!cutoutSupported()) return;
  getRemover().catch(() => {
    // status is already recorded in the store
  });
}

function fitCanvas(
  source: HTMLCanvasElement,
  maxSide: number
): HTMLCanvasElement {
  const w = Math.max(2, source.width);
  const h = Math.max(2, source.height);
  const s = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.max(2, Math.round(w * s));
  const ch = Math.max(2, Math.round(h * s));
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, cw, ch);
  }
  return c;
}

/**
 * Returns a small canvas whose alpha channel is the subject mask for `source`.
 * Draw it with `applyMask` to cut the background out at full resolution.
 */
export async function maskFor(
  source: HTMLCanvasElement,
  maxSide = 512
): Promise<HTMLCanvasElement> {
  const remover = await getRemover();
  const small = fitCanvas(source, maxSide);
  const out = await remover(small);
  return out.toCanvas();
}

/** Multiplies the destination alpha by the mask, keeping the original pixels. */
export function applyMask(
  ctx: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  w: number,
  h: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0, w, h);
  ctx.restore();
}

/** Convenience: returns the subject-only image at (at most) `maxSide` px. */
export async function cutoutCanvas(
  source: HTMLCanvasElement,
  maxSide = 512
): Promise<HTMLCanvasElement> {
  const remover = await getRemover();
  const small = fitCanvas(source, maxSide);
  const out = await remover(small);
  return out.toCanvas();
}
