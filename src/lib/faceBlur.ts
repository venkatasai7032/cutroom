/**
 * Tracked face-blur: turns per-frame face samples (from the on-device
 * FaceLandmarker via `trackFace`) into a smooth blur patch that follows
 * the face. The patch is stored on the clip segment; preview and export
 * both draw it with the same `drawBlurPatch` so WYSIWYG holds.
 */
import type { SubjectSample } from "./reframe";

export type BlurPatchPoint = {
  /** Seconds relative to the segment start (source offset applied). */
  t: number;
  /** Patch centre, 0-1 of frame width/height. */
  cx: number;
  cy: number;
  /** Patch half-width, 0-1 of frame width (height uses same fraction). */
  r: number;
  /** True when a face was actually detected at this sample. */
  present: boolean;
};

export type BlurTrackOptions = {
  /** Multiply the detected face size (1 = tight, 1.4 = margin). */
  sizeMul?: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Convert face-centre samples into a smoothed patch track. Samples with
 * no face (coverage 0) hold the last known position; smoothing runs over
 * the present samples so a single stray detection can't yank the patch.
 * Returns [] when no face was ever detected.
 */
export function blurTrack(
  samples: SubjectSample[],
  opts: BlurTrackOptions = {},
): BlurPatchPoint[] {
  const sizeMul = Math.min(3, Math.max(0.5, opts.sizeMul ?? 1.3));
  const present = samples.filter((s) => s.coverage > 0);
  if (!present.length) return [];

  const pts: BlurPatchPoint[] = samples.map((s) => {
    if (s.coverage <= 0) {
      return { t: s.t, cx: 0.5, cy: 0.5, r: 0.12, present: false };
    }
    // coverage is bbox area fraction; sqrt gives a side-length estimate.
    const side = Math.sqrt(Math.min(1, s.coverage));
    return {
      t: s.t,
      cx: clamp01(s.cx),
      cy: clamp01(s.cy),
      r: Math.min(0.5, Math.max(0.04, (side / 2) * sizeMul)),
      present: true,
    };
  });

  // Smooth cx/cy/r over present samples (window 3).
  const smoothed = pts.map((p, i) => {
    if (!p.present) return p;
    let cx = 0;
    let cy = 0;
    let r = 0;
    let n = 0;
    for (let k = i - 1; k <= i + 1; k++) {
      const q = pts[k];
      if (q?.present) {
        cx += q.cx;
        cy += q.cy;
        r += q.r;
        n++;
      }
    }
    return n ? { ...p, cx: cx / n, cy: cy / n, r: r / n } : p;
  });

  // Hold-fill missing samples from nearest present neighbour.
  let last: BlurPatchPoint | null = null;
  for (let i = 0; i < smoothed.length; i++) {
    const p = smoothed[i]!;
    if (p.present) {
      last = p;
    } else if (last) {
      smoothed[i] = { ...p, cx: last.cx, cy: last.cy, r: last.r };
    }
  }
  // Leading misses: fill from the first present sample.
  const firstPresent = smoothed.find((p) => p.present);
  if (firstPresent) {
    for (let i = 0; i < smoothed.length && !smoothed[i]!.present; i++) {
      smoothed[i] = {
        ...smoothed[i]!,
        cx: firstPresent.cx,
        cy: firstPresent.cy,
        r: firstPresent.r,
      };
    }
  }
  return smoothed;
}

/** Interpolated patch at a segment-relative time. */
export function patchAt(
  patch: BlurPatchPoint[],
  relT: number,
): { cx: number; cy: number; r: number; present: boolean } | null {
  if (!patch.length) return null;
  if (relT <= patch[0]!.t) {
    const p = patch[0]!;
    return { cx: p.cx, cy: p.cy, r: p.r, present: p.present };
  }
  const lastP = patch[patch.length - 1]!;
  if (relT >= lastP.t) {
    return { cx: lastP.cx, cy: lastP.cy, r: lastP.r, present: lastP.present };
  }
  for (let i = 1; i < patch.length; i++) {
    if (patch[i]!.t >= relT) {
      const a = patch[i - 1]!;
      const b = patch[i]!;
      const span = Math.max(1e-6, b.t - a.t);
      const f = (relT - a.t) / span;
      return {
        cx: a.cx + (b.cx - a.cx) * f,
        cy: a.cy + (b.cy - a.cy) * f,
        r: a.r + (b.r - a.r) * f,
        present: a.present || b.present,
      };
    }
  }
  return { cx: lastP.cx, cy: lastP.cy, r: lastP.r, present: lastP.present };
}

/**
 * Draw the pixelated blur patch for the given segment-relative time.
 * Pixelation (downscale → upscale with smoothing off) reads clearly as
 * "blurred" in both preview and export. A soft dark halo hides the edge.
 */
export function drawBlurPatch(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  patch: BlurPatchPoint[] | undefined,
  relT: number,
): void {
  if (!patch?.length) return;
  const p = patchAt(patch, relT);
  if (!p || !p.present) return;
  const cx = p.cx * width;
  const cy = p.cy * height;
  const r = Math.max(6, p.r * width);
  ctx.save();
  // Clip to an ellipse around the face.
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.85, 0, 0, Math.PI * 2);
  ctx.clip();
  const x0 = Math.max(0, cx - r);
  const y0 = Math.max(0, cy - r * 0.85);
  const w = Math.min(width - x0, r * 2);
  const h = Math.min(height - y0, r * 1.7);
  // Pixelate: shrink into a tiny offscreen then stretch back chunky.
  const tmp = document.createElement("canvas");
  const tw = Math.max(4, Math.round(w / 14));
  const th = Math.max(4, Math.round(h / 14));
  tmp.width = tw;
  tmp.height = th;
  const tctx = tmp.getContext("2d");
  if (!tctx) {
    ctx.restore();
    return;
  }
  tctx.drawImage(ctx.canvas, x0, y0, w, h, 0, 0, tw, th);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, tw, th, x0, y0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.restore();
  // Soft edge halo.
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 1.05);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.05, r * 1.05 * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
