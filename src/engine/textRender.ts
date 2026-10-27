import type { TextOverlay } from "../store/editorStore";
import { textAnimState } from "../lib/animation";

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number
): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const test = line ? line + " " + word : word;
      if (line && ctx.measureText(test).width > maxW) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

export function drawAnimatedText(
  ctx: CanvasRenderingContext2D,
  tx: TextOverlay,
  W: number,
  H: number,
  t: number
) {
  const a = textAnimState(tx, t);
  if (a.opacity <= 0.001) return;
  const px = (H * tx.size) / 100;

  ctx.save();
  ctx.font = `${tx.bold ? 700 : 400} ${px}px ${tx.font}`;
  ctx.fillStyle = tx.color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = Math.max(2, H * 0.008);
  ctx.shadowOffsetY = Math.max(1, H * 0.003);
  ctx.globalAlpha = a.opacity;
  ctx.translate((tx.x / 100) * W, (tx.y / 100) * H + (a.dy / 100) * H);
  ctx.scale(a.scale, a.scale);

  const lines = wrapLines(ctx, tx.text, W * 0.95);
  const lh = px * 1.25;
  const top = -((lines.length - 1) * lh) / 2;
  let remaining = Math.ceil(
    lines.reduce((n, l) => n + l.length, 0) * a.chars
  );
  lines.forEach((ln, i) => {
    const width = ctx.measureText(ln).width;
    const shown = ln.slice(0, Math.max(0, remaining));
    remaining -= ln.length;
    if (shown) ctx.fillText(shown, -width / 2, top + i * lh);
  });
  ctx.restore();
}