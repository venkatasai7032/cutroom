/**
 * Tracked magic erase: follow a drawn polygon through a segment by
 * template matching. The texture inside the polygon's box at the anchor
 * frame becomes a template; each sampled frame searches nearby for the
 * best match and the polygon is shifted by the same delta. Runs both
 * forward and backward from the anchor. Pure canvas + lib/erase math —
 * no model download, nothing uploaded.
 */
import type { PenPoint } from "../lib/pen";
import {
  extractTemplate,
  matchTemplate,
  translatePoints,
  type EraseKey,
  type GrayImage,
} from "../lib/erase";
import { sourceTimeAt } from "../lib/speed";

export type TrackEraseOptions = {
  url: string;
  /** Segment source range + timing (mirrors the Segment fields). */
  segStart: number;
  segEnd: number;
  speed?: number;
  speedKeys?: { p: number; v: number }[] | null;
  reverse?: boolean;
  /** Output-local anchor time (where the polygon was drawn). */
  anchorT: number;
  /** Output-local segment duration. */
  segDur: number;
  /** Percent-of-frame polygon at the anchor frame. */
  points: PenPoint[];
  onProgress?: (fraction: number) => void;
  isCancelled?: () => boolean;
};

const WORK_W = 320;
/** Mean-abs-difference above which a match is treated as "lost". */
const LOSE_SCORE = 46;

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

function toGray(ctx: CanvasRenderingContext2D, w: number, h: number): GrayImage {
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    gray[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return { data: gray, w, h };
}

/**
 * Track `points` from the anchor time through the whole segment and
 * return erase keyframes (output-local times). Tracking stops in a
 * direction when the template can no longer be found confidently —
 * the polygon then holds its last position (same as static erase).
 */
export async function trackErasePolygon(
  opts: TrackEraseOptions,
): Promise<EraseKey[]> {
  const {
    url,
    segStart,
    segEnd,
    speed = 1,
    speedKeys,
    reverse = false,
    anchorT,
    segDur,
    points,
  } = opts;
  if (points.length < 3) throw new Error("Draw the erase area first.");
  if (!(segDur > 0)) throw new Error("This clip is too short to track.");
  const anchor = Math.min(segDur, Math.max(0, anchorT));

  // Output-local t -> media seek time (reverse aware, ramp aware).
  const segLike = { start: segStart, end: segEnd, speed, speedKeys: speedKeys ?? undefined };
  const seekTimeAt = (t: number) => {
    const fwd = sourceTimeAt(segLike, t);
    return reverse ? segEnd - (fwd - segStart) : fwd;
  };

  const v = document.createElement("video");
  v.src = url;
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.crossOrigin = "anonymous";
  await waitEvent(v, "loadedmetadata");
  if (!v.videoWidth || !v.videoHeight) throw new Error("Could not read this video.");

  const W = WORK_W;
  const H = Math.max(2, Math.round((W * v.videoHeight) / v.videoWidth));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available.");

  const grab = async (t: number): Promise<GrayImage> => {
    await seekTo(v, seekTimeAt(t));
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(v, 0, 0, W, H);
    return toGray(ctx, W, H);
  };

  try {
    // Template: the middle half of the polygon's bounding box at anchor.
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of points) {
      const px = (p.x / 100) * W;
      const py = (p.y / 100) * H;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const tplCx = (minX + maxX) / 2;
    const tplCy = (minY + maxY) / 2;
    const tplW = Math.min(W - 4, Math.max(10, (maxX - minX) * 0.5));
    const tplH = Math.min(H - 4, Math.max(10, (maxY - minY) * 0.5));

    const anchorFrame = await grab(anchor);
    const tpl = extractTemplate(anchorFrame, tplCx, tplCy, tplW, tplH);
    if (!tpl) throw new Error("The erase area is too small to track — draw a bigger box.");

    const step = Math.min(0.75, Math.max(0.2, segDur / 48));
    const times: number[] = [];
    for (
      let t = Math.floor(anchor / step) * step;
      t <= segDur + 1e-6;
      t += step
    ) {
      times.push(Math.min(segDur, t));
    }
    if (times.length === 0 || times[0] > 0) times.unshift(0);
    if (!times.includes(anchor)) times.push(anchor);
    times.sort((a, b) => a - b);
    const ordered = [
      anchor,
      ...times.filter((t) => t > anchor + 1e-6),
      ...times.filter((t) => t < anchor - 1e-6).reverse(),
    ];

    const keys: EraseKey[] = [{ t: anchor, points }];
    const radiusNear = Math.max(18, Math.round(W * 0.16));
    const radiusWide = Math.max(28, Math.round(W * 0.34));

    let sampled = 0;
    const totalSamples = Math.max(1, ordered.length - 1);

    // One direction: walk from the anchor with velocity prediction.
    const walk = async (dir: 1 | -1) => {
      let centre = { x: tplCx, y: tplCy };
      let vel = { x: 0, y: 0 };
      const seq = ordered.filter((t) => (dir === 1 ? t > anchor : t < anchor));
      for (const t of seq) {
        if (opts.isCancelled?.()) throw new Error("cancelled");
        const frame = await grab(t);
        sampled++;
        opts.onProgress?.(Math.min(1, sampled / totalSamples));
        const pred = { x: centre.x + vel.x, y: centre.y + vel.y };
        let m = matchTemplate(tpl, frame, pred.x, pred.y, radiusNear);
        if (!m || m.score > LOSE_SCORE) {
          const wide = matchTemplate(tpl, frame, pred.x, pred.y, radiusWide);
          if (wide && wide.score <= LOSE_SCORE) m = wide;
          else break; // lost — hold last known position from here on
        }
        vel = { x: m.cx - centre.x, y: m.cy - centre.y };
        centre = { x: m.cx, y: m.cy };
        const dxPct = ((centre.x - tplCx) / W) * 100;
        const dyPct = ((centre.y - tplCy) / H) * 100;
        keys.push({ t, points: translatePoints(points, dxPct, dyPct) });
      }
    };

    await walk(1);
    await walk(-1);
    keys.sort((a, b) => a.t - b.t);
    return keys;
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}
