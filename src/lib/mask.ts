/**
 * Clip masks / shape masks — CapCut-style. A mask restricts the visible
 * region of the base video or of any overlay. Normalized to the padded
 * output frame for the base track, and to the overlay's own bounding box
 * for overlays.
 *
 * Not supported (honest caveats): feather and mask inversion.
 */

export type MaskShapeName = "rect" | "ellipse" | "heart" | "star";

export type MaskShape = {
  shape: MaskShapeName;
  /** Center x, percent of the box (0–100). */
  x: number;
  /** Center y, percent of the box (0–100). */
  y: number;
  /** Mask width, percent of the box (1–100). */
  w: number;
  /** Mask height, percent of the box (1–100). */
  h: number;
};

export const DEFAULT_MASK: MaskShape = { shape: "ellipse", x: 50, y: 50, w: 60, h: 60 };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const N_HEART = 40;

/** Unit-space shape outline, centered at 0 with radius 0.5 per axis. */
function unitPoints(shape: MaskShapeName): { x: number; y: number }[] {
  if (shape === "rect") {
    return [
      { x: -0.5, y: -0.5 },
      { x: 0.5, y: -0.5 },
      { x: 0.5, y: 0.5 },
      { x: -0.5, y: 0.5 },
    ];
  }
  if (shape === "star") {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.5 : 0.19;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return pts;
  }
  // heart — parametric cardioid, y axis negated to match screen coords
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= N_HEART; i++) {
    const t = (i / N_HEART) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
      13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push({ x: x / 34, y: -y / 34 + 0.03 });
  }
  return pts;
}

function fmt(n: number) {
  return `${Math.round(n * 1000) / 10}%`;
}

/** CSS clip-path for an element (percentages resolve against the element). */
export function maskToCss(mask: MaskShape): string {
  const x = clamp(mask.x, 0, 100);
  const y = clamp(mask.y, 0, 100);
  const w = clamp(mask.w, 1, 100);
  const h = clamp(mask.h, 1, 100);
  if (mask.shape === "ellipse") return `ellipse(${fmt(w / 2)} ${fmt(h / 2)} at ${fmt(x)} ${fmt(y)})`;
  if (mask.shape === "rect")
    return `inset(${fmt(Math.max(0, y - h / 2))} ${fmt(Math.max(0, 100 - (x + w / 2)))} ${fmt(Math.max(0, 100 - (y + h / 2)))} ${fmt(Math.max(0, x - w / 2))})`;
  const pts = unitPoints(mask.shape).map(
    (p) => `${fmt(x + (p.x * w))} ${fmt(y + (p.y * h))}`
  );
  return `polygon(${pts.join(", ")})`;
}

/** Build the mask path into a 2D context whose origin is the box CENTER. */
export function maskPathCentered(
  ctx: CanvasRenderingContext2D,
  mask: MaskShape,
  w: number,
  h: number
) {
  const cx = ((clamp(mask.x, 0, 100) - 50) / 100) * w;
  const cy = ((clamp(mask.y, 0, 100) - 50) / 100) * h;
  const mw = (clamp(mask.w, 1, 100) / 100) * w;
  const mh = (clamp(mask.h, 1, 100) / 100) * h;
  ctx.beginPath();
  if (mask.shape === "ellipse") {
    ctx.ellipse(cx, cy, Math.max(1, mw / 2), Math.max(1, mh / 2), 0, 0, Math.PI * 2);
    return;
  }
  const pts = unitPoints(mask.shape);
  pts.forEach((p, i) => {
    const px = cx + p.x * mw;
    const py = cy + p.y * mh;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

/** Build the mask path in absolute canvas coords (base video). */
export function maskPathFrame(
  ctx: CanvasRenderingContext2D,
  mask: MaskShape,
  W: number,
  H: number
) {
  const cx = (clamp(mask.x, 0, 100) / 100) * W;
  const cy = (clamp(mask.y, 0, 100) / 100) * H;
  const mw = (clamp(mask.w, 1, 100) / 100) * W;
  const mh = (clamp(mask.h, 1, 100) / 100) * H;
  ctx.beginPath();
  if (mask.shape === "ellipse") {
    ctx.ellipse(cx, cy, Math.max(1, mw / 2), Math.max(1, mh / 2), 0, 0, Math.PI * 2);
    return;
  }
  const pts = unitPoints(mask.shape);
  pts.forEach((p, i) => {
    const px = cx + p.x * mw;
    const py = cy + p.y * mh;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}
