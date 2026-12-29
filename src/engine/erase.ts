/**
 * Applies a magic-erase polygon to a canvas frame. Only the polygon's
 * bounding box is read back and filled, so per-frame cost stays tied to
 * the erased area, not the whole frame. Shared by the live preview
 * (EffectVideoCanvas) and the exporter, so both erase identically.
 */
import type { PenPoint } from "../lib/pen";
import { dilateMask, eraseBounds, inpaint, polygonMask } from "../lib/erase";

export function applyErase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  points: PenPoint[] | undefined,
): void {
  if (!points || points.length < 3) return;
  const box = eraseBounds(points, w, h);
  if (!box) return;
  const img = ctx.getImageData(box.x, box.y, box.w, box.h);
  // Polygon in box-local pixel coordinates.
  const poly = points.map((p) => ({
    x: (p.x / 100) * w - box.x,
    y: (p.y / 100) * h - box.y,
  }));
  const mask = dilateMask(polygonMask(box.w, box.h, poly), box.w, box.h, 1);
  inpaint(img.data, box.w, box.h, mask);
  ctx.putImageData(img, box.x, box.y);
}
