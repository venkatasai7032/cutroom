/** Frame-to-frame motion estimation and smoothing for the on-device stabilizer. */

export type Shift = { dx: number; dy: number };

/**
 * Best translation between two luma frames, as the displacement of the content
 * from `a` to `b` (positive = content moved right/down).
 */
export function estimateShift(
  a: Float32Array,
  b: Float32Array,
  w: number,
  h: number,
  maxShift = 6
): Shift {
  const m = Math.max(0, Math.round(maxShift));
  let bestDx = 0;
  let bestDy = 0;
  let best = Infinity;
  for (let dy = -m; dy <= m; dy++) {
    for (let dx = -m; dx <= m; dx++) {
      const x0 = Math.max(0, dx);
      const x1 = Math.min(w, w + dx);
      const y0 = Math.max(0, dy);
      const y1 = Math.min(h, h + dy);
      if (x1 - x0 < 8 || y1 - y0 < 8) continue;
      let sad = 0;
      let n = 0;
      for (let y = y0; y < y1; y += 2) {
        const rowA = y * w;
        const rowB = (y - dy) * w;
        for (let x = x0; x < x1; x += 2) {
          sad += Math.abs(a[rowA + x] - b[rowB + x - dx]);
          n++;
        }
      }
      const score = sad / Math.max(1, n);
      if (score < best) {
        best = score;
        bestDx = -dx;
        bestDy = -dy;
      }
    }
  }
  return { dx: bestDx, dy: bestDy };
}

/** Cumulative camera path from per-frame displacements. */
export function cumulative(shifts: Shift[]): Shift[] {
  const out: Shift[] = [];
  let dx = 0;
  let dy = 0;
  for (const s of shifts) {
    dx += s.dx;
    dy += s.dy;
    out.push({ dx, dy });
  }
  return out;
}

/** Centred moving average; edges use a smaller window. */
export function smoothPath(path: Shift[], window = 9): Shift[] {
  const w = Math.max(1, Math.round(window));
  const half = Math.floor(w / 2);
  return path.map((_, i) => {
    const from = Math.max(0, i - half);
    const to = Math.min(path.length - 1, i + half);
    let dx = 0;
    let dy = 0;
    for (let j = from; j <= to; j++) {
      dx += path[j].dx;
      dy += path[j].dy;
    }
    const n = to - from + 1;
    return { dx: dx / n, dy: dy / n };
  });
}

/** How far each frame has to move to sit on the smoothed path. */
export function corrections(path: Shift[], smoothed: Shift[]): Shift[] {
  return path.map((p, i) => ({
    dx: smoothed[i].dx - p.dx,
    dy: smoothed[i].dy - p.dy,
  }));
}

export function maxShiftOf(shifts: Shift[]): number {
  return shifts.reduce((m, s) => Math.max(m, Math.hypot(s.dx, s.dy)), 0);
}

export type StabilizeKey = {
  t: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  ease: "linear";
};

/**
 * Turns corrections (in pixels of the analysis frame) into transform keyframes
 * in percent of the frame, capped so the picture never slides off.
 */
export function keysFromCorrections(
  corr: Shift[],
  times: number[],
  w: number,
  h: number,
  opts: { maxPct?: number; maxKeys?: number; baseRotation?: number } = {}
): StabilizeKey[] {
  const maxPct = opts.maxPct ?? 8;
  const maxKeys = Math.max(2, opts.maxKeys ?? 24);
  const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
  const pts = corr.map((c, i) => ({
    t: times[i] ?? i,
    x: clamp((c.dx / Math.max(1, w)) * 100, maxPct),
    y: clamp((c.dy / Math.max(1, h)) * 100, maxPct),
  }));
  if (pts.length === 0) return [];
  // Thin to `maxKeys` while always keeping the first and last sample.
  const step = Math.max(1, Math.ceil(pts.length / maxKeys));
  const picked = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
  const zoom = 1 + Math.min(0.12, (maxShiftOf(corr) / Math.max(1, Math.min(w, h))) * 1.2);
  return picked.map((p) => ({
    t: Math.max(0, p.t),
    x: p.x,
    y: p.y,
    scale: zoom,
    rotation: opts.baseRotation ?? 0,
    ease: "linear" as const,
  }));
}
