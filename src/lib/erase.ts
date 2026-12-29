/**
 * Magic erase: fill a polygon region by diffusing the surrounding pixels
 * inward, layer by layer (a small, honest inpainting — no neural network,
 * no server). Handles 0-255 RGBA buffers directly so it is unit-testable
 * without a canvas. Best on logos, watermarks and small still objects;
 * large textured areas come out smooth/blurry, like every diffusion fill.
 */
import type { PenPoint } from "./pen.ts";

export type Pt = { x: number; y: number };

/** Pixel polygon from percent-of-frame points for a full frame. */
export function percentPolygon(points: PenPoint[], w: number, h: number): Pt[] {
  return points.map((p) => ({ x: (p.x / 100) * w, y: (p.y / 100) * h }));
}

/** Even-odd point-in-polygon test for pixel centre coordinates. */
function inside(poly: Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Rasterise a pixel polygon into a 0/1 mask (row-major, w*h). */
export function polygonMask(w: number, h: number, poly: Pt[]): Uint8Array {
  const mask = new Uint8Array(w * h);
  if (poly.length < 3 || w <= 0 || h <= 0) return mask;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const x0 = Math.max(0, Math.floor(minX));
  const x1 = Math.min(w - 1, Math.ceil(maxX));
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(h - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (inside(poly, x + 0.5, y + 0.5)) mask[y * w + x] = 1;
    }
  }
  return mask;
}

/** Grow a mask by `radius` pixels (4-neighbourhood dilation, repeated). */
export function dilateMask(mask: Uint8Array, w: number, h: number, radius = 1): Uint8Array {
  let cur = mask;
  for (let r = 0; r < radius; r++) {
    const next = new Uint8Array(cur);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!cur[y * w + x]) continue;
        if (x > 0) next[y * w + x - 1] = 1;
        if (x < w - 1) next[y * w + x + 1] = 1;
        if (y > 0) next[(y - 1) * w + x] = 1;
        if (y < h - 1) next[(y + 1) * w + x] = 1;
      }
    }
    cur = next;
  }
  return cur;
}

/** Bounding box of a percent polygon in pixels, padded and clamped. */
export function eraseBounds(
  points: PenPoint[],
  w: number,
  h: number,
  padPx = 4,
): { x: number; y: number; w: number; h: number } | null {
  if (points.length < 3 || w <= 0 || h <= 0) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    const px = (p.x / 100) * w;
    const py = (p.y / 100) * h;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  const x = Math.max(0, Math.floor(minX) - padPx);
  const y = Math.max(0, Math.floor(minY) - padPx);
  const x2 = Math.min(w, Math.ceil(maxX) + padPx);
  const y2 = Math.min(h, Math.ceil(maxY) + padPx);
  if (x2 - x < 2 || y2 - y < 2) return null;
  return { x, y, w: x2 - x, h: y2 - y };
}

/**
 * Fill every masked pixel from its already-known neighbours, spreading
 * inward in BFS layers. Each new pixel is the average of its filled
 * 4-neighbours, which diffuses colour and texture smoothly across the
 * hole. Mutates `data` (RGBA, row-major). No-op when the mask touches
 * every pixel (nowhere to sample from).
 */
export function inpaint(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  mask: Uint8Array,
): void {
  const n = w * h;
  if (n === 0 || data.length < n * 4) return;
  const filled = new Uint8Array(n);
  for (let i = 0; i < n; i++) filled[i] = mask[i] ? 0 : 1;

  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  // Seed with masked pixels that touch known territory.
  let seeds = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      const touchesKnown =
        (x > 0 && !mask[i - 1]) ||
        (x < w - 1 && !mask[i + 1]) ||
        (y > 0 && !mask[i - w]) ||
        (y < h - 1 && !mask[i + w]);
      if (touchesKnown) {
        queue[tail++] = i;
        seeds++;
      }
    }
  }
  if (seeds === 0) return;

  const queued = new Uint8Array(n);
  for (let i = 0; i < tail; i++) queued[queue[i]] = 1;

  while (head < tail) {
    const i = queue[head++];
    const x = i % w;
    const y = (i / w) | 0;
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    let count = 0;
    const visit = (j: number) => {
      if (!filled[j]) return;
      const o = j * 4;
      r += data[o];
      g += data[o + 1];
      b += data[o + 2];
      a += data[o + 3];
      count++;
    };
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (y > 0) visit(i - w);
    if (y < h - 1) visit(i + w);
    if (count === 0) continue; // should not happen for BFS seeds
    const o = i * 4;
    data[o] = r / count;
    data[o + 1] = g / count;
    data[o + 2] = b / count;
    data[o + 3] = a / count;
    filled[i] = 1;
    const push = (j: number) => {
      if (mask[j] && !filled[j] && !queued[j]) {
        queued[j] = 1;
        queue[tail++] = j;
      }
    };
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
}

/**
 * One tracked position of the erase polygon. `t` is output-local seconds
 * inside the segment (0 .. segment duration); `points` are percent of
 * frame, same convention as the static `Segment.erase`.
 */
export type EraseKey = { t: number; points: PenPoint[] };

const clamp100 = (v: number) => (Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0);

