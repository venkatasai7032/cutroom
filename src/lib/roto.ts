/**
 * Roto Brush: paint strokes over the subject (+) or the background (−)
 * to correct the on-device subject mask (MODNet background removal).
 *
 * The base mask comes from the segmentation model every frame, so it
 * follows the subject automatically. Stroke corrections are weighted by
 * a Gaussian in time around the moment they were painted — paint again
 * at a later moment to correct a later part of the clip. This keeps one
 * deterministic implementation for both the live preview and export.
 *
 * Stroke points and sizes are fractions of the frame box (0–1), exactly
 * like pen/erase percentages but normalised, so a stroke rasterises the
 * same way at preview (320 px masks) and export (512 px masks) sizes.
 */

export type RotoMode = "remove" | "blur" | "color" | "image";

export type RotoPoint = { x: number; y: number };

export type RotoStroke = {
  /** +1 = subject (keep), −1 = background (remove). */
  sign: 1 | -1;
  /** Brush diameter as a fraction of the smaller frame dimension. */
  size: number;
  /** Segment-local output time (s) when the stroke was painted. */
  t: number;
  points: RotoPoint[];
};

export type RotoConfig = {
  enabled: boolean;
  mode: RotoMode;
  /** Solid background colour for mode "color". */
  color: string;
  /** Background image (data URL) for mode "image". */
  bgImage?: string;
  /** Background blur strength 0–100 for mode "blur". */
  blur: number;
  /** Edge softness 0–100. */
  feather: number;
  strokes: RotoStroke[];
};

/** Seconds (sigma) over which a stroke correction fades out. */
export const ROTO_TAU = 3;

export function defaultRoto(): RotoConfig {
  return {
    enabled: true,
    mode: "remove",
    color: "#1e293b",
    blur: 60,
    feather: 35,
    strokes: [],
  };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Gaussian influence of a stroke at segment-local time `t`. */
export function strokeWeightAt(
  stroke: RotoStroke,
  t: number,
  tau: number = ROTO_TAU,
): number {
  const d = (t - stroke.t) / Math.max(0.05, tau);
  return Math.exp(-0.5 * d * d);
}

/** Clamp a freshly painted stroke for storage; null when it has no points. */
export function normalizeStroke(s: RotoStroke): RotoStroke | null {
  const points = (s.points ?? [])
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    .map((p) => ({ x: clamp01(p.x), y: clamp01(p.y) }));
  if (!points.length) return null;
  return {
    sign: s.sign < 0 ? -1 : 1,
    size: Math.min(0.5, Math.max(0.01, Number.isFinite(s.size) ? s.size : 0.08)),
    t: Math.max(0, Number.isFinite(s.t) ? s.t : 0),
    points,
  };
}

function distToSegment(
  px: number, py: number,
  ax: number, ay: number,
  bx: number, by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let u = 0;
  if (len2 > 0) u = ((px - ax) * dx + (py - ay) * dy) / len2;
  u = clamp01(u);
  const cx = ax + dx * u;
  const cy = ay + dy * u;
  return Math.hypot(px - cx, py - cy);
}

/**
 * Rasterise strokes into subject/background weight fields at w×h.
 * Each field holds the strongest (max) weighted brush falloff per pixel.
 */
export function rasterizeStrokes(
  strokes: RotoStroke[],
  w: number,
  h: number,
  t: number,
  tau: number = ROTO_TAU,
): { fg: Float32Array; bg: Float32Array } {
  const fg = new Float32Array(w * h);
  const bg = new Float32Array(w * h);
  const minWH = Math.max(1, Math.min(w, h));
  for (const stroke of strokes) {
    const weight = strokeWeightAt(stroke, t, tau);
    if (weight < 0.01 || !stroke.points.length) continue;
    const target = stroke.sign > 0 ? fg : bg;
    const radius = Math.max(0.75, (stroke.size * minWH) / 2);
    const px = stroke.points.map((p) => ({ x: p.x * w, y: p.y * h }));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of px) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const x0 = Math.max(0, Math.floor(minX - radius));
    const x1 = Math.min(w - 1, Math.ceil(maxX + radius));
    const y0 = Math.max(0, Math.floor(minY - radius));
    const y1 = Math.min(h - 1, Math.ceil(maxY + radius));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let d: number;
        if (px.length === 1) {
          d = Math.hypot(x - px[0].x, y - px[0].y);
        } else {
          d = Infinity;
          for (let i = 1; i < px.length; i++) {
            const dd = distToSegment(x, y, px[i - 1].x, px[i - 1].y, px[i].x, px[i].y);
            if (dd < d) d = dd;
          }
        }
        if (d >= radius) continue;
        const u = 1 - d / radius;
        const soft = u * u * (3 - 2 * u); // smoothstep edge
        const v = weight * soft;
        const idx = y * w + x;
        if (v > target[idx]) target[idx] = v;
      }
    }
  }
  return { fg, bg };
}

