/**
 * On-device AI background removal for overlay footage (person segmentation),
 * via MediaPipe SelfieSegmentation, vendored under /mediapipe/selfie_segmentation/
 * (copied from @mediapipe/selfie_segmentation@0.1.1675465747, Apache-2.0).
 * After the first load everything works offline. Best on clear, person-shaped
 * subjects; heavy at high frame rates — preview processes at reduced scale.
 *
 * The MediaPipe runtime is a classic script (no ES exports), so it is loaded
 * with a <script> tag and read off the global scope.
 */

// Root deploys: absolute path. Subpath deploys (GitHub Pages etc.): build with
// NEXT_PUBLIC_BASE_PATH=/your/base and we honor the same prefix.
const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/mediapipe/selfie_segmentation`;

export type CutoutSource =
  | HTMLVideoElement
  | HTMLImageElement
  | HTMLCanvasElement;

type Results = {
  image: CanvasImageSource;
  segmentationMask: CanvasImageSource;
};

interface SelfieSegmentationInstance {
  setOptions(options: { modelSelection?: number; selfieMode?: boolean }): void;
  onResults(listener: (r: Results) => void): void;
  initialize(): Promise<void>;
  send(inputs: { image: CutoutSource }): Promise<void>;
  close(): Promise<void>;
}

type SelfieSegmentationCtor = new (config?: {
  locateFile?: (file: string, prefix?: string) => string;
}) => SelfieSegmentationInstance;

let seg: SelfieSegmentationInstance | null = null;
let lastResults: Results | null = null;
let initPromise: Promise<void> | null = null;
let loadPromise: Promise<void> | null = null;

function loadRuntime(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("AI cutout is browser-only."));
  }
  const w = window as unknown as { SelfieSegmentation?: SelfieSegmentationCtor };
  if (w.SelfieSegmentation) return Promise.resolve();
  if (!loadPromise) {
    loadPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `${base}/selfie_segmentation.js`;
      s.onload = () => resolve();
      s.onerror = () =>
        reject(new Error("Failed to load the MediaPipe cutout runtime."));
      document.head.appendChild(s);
    });
  }
  return loadPromise;
}

async function ensure(): Promise<SelfieSegmentationInstance> {
  if (seg) return seg;
  if (!initPromise) {
    initPromise = (async () => {
      await loadRuntime();
      const Ctor = (
        window as unknown as { SelfieSegmentation: SelfieSegmentationCtor }
      ).SelfieSegmentation;
      const s = new Ctor({
        locateFile: (file: string) => `${base}/${file}`,
      });
      s.setOptions({ modelSelection: 0, selfieMode: false });
      s.onResults((r) => {
        lastResults = r;
      });
      await s.initialize();
      seg = s;
    })();
  }
  await initPromise;
  return seg!;
}

/**
 * Apply a person-segmentation mask to whatever is currently drawn in `ctx`
 * (0,0,w,h): everything outside the person is made transparent.
 * Returns false if segmentation was unavailable or produced no mask.
 * Chroma key (if any) should be applied by the caller BEFORE this call.
 */
export async function applyCutoutMask(
  source: CutoutSource,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): Promise<boolean> {
  try {
    const s = await ensure();
    lastResults = null;
    await s.send({ image: source });
    const results = lastResults as Results | null;
    if (!results) return false;
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(results.segmentationMask, 0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    return true;
  } catch (e) {
    console.warn("[bgRemove] segmentation failed", e);
    return false;
  }
}
