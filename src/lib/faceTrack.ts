/**
 * On-device face tracking for auto-reframe (short-range face detection via
 * MediaPipe, vendored under /mediapipe/face_detection/ — the runtime is a
 * classic script, loaded with a <script> tag). Used at export time to decide
 * where the crop window should sit.
 *
 * Everything stays on-device; assets are local files in public/.
 */

// Root deploys: absolute path. Subpath deploys (GitHub Pages etc.): build with
// NEXT_PUBLIC_BASE_PATH=/your/base and we honor the same prefix.
const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/mediapipe/face_detection`;
export const REFRAME_STEP = 0.25; // seconds between analysis samples

export type FaceSample = { t: number; cx: number | null };

type Detection = { boundingBox: { xCenter: number; width: number } };
interface FaceDetectionInstance {
  setOptions(options: { model: "short" | "full"; minDetectionConfidence: number }): void;
  onResults(listener: (r: { detections: Detection[] }) => void): void;
  initialize(): Promise<void>;
  send(inputs: { image: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement }): Promise<void>;
}

type FaceDetectionCtor = new (config?: {
  locateFile?: (file: string, prefix?: string) => string;
}) => FaceDetectionInstance;

let det: FaceDetectionInstance | null = null;
let lastDetections: Detection[] = [];
let initPromise: Promise<void> | null = null;
let loadPromise: Promise<void> | null = null;

function loadRuntime(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Face detection is browser-only."));
  }
  const w = window as unknown as { FaceDetection?: FaceDetectionCtor };
  if (w.FaceDetection) return Promise.resolve();
  if (!loadPromise) {
    loadPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `${base}/face_detection.js`;
      s.onload = () => resolve();
      s.onerror = () =>
        reject(new Error("Failed to load the MediaPipe face-detection runtime."));
      document.head.appendChild(s);
    });
  }
  return loadPromise;
}

async function ensure(): Promise<FaceDetectionInstance> {
  if (det) return det;
  if (!initPromise) {
    initPromise = (async () => {
      await loadRuntime();
      const Ctor = (window as unknown as { FaceDetection: FaceDetectionCtor }).FaceDetection;
      const d = new Ctor({
        locateFile: (file: string) => `${base}/${file}`,
      });
      d.setOptions({ model: "short", minDetectionConfidence: 0.5 });
      d.onResults((r) => {
        lastDetections = r.detections ?? [];
      });
      await d.initialize();
      det = d;
    })();
  }
  await initPromise;
  return det!;
}

/** Largest detection (by box width) wins — the subject is usually prominent. */
function pickFace(dets: Detection[]): number | null {
  if (!dets.length) return null;
  let best = dets[0];
  for (const d of dets) {
    if (d.boundingBox.width > best.boundingBox.width) best = d;
  }
  const cx = best.boundingBox.xCenter;
  return Number.isFinite(cx) ? Math.min(1, Math.max(0, cx)) : null;
}

/** Detect a face center in a video frame at the given seek time. */
export async function detectFaceInVideo(
  v: HTMLVideoElement,
  sourceTime: number,
  seek: (video: HTMLVideoElement, time: number) => Promise<void>
): Promise<number | null> {
  const d = await ensure();
  await seek(v, sourceTime);
  lastDetections = [];
  try {
    await d.send({ image: v });
    return pickFace(lastDetections);
  } catch {
    return null;
  }
}

/**
 * Build a smoothed crop track from raw samples.
 * Missing samples fall back to neighbours, then to center (0.5);
 * a moving average keeps the pan calm.
 */
export function smoothTrack(samples: FaceSample[]): Float32Array {
  const n = samples.length;
  const out = new Float32Array(n);
  // 1) forward fill from last known, else backward fill from next known
  let last: number | null = null;
  for (let i = 0; i < n; i++) {
    if (samples[i].cx !== null) last = samples[i].cx;
    out[i] = last ?? -1;
  }
  last = null;
  for (let i = n - 1; i >= 0; i--) {
    if (samples[i].cx !== null) last = samples[i].cx;
    if (out[i] === -1) out[i] = last ?? 0.5;
  }
  // 2) moving average (window ~1.75 s at 0.25 s step)
  const RADIUS = 3;
  const smoothed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let count = 0;
    for (let j = i - RADIUS; j <= i + RADIUS; j++) {
      if (j < 0 || j >= n) continue;
      sum += out[j];
      count++;
    }
    smoothed[i] = sum / count;
  }
  return smoothed;
}

/** Sample the smoothed track at an output time (seconds). */
export function trackAt(track: Float32Array, t: number): number {
  const idx = Math.min(
    track.length - 1,
    Math.max(0, Math.round(t / REFRAME_STEP))
  );
  return track[idx] ?? 0.5;
}