/** Sort keys by time, clamp them into the segment, drop degenerate ones. */
export function normalizeEraseKeys(keys: EraseKey[], durSec: number): EraseKey[] {
  const maxT = Number.isFinite(durSec) && durSec > 0 ? durSec : 0;
  const clean = (keys ?? [])
    .filter((k) => k && Array.isArray(k.points) && k.points.length >= 3 && Number.isFinite(k.t))
    .map((k) => ({
      t: Math.min(maxT, Math.max(0, k.t)),
      points: k.points.map((p) => ({ x: clamp100(p.x), y: clamp100(p.y) })),
    }))
    .sort((a, b) => a.t - b.t);
  const out: EraseKey[] = [];
  for (const k of clean) {
    const last = out[out.length - 1];
    // Keys closer than 50ms collapse into one (the later one wins).
    if (last && k.t - last.t < 0.05) out[out.length - 1] = k;
    else out.push(k);
  }
  return out;
}

/**
 * The erase polygon at output-local time `t`: tracked keys win over the
 * static polygon. Before the first key / after the last key the nearest
 * key holds; between keys with matching vertex counts the polygon is
 * lerped point by point, otherwise the nearer key is used as-is.
 */
export function erasePolygonAt(
  keys: EraseKey[] | undefined,
  fallback: PenPoint[] | undefined,
  t: number,
): PenPoint[] | undefined {
  const valid = (keys ?? []).filter((k) => k?.points?.length >= 3);
  if (valid.length === 0) {
    return fallback && fallback.length >= 3 ? fallback : undefined;
  }
  const tt = Number.isFinite(t) ? t : 0;
  if (tt <= valid[0].t) return valid[0].points;
  const last = valid[valid.length - 1];
  if (tt >= last.t) return last.points;
  for (let i = 1; i < valid.length; i++) {
    const b = valid[i];
    if (tt <= b.t) {
      const a = valid[i - 1];
      if (a.points.length !== b.points.length) {
        return tt - a.t <= b.t - tt ? a.points : b.points;
      }
      const span = Math.max(1e-6, b.t - a.t);
      const f = (tt - a.t) / span;
      return a.points.map((p, j) => ({
        x: p.x + (b.points[j].x - p.x) * f,
        y: p.y + (b.points[j].y - p.y) * f,
      }));
    }
  }
  return last.points;
}

/** True when a segment has anything to erase (tracked keys or static). */
export function hasErase(
  seg: { erase?: PenPoint[]; eraseKeys?: EraseKey[] } | null | undefined,
): boolean {
  if (!seg) return false;
  if ((seg.erase?.length ?? 0) >= 3) return true;
  return (seg.eraseKeys ?? []).some((k) => k?.points?.length >= 3);
}

/** Shift every point by percent-of-frame deltas, clamped to the frame. */
export function translatePoints(
  points: PenPoint[],
  dxPct: number,
  dyPct: number,
): PenPoint[] {
  return points.map((p) => ({
    x: clamp100(p.x + dxPct),
    y: clamp100(p.y + dyPct),
  }));
}

/** Grayscale frame used by the template matcher (row-major, 0-255). */
export type GrayImage = { data: Uint8Array; w: number; h: number };

/** Copy a tw×th patch centred at (cx, cy), clamped fully inside the frame. */
export function extractTemplate(
  frame: GrayImage,
  cx: number,
  cy: number,
  tw: number,
  th: number,
): GrayImage | null {
  const w = Math.floor(tw);
  const h = Math.floor(th);
  if (w < 4 || h < 4 || w > frame.w || h > frame.h) return null;
  let x0 = Math.round(cx - w / 2);
  let y0 = Math.round(cy - h / 2);
  x0 = Math.max(0, Math.min(frame.w - w, x0));
  y0 = Math.max(0, Math.min(frame.h - h, y0));
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const src = (y0 + y) * frame.w + x0;
    data.set(frame.data.subarray(src, src + w), y * w);
  }
  return { data, w, h };
}

/**
 * Find the template near (cx, cy) — its centre — in a frame by mean
 * absolute difference. Coarse-to-fine search; `score` is 0 (identical)
 * to 255 (opposite). Returns null when nothing fits inside the frame.
 */
export function matchTemplate(
  tpl: GrayImage,
  frame: GrayImage,
  cx: number,
  cy: number,
  radius: number,
): { cx: number; cy: number; score: number } | null {
  const { w: tw, h: th } = tpl;
  if (tw < 4 || th < 4 || tw > frame.w || th > frame.h) return null;
  const scoreAt = (x0: number, y0: number): number => {
    let sum = 0;
    for (let y = 0; y < th; y++) {
      const tRow = y * tw;
      const fRow = (y0 + y) * frame.w + x0;
      for (let x = 0; x < tw; x++) {
        sum += Math.abs(tpl.data[tRow + x] - frame.data[fRow + x]);
      }
    }
    return sum / (tw * th);
  };
  const clampTl = (v: number, max: number) => Math.max(0, Math.min(max, v));
  let best: { x: number; y: number; score: number } | null = null;
  const scan = (ccx: number, ccy: number, r: number, step: number) => {
    for (let dy = -r; dy <= r; dy += step) {
      for (let dx = -r; dx <= r; dx += step) {
        const x0 = Math.round(clampTl(ccx - tw / 2 + dx, frame.w - tw));
        const y0 = Math.round(clampTl(ccy - th / 2 + dy, frame.h - th));
        const s = scoreAt(x0, y0);
        if (!best || s < best.score) best = { x: x0, y: y0, score: s };
      }
    }
  };
  scan(cx, cy, Math.max(0, Math.round(radius)), 2);
  if (!best) return null;
  const b = best as { x: number; y: number; score: number };
  // Refine at single-pixel steps around the coarse winner.
  scan(b.x + tw / 2, b.y + th / 2, 2, 1);
  const r = best as { x: number; y: number; score: number };
  return { cx: r.x + tw / 2, cy: r.y + th / 2, score: r.score };
}
