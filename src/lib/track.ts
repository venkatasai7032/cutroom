/**
 * Motion tracking on the device.
 *
 * A small template (the patch around the point the user picked) is matched in
 * every following frame with normalised cross-correlation, searching a window
 * around the last known position. The result is a path of normalised points
 * that the editor turns into keyframes, so a logo or caption can follow a
 * subject without any cloud service.
 */

export type GrayFrame = {
  /** Luma values 0 - 1, row major. */
  data: Float32Array;
  w: number;
  h: number;
};

export type TrackPoint = { x: number; y: number; score: number };

/** RGBA bytes -> luma frame (Rec. 709). */
export function toGray(rgba: Uint8ClampedArray, w: number, h: number): GrayFrame {
  const data = new Float32Array(w * h);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
    data[p] =
      (0.2126 * (rgba[i] ?? 0) + 0.7152 * (rgba[i + 1] ?? 0) + 0.0722 * (rgba[i + 2] ?? 0)) /
      255;
  }
  return { data, w, h };
}

export function cropGray(
  frame: GrayFrame,
  x: number,
  y: number,
  w: number,
  h: number
): Float32Array {
  const out = new Float32Array(Math.max(1, w * h));
  let p = 0;
  for (let j = 0; j < h; j++) {
    const sy = Math.min(frame.h - 1, Math.max(0, y + j));
    for (let i = 0; i < w; i++) {
      const sx = Math.min(frame.w - 1, Math.max(0, x + i));
      out[p++] = frame.data[sy * frame.w + sx] ?? 0;
    }
  }
  return out;
}

/** Normalised cross-correlation of two equal length patches (-1 .. 1). */
export function ncc(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) {
    ma += a[i]!;
    mb += b[i]!;
  }
  ma /= n;
  mb /= n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const va = a[i]! - ma;
    const vb = b[i]! - mb;
    num += va * vb;
    da += va * va;
    db += vb * vb;
  }
  const den = Math.sqrt(da * db);
  return den < 1e-9 ? 0 : num / den;
}

/**
 * Best match for `template` inside `frame`, searching `radius` pixels around
 * `around`. Coarse steps first, then a fine pass around the winner.
 */
export function findOffset(
  frame: GrayFrame,
  template: Float32Array,
  tw: number,
  th: number,
  around: { x: number; y: number },
  radius: number,
  coarse = 4
): { x: number; y: number; score: number } {
  const clampX = (v: number) => Math.max(0, Math.min(frame.w - tw, Math.round(v)));
  const clampY = (v: number) => Math.max(0, Math.min(frame.h - th, Math.round(v)));
  let best = { x: clampX(around.x), y: clampY(around.y), score: -Infinity };
  const tryAt = (x: number, y: number) => {
    const cx = clampX(x);
    const cy = clampY(y);
    const score = ncc(template, cropGray(frame, cx, cy, tw, th));
    if (score > best.score) best = { x: cx, y: cy, score };
  };

  const step = Math.max(1, Math.round(coarse));
  for (let dy = -radius; dy <= radius; dy += step) {
    for (let dx = -radius; dx <= radius; dx += step) {
      tryAt(around.x + dx, around.y + dy);
    }
  }
  const seed = best;
  for (
    let dy = -(step - 1);
    dy <= step - 1;
    dy++
  ) {
    for (let dx = -(step - 1); dx <= step - 1; dx++) {
      tryAt(seed.x + dx, seed.y + dy);
    }
  }
  return best;
}

/**
 * Tracks the patch at `start` through every frame.
 *
 * `box` is the template size as a fraction of the frame width, `radius` the
 * per-frame search radius in pixels (motion bigger than this is lost, which is
 * what keeps a cut from hijacking the track).
 */
export function trackSubject(
  frames: GrayFrame[],
  opts: { start?: { x: number; y: number }; box?: number; radius?: number }
): TrackPoint[] {
  if (frames.length === 0) return [];
  const first = frames[0]!;
  const box = Math.max(8, Math.round((opts.box ?? 0.18) * first.w));
  const half = Math.floor(box / 2);
  const cx = Math.round((opts.start?.x ?? 0.5) * first.w);
  const cy = Math.round((opts.start?.y ?? 0.5) * first.h);
  const radius = Math.max(1, Math.round(opts.radius ?? first.w * 0.12));

  let tx = Math.max(0, Math.min(first.w - box, cx - half));
  let ty = Math.max(0, Math.min(first.h - box, cy - half));
  const template = cropGray(first, tx, ty, box, box);

  const out: TrackPoint[] = [];
  let lost = 0;
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i]!;
    if (i > 0) {
      const found = findOffset(frame, template, box, box, { x: tx, y: ty }, radius);
      if (found.score < 0.35) {
        // Too little correlation: keep the previous position for a few frames,
        // then accept the new one so a slow pan is not lost forever.
        lost++;
        if (lost < 3) {
          out.push({
            x: (tx + half) / frame.w,
            y: (ty + half) / frame.h,
            score: found.score,
          });
          continue;
        }
      }
      lost = 0;
      tx = found.x;
      ty = found.y;
    }
    out.push({ x: (tx + half) / frame.w, y: (ty + half) / frame.h, score: i === 0 ? 1 : 0 });
  }
  return out;
}

/** Moving average of the path, keeping the first and last points exact. */
export function smoothTrack(points: TrackPoint[], window = 3): TrackPoint[] {
  if (points.length < 3 || window < 2) return points;
  const half = Math.floor(window / 2);
  return points.map((p, i) => {
    if (i === 0 || i === points.length - 1) return p;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let k = Math.max(0, i - half); k <= Math.min(points.length - 1, i + half); k++) {
      sx += points[k]!.x;
      sy += points[k]!.y;
      n++;
    }
    return { x: sx / n, y: sy / n, score: p.score };
  });
}

/** Turns normalised centres into overlay keyframe positions (percent). */
export function toPercentPath(
  points: TrackPoint[]
): { x: number; y: number }[] {
  return points.map((p) => ({
    x: Math.round(p.x * 1000) / 10,
    y: Math.round(p.y * 1000) / 10,
  }));
}
