/** Freeform pen mask points in percent of the output frame. */
export type PenPoint = { x: number; y: number };

export const clampPct = (v: number) => Math.max(0, Math.min(100, v));

export function normalizePoint(p: PenPoint): PenPoint {
  return { x: clampPct(p.x), y: clampPct(p.y) };
}

/** CSS `clip-path` for a pen mask, or undefined when it is not closed yet. */
export function penClipPath(points?: PenPoint[]): string | undefined {
  if (!points || points.length < 3) return undefined;
  const pts = points.map((p) => `${p.x.toFixed(2)}% ${p.y.toFixed(2)}%`);
  return `polygon(${pts.join(", ")})`;
}

/** SVG points string for drawing the outline while editing. */
export function penSvgPoints(points?: PenPoint[]): string {
  if (!points || points.length === 0) return "";
  return points.map((p) => `${p.x},${p.y}`).join(" ");
}

/** Traces the pen path on a 2D context sized W×H, ready for ctx.clip(). */
export function tracePen(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  points: PenPoint[]
) {
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = (p.x / 100) * W;
    const y = (p.y / 100) * H;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

/** Centers a simple rectangular pen mask (four points) on the frame. */
export function rectPen(
  x = 25,
  y = 25,
  w = 50,
  h = 50
): PenPoint[] {
  return [
    { x, y },
    { x: clampPct(x + w), y },
    { x: clampPct(x + w), y: clampPct(y + h) },
    { x, y: clampPct(y + h) },
  ];
}