function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius <= 0) return src;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k;
        if (xx < 0 || xx >= w) continue;
        sum += src[row + xx];
        n++;
      }
      tmp[row + x] = sum / n;
    }
  }
  // Vertical pass
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k;
        if (yy < 0 || yy >= h) continue;
        sum += tmp[yy * w + x];
        n++;
      }
      out[y * w + x] = sum / n;
    }
  }
  return out;
}

/**
 * Apply stroke corrections to a base subject mask (0–1 per pixel):
 * subject strokes pull toward 1, background strokes pull toward 0.
 * `featherPx` softens the final edge.
 */
export function combineMask(
  base: ArrayLike<number>,
  fg: ArrayLike<number>,
  bg: ArrayLike<number>,
  w: number,
  h: number,
  featherPx: number,
): Float32Array {
  const n = w * h;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const b = clamp01(base[i] ?? 0);
    const f = clamp01(fg[i] ?? 0);
    const g = clamp01(bg[i] ?? 0);
    out[i] = clamp01(b + f * (1 - b) - g * b);
  }
  return boxBlur(out, w, h, Math.max(0, Math.round(featherPx)));
}

/** Feather slider (0–100) → blur radius in px for a w×h mask. */
export function featherRadiusPx(feather: number, w: number, h: number): number {
  const f = Math.min(100, Math.max(0, feather));
  return Math.round((f / 100) * Math.min(w, h) * 0.05);
}

/**
 * Canvas helper used by preview + exporter: bake the stroke corrections
 * into the segmentation mask canvas (alpha = corrected subject mask).
 * Returns null outside the browser or when the base mask is unreadable.
 */
export function rotoMaskCanvas(
  base: HTMLCanvasElement,
  cfg: RotoConfig,
  t: number,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const w = base.width;
  const h = base.height;
  if (w < 2 || h < 2) return null;
  const bctx = base.getContext("2d", { willReadFrequently: true });
  if (!bctx) return null;
  let data: ImageData;
  try {
    data = bctx.getImageData(0, 0, w, h);
  } catch {
    return null;
  }
  const baseAlpha = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) baseAlpha[i] = data.data[i * 4 + 3] / 255;
  const { fg, bg } = rasterizeStrokes(cfg.strokes, w, h, t);
  const combined = combineMask(
    baseAlpha, fg, bg, w, h,
    featherRadiusPx(cfg.feather, w, h),
  );
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const octx = out.getContext("2d");
  if (!octx) return null;
  const img = octx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    img.data[i * 4] = 255;
    img.data[i * 4 + 1] = 255;
    img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = Math.round(clamp01(combined[i]) * 255);
  }
  octx.putImageData(img, 0, 0);
  return out;
}

/** True when a segment has an enabled roto config with at least one stroke. */
export function rotoActive(cfg?: RotoConfig | null): boolean {
  return !!cfg?.enabled && cfg.strokes.length > 0;
}

