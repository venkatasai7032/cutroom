/**
 * Optical-flow (motion-compensated) frame interpolation — pure JS, on-device.
 *
 * This is classic block-matching motion estimation (the same family as
 * MPEG-style MCFI), NOT a neural flow net (RIFE etc.). A block grid at 1/4
 * resolution finds the best-matching block in the next frame (coarse ±6
 * step 2 + refine ±2 step 1), then each output pixel pulls the two frames
 * toward the midpoint by the interpolated motion vector, with a confidence
 * fallback to a plain crossfade where matching failed.
 *
 * Honest limits: occlusions/disocclusions and very large motion can artifact
 * (double edges); detail behind occluded regions cannot be hallucinated;
 * frame spacing assumes the same 30 fps source as the rest of the exporter;
 * CPU cost is meaningful — intended for short slow-mo sections.
 */

export type GrayImage = { data: Float32Array; width: number; height: number };

export type FlowField = {
  cols: number;
  rows: number;
  /** Block size in estimation pixels. */
  block: number;
  /** Estimation resolution / source resolution (e.g. 0.25). */
  scale: number;
  /** Displacement per block, estimation pixels (multiply by 1/scale for source px). */
  vx: Float32Array;
  vy: Float32Array;
  /** Average SAD per block pixel — matching confidence (lower is better). */
  cost: Float32Array;
  /** Mean absolute deviation of the source block — texture activity.
   *  Flat blocks match everywhere; their vectors are meaningless. */
  act: Float32Array;
};

export function toGray(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Float32Array {
  const out = new Float32Array(width * height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    out[i] =
      0.2126 * rgba[j] + 0.7152 * rgba[j + 1] + 0.0722 * rgba[j + 2];
  }
  return out;
}

/** Integer-factor box downscale of a gray image (edge blocks are clamped). */
export function downscaleGray(
  g: Float32Array,
  width: number,
  height: number,
  factor: number
): GrayImage {
  if (factor <= 1) return { data: g, width, height };
  const ew = Math.max(1, Math.floor(width / factor));
  const eh = Math.max(1, Math.floor(height / factor));
  const out = new Float32Array(ew * eh);
  for (let y = 0; y < eh; y++) {
    const y0 = y * factor;
    const y1 = Math.min(height, y0 + factor);
    for (let x = 0; x < ew; x++) {
      const x0 = x * factor;
      const x1 = Math.min(width, x0 + factor);
      let sum = 0;
      for (let sy = y0; sy < y1; sy++) {
        const row = sy * width;
        for (let sx = x0; sx < x1; sx++) sum += g[row + sx];
      }
      out[y * ew + x] = sum / ((x1 - x0) * (y1 - y0));
    }
  }
  return { data: out, width: ew, height: eh };
}

function blockSad(
  a: Float32Array,
  b: Float32Array,
  w: number,
  h: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  bs: number
): number {
  let sum = 0;
  for (let y = 0; y < bs; y++) {
    const ayy = ay + y;
    const byy = by + y;
    if (ayy < 0 || byy < 0 || ayy >= h || byy >= h) return Infinity;
    const arow = ayy * w;
    const brow = byy * w;
    for (let x = 0; x < bs; x++) {
      const axx = ax + x;
      const bxx = bx + x;
      if (axx < 0 || bxx < 0 || axx >= w || bxx >= w) return Infinity;
      sum += Math.abs(a[arow + axx] - b[brow + bxx]);
    }
  }
  return sum;
}

/**
 * Estimate per-block motion from A to B (block matching, two-pass search).
 * a and b must be same-size estimation-resolution gray images.
 */
export function estimateFlow(
  a: GrayImage,
  b: GrayImage,
  opts: { block?: number; radius?: number; scale?: number } = {}
): FlowField {
  const { width: w, height: h } = a;
  const block = Math.max(2, opts.block ?? 4);
  const radius = Math.max(2, opts.radius ?? 6);
  const cols = Math.ceil(w / block);
  const rows = Math.ceil(h / block);
  const vx = new Float32Array(cols * rows);
  const vy = new Float32Array(cols * rows);
  const cost = new Float32Array(cols * rows).fill(255);
  const act = new Float32Array(cols * rows);
  const norm = block * block;

  const search = (
    i: number,
    j: number,
    from: number,
    to: number,
    step: number,
    best: { dx: number; dy: number; sad: number }
  ) => {
    const ax = i * block;
    const ay = j * block;
    for (let dy = from; dy <= to; dy += step) {
      for (let dx = from; dx <= to; dx += step) {
        const sad = blockSad(a.data, b.data, w, h, ax, ay, ax + dx, ay + dy, block);
        // Prefer the smallest-magnitude vector among near-equal matches:
        // flat blocks otherwise snap to the edge of the search range.
        const mag = dx * dx + dy * dy;
        const bestMag = best.dx * best.dx + best.dy * best.dy;
        if (
          sad < best.sad - 0.5 ||
          (sad <= best.sad + 0.5 && mag < bestMag)
        ) {
          best.dx = dx;
          best.dy = dy;
          best.sad = sad;
        }
      }
    }
  };

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      // Pass 1 — coarse scan, step 2.
      const best = { dx: 0, dy: 0, sad: Infinity };
      search(i, j, -radius, radius, 2, best);
      // Pass 2 — refine around the coarse winner (2D ±3 window covers
      // odd vectors a step-2 coarse scan can miss).
      const cx = best.dx;
      const cy = best.dy;
      const bx0 = Math.max(-radius, cx - 3);
      const bx1 = Math.min(radius, cx + 3);
      const by0 = Math.max(-radius, cy - 3);
      const by1 = Math.min(radius, cy + 3);
      const rax = i * block;
      const ray = j * block;
      for (let dy = by0; dy <= by1; dy++) {
        for (let dx = bx0; dx <= bx1; dx++) {
          const sad = blockSad(a.data, b.data, w, h, rax, ray, rax + dx, ray + dy, block);
          const mag = dx * dx + dy * dy;
          const bestMag = best.dx * best.dx + best.dy * best.dy;
          if (
            sad < best.sad - 0.5 ||
            (sad <= best.sad + 0.5 && mag < bestMag)
          ) {
            best.dx = dx;
            best.dy = dy;
            best.sad = sad;
          }
        }
      }
      const k = j * cols + i;
      vx[k] = best.dx;
      vy[k] = best.dy;
      cost[k] = Number.isFinite(best.sad) ? best.sad / norm : 255;
      // Texture activity: mean absolute deviation of the source block.
      const ax = i * block;
      const ay = j * block;
      let mean = 0;
      let n = 0;
      for (let y = 0; y < block && ay + y < h; y++) {
        for (let x = 0; x < block && ax + x < w; x++) {
          mean += a.data[(ay + y) * w + ax + x];
          n++;
        }
      }
      mean /= Math.max(1, n);
      let dev = 0;
      for (let y = 0; y < block && ay + y < h; y++) {
        for (let x = 0; x < block && ax + x < w; x++) {
          dev += Math.abs(a.data[(ay + y) * w + ax + x] - mean);
        }
      }
      act[k] = n > 0 ? dev / n : 0;
    }
  }
  return { cols, rows, block, scale: opts.scale ?? 1, vx, vy, cost, act };
}

