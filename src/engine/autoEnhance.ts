/**
 * Samples one frame of a clip (on-device, hidden video element) and
 * returns auto-enhance factors for the FX sliders. See lib/autoEnhance.
 */
import { autoEnhanceLevels, type EnhanceLevels } from "../lib/autoEnhance";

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

export async function measureAutoEnhance(
  url: string,
  sourceTime: number,
): Promise<EnhanceLevels> {
  const v = document.createElement("video");
  v.src = url;
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.crossOrigin = "anonymous";
  await waitEvent(v, "loadedmetadata");
  if (!v.videoWidth || !v.videoHeight) throw new Error("Could not read this video.");
  try {
    await seekTo(v, sourceTime);
    const W = 192;
    const H = Math.max(2, Math.round((W * v.videoHeight) / v.videoWidth));
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas is not available.");
    ctx.drawImage(v, 0, 0, W, H);
    const img = ctx.getImageData(0, 0, W, H);
    return autoEnhanceLevels(img.data, W * H);
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}
