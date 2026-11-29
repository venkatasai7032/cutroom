"use client";

export type CapturedFrame = { url: string; width: number; height: number };

/**
 * Grabs one frame from a video and returns it as a PNG data URL, used by the
 * freeze frame tool. Everything happens locally.
 */
export async function captureFrame(
  url: string,
  time: number,
  maxWidth = 1280
): Promise<CapturedFrame> {
  const v = document.createElement("video");
  v.src = url;
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.crossOrigin = "anonymous";

  await new Promise<void>((resolve, reject) => {
    const ok = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error("Could not read this video."));
    };
    const cleanup = () => {
      v.removeEventListener("loadedmetadata", ok);
      v.removeEventListener("error", fail);
    };
    v.addEventListener("loadedmetadata", ok, { once: true });
    v.addEventListener("error", fail, { once: true });
  });

  const target = Math.max(
    0,
    Math.min(time, Math.max(0, (v.duration || 0) - 0.03))
  );
  await new Promise<void>((resolve) => {
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.currentTime = target;
  });

  const vw = v.videoWidth;
  const vh = v.videoHeight;
  if (!vw || !vh) throw new Error("Could not read this video.");
  const w = Math.min(maxWidth, vw);
  const h = Math.max(2, Math.round((w * vh) / vw));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");
  ctx.drawImage(v, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/png");
  v.removeAttribute("src");
  v.load();
  return { url: dataUrl, width: w, height: h };
}