const bilerp = (
  f: Float32Array,
  cols: number,
  rows: number,
  gx: number,
  gy: number
): number => {
  const x = gx - 0.5;
  const y = gy - 0.5;
  const i0 = Math.max(0, Math.min(cols - 1, Math.floor(x)));
  const j0 = Math.max(0, Math.min(rows - 1, Math.floor(y)));
  const i1 = Math.min(cols - 1, i0 + 1);
  const j1 = Math.min(rows - 1, j0 + 1);
  const fx = Math.max(0, Math.min(1, x - Math.floor(x)));
  const fy = Math.max(0, Math.min(1, y - Math.floor(y)));
  const a = f[j0 * cols + i0] * (1 - fx) + f[j0 * cols + i1] * fx;
  const b = f[j1 * cols + i0] * (1 - fx) + f[j1 * cols + i1] * fx;
  return a * (1 - fy) + b * fy;
};

const sampleBilinear = (
  img: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
  c: number
): number => {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const px = (xx: number, yy: number) => {
    const cx = Math.max(0, Math.min(w - 1, xx));
    const cy = Math.max(0, Math.min(h - 1, yy));
    return img[(cy * w + cx) * 4 + c];
  };
  const a = px(x0, y0) * (1 - fx) + px(x0 + 1, y0) * fx;
  const b = px(x0, y0 + 1) * (1 - fx) + px(x0 + 1, y0 + 1) * fx;
  return a * (1 - fy) + b * fy;
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Render the interpolated frame at `frac` ∈ [0,1] between A and B.
 * `field.scale` maps estimation pixels back to source pixels.
 */
export function interpolateFrame(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  width: number,
  height: number,
  field: FlowField,
  frac: number
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(a.length);
  const blockFull = field.block / field.scale;
  const back = 1 / field.scale;
  for (let y = 0; y < height; y++) {
    const gy = y / blockFull;
    for (let x = 0; x < width; x++) {
      const gx = x / blockFull;
      const vx = bilerp(field.vx, field.cols, field.rows, gx, gy) * back;
      const vy = bilerp(field.vy, field.cols, field.rows, gx, gy) * back;
      const cost = bilerp(field.cost, field.cols, field.rows, gx, gy);
      const act = bilerp(field.act, field.cols, field.rows, gx, gy);
      // Confidence: avg SAD below ~8 gray levels is trustworthy, and the
      // source block must carry some texture — flat blocks crossfade.
      const conf = clamp01(1 - (cost - 8) / 18) * clamp01((act - 6) / 18);
      const ax = x - vx * frac;
      const ay = y - vy * frac;
      const bx = x + vx * (1 - frac);
      const by = y + vy * (1 - frac);
      const o = (y * width + x) * 4;
      const pf = 1 - frac;
      for (let c = 0; c < 3; c++) {
        const wa = sampleBilinear(a, width, height, ax, ay, c);
        const wb = sampleBilinear(b, width, height, bx, by, c);
        const warped = wa * pf + wb * frac;
        const plain = a[o + c] * pf + b[o + c] * frac;
        out[o + c] = plain + (warped - plain) * conf;
      }
      out[o + 3] = 255;
    }
  }
  return out;
}
