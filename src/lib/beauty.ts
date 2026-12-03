/** On-device face beauty using @mediapipe/tasks-vision FaceLandmarker.
 *
 * The FaceLandmarker model and WASM files are bundled in public/models/.
 * Fetch the model with: node scripts/fetch-models.mjs
 * Copy WASM files from node_modules/@mediapipe/tasks-vision/wasm/ to
 * public/models/wasm/ (or bundle them at build time).
 *
 * No CDN, no network at runtime.
 *
 * Controls:
 *  - skinSmooth (0-100): blur on skin regions
 *  - brighten (0-100): exposure lift on face area
 *  - teethWhiten (0-100): desaturate + brighten teeth/mouth region
 */

import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarkerResult,
} from "@mediapipe/tasks-vision";

const MODEL_PATH = "/models/face_landmarker.task";
const WASM_PATH = "/models/wasm/";

type BeautyFx = {
  skinSmooth: number;
  brighten: number;
  teethWhiten: number;
};

export const DEFAULT_BEAUTY: BeautyFx = {
  skinSmooth: 0,
  brighten: 0,
  teethWhiten: 0,
};

type LandmarkerState =
  | { kind: "loading" }
  | { kind: "ready"; landmarker: FaceLandmarker }
  | { kind: "error"; message: string };

let state: LandmarkerState = { kind: "loading" };
let loadPromise: Promise<void> | null = null;

/** Load the FaceLandmarker model. Call once at app init. */
export async function loadBeautyModel(): Promise<void> {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
      const landmarker = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_PATH },
        runningMode: "IMAGE" as const,
        numFaces: 1,
      });
      state = { kind: "ready", landmarker };
    } catch (err) {
      state = {
        kind: "error",
        message: err instanceof Error ? err.message : "Unknown error",
      };
    }
  })();
  return loadPromise;
}

/** Get current load state. */
export function beautyState(): LandmarkerState {
  return state;
}

/** Apply beauty to a canvas frame. Returns true if applied, false if skipped. */
export function applyBeauty(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  beauty: BeautyFx
): boolean {
  if (state.kind !== "ready") return false;
  if (
    beauty.skinSmooth <= 0 &&
    beauty.brighten <= 0 &&
    beauty.teethWhiten <= 0
  )
    return false;

  const { landmarker } = state;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const imgData = ctx.getImageData(0, 0, w, h);

  let results: FaceLandmarkerResult;
  try {
    results = landmarker.detect(canvas);
  } catch {
    return false;
  }

  const face = results.faceLandmarks?.[0];
  if (!face) return false;

  const d = imgData.data;

  // Build a face mask from the landmark oval
  const faceMask = new Uint8Array(w * h);
  const pts = face.map((p) => [
    Math.round(p.x * w),
    Math.round(p.y * h),
  ]);
  fillFaceMask(faceMask, w, h, pts);

  // Skin smooth: blur on skin areas
  if (beauty.skinSmooth > 0) {
    const k = Math.max(0, Math.min(100, beauty.skinSmooth)) / 100;
    const radius = Math.max(1, Math.round(k * 4));
    applySkinSmooth(d, w, h, faceMask, radius, k);
  }

  // Brighten: lift face exposure
  if (beauty.brighten > 0) {
    const k = Math.max(0, Math.min(100, beauty.brighten)) / 100;
    applyBrighten(d, w, h, faceMask, k);
  }

  // Teeth whiten: find mouth region, desaturate + lift
  if (beauty.teethWhiten > 0) {
    const k = Math.max(0, Math.min(100, beauty.teethWhiten)) / 100;
    applyTeethWhiten(d, w, h, face, k);
  }

  ctx.putImageData(imgData, 0, 0);
  return true;
}

function fillFaceMask(
  mask: Uint8Array,
  w: number,
  h: number,
  pts: number[][]
): void {
  const minY = Math.max(0, Math.min(...pts.map((p) => p[1])));
  const maxY = Math.min(h - 1, Math.max(...pts.map((p) => p[1])));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % n];
      if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
        const t = (y - y1) / (y2 - y1);
        xs.push(x1 + t * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i += 2) {
      if (i + 1 >= xs.length) break;
      const x0 = Math.max(0, Math.floor(xs[i]));
      const x1 = Math.min(w - 1, Math.ceil(xs[i + 1]));
      for (let x = x0; x <= x1; x++) mask[y * w + x] = 255;
    }
  }
}

function applySkinSmooth(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  mask: Uint8Array,
  radius: number,
  strength: number
): void {
  const src = new Uint8ClampedArray(d);
  const w4 = w * 4;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w4 + x * 4;
      if (mask[y * w + x] === 0) continue;
      let r = 0,
        g = 0,
        b = 0,
        wsum = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = Math.max(0, Math.min(h - 1, y + dy));
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = Math.max(0, Math.min(w - 1, x + dx));
          const mi = mask[yy * w + xx];
          const wi = (mi / 255) * strength;
          const si = yy * w4 + xx * 4;
          r += src[si] * wi;
          g += src[si + 1] * wi;
          b += src[si + 2] * wi;
          wsum += wi;
        }
      }
      if (wsum > 0) {
        d[i] = r / wsum;
        d[i + 1] = g / wsum;
        d[i + 2] = b / wsum;
      }
    }
  }
}

function applyBrighten(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  mask: Uint8Array,
  strength: number
): void {
  const gain = 1 + strength * 0.4;
  const w4 = w * 4;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] === 0) continue;
      const i = y * w4 + x * 4;
      d[i] = Math.min(255, Math.round(d[i] * gain));
      d[i + 1] = Math.min(255, Math.round(d[i + 1] * gain));
      d[i + 2] = Math.min(255, Math.round(d[i + 2] * gain));
    }
  }
}

function applyTeethWhiten(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  face: { x: number; y: number }[],
  strength: number
): void {
  const mouthIdx = [61, 62, 63, 64, 65, 66, 67, 68];
  let mx = 0,
    my = 0,
    n = 0;
  for (const idx of mouthIdx) {
    if (idx < face.length) {
      mx += face[idx].x * w;
      my += face[idx].y * h;
      n++;
    }
  }
  if (n === 0) return;
  mx /= n;
  my /= n;

  const radius = 25 * strength;
  const r2 = radius * radius;
  const w4 = w * 4;
  const y0 = Math.max(0, my - radius);
  const y1 = Math.min(h - 1, my + radius);
  const x0 = Math.max(0, mx - radius);
  const x1 = Math.min(w - 1, mx + radius);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - mx;
      const dy = y - my;
      if (dx * dx + dy * dy > r2) continue;
      const i = y * w4 + x * 4;
      const gray = (d[i] + d[i + 1] + d[i + 2]) / 3;
      const mix = 0.6 * strength;
      d[i] = Math.min(255, Math.round(gray + (d[i] - gray) * (1 - mix) + 30 * strength));
      d[i + 1] = Math.min(255, Math.round(gray + (d[i + 1] - gray) * (1 - mix) + 30 * strength));
      d[i + 2] = Math.min(255, Math.round(gray + (d[i + 2] - gray) * (1 - mix) + 30 * strength));
    }
  }
}

export type { BeautyFx };
