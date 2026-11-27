import type { TextOverlay } from "../store/editorStore";
import { textAnimState } from "../lib/animation";
import { activeWordIndex } from "../lib/karaoke";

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

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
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

  const karaokeWords =
    tx.karaoke && tx.words && tx.words.length > 0 ? tx.words : null;
  const spaceW = ctx.measureText(" ").width;
  // Uniform line model: plain text uses pre-wrapped lines; karaoke lays out per word.
  let lines: string[];
  let widths: number[];
  type WordCell = { word: { text: string; offset: number; duration: number }; x: number; w: number };
  let wordLines: { cells: WordCell[]; width: number }[] | null = null;
  if (karaokeWords) {
    const maxW = W * 0.95;
    const rows: { cells: WordCell[]; width: number }[] = [];
    let cells: WordCell[] = [];
    let curW = 0;
    for (const w of karaokeWords) {
      const ww = ctx.measureText(w.text).width;
      const add = cells.length === 0 ? ww : ww + spaceW;
      if (cells.length > 0 && curW + add > maxW) {
        rows.push({ cells, width: curW });
        cells = [{ word: w, x: 0, w: ww }];
        curW = ww;
      } else {
        cells.push({ word: w, x: cells.length === 0 ? 0 : curW + spaceW, w: ww });
        curW += add;
      }
    }
    if (cells.length > 0) rows.push({ cells, width: curW });
    wordLines = rows;
    lines = rows.map((r) => r.cells.map((c) => c.word.text).join(" "));
    widths = rows.map((r) => r.width);
  } else {
    lines = wrapLines(ctx, tx.text, W * 0.95);
    widths = lines.map((ln) => ctx.measureText(ln).width);
  }
  const lh = px * 1.25;
  const top = -((lines.length - 1) * lh) / 2;
  const maxLine = Math.max(...widths, 1);

  // Caption card background (CapCut-style highlight box).
  if (tx.bg) {
    const padX = px * 0.35;
    const padY = px * 0.22;
    const boxW = Math.min(W * 0.95, maxLine + padX * 2);
    const boxH = lines.length * lh + padY * 2;
    ctx.save();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = tx.bg;
    roundRectPath(ctx, -boxW / 2, top - lh / 2 - padY, boxW, boxH, px * 0.18);
    ctx.fill();
    ctx.restore();
  }

  const stroke = Math.min(Math.max(0, tx.strokeWidth ?? 0), px * 0.3);
  if (stroke > 0) {
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.strokeStyle = tx.strokeColor ?? "#000000";
    ctx.lineWidth = stroke;
  }

  if (wordLines) {
    const local = t - tx.start;
    const active = activeWordIndex(karaokeWords!, local);
    // Flat index counter to map activeWordIndex -> (line, cell).
    let flat = 0;
    wordLines.forEach((row, i) => {
      const y = top + i * lh;
      let x = -row.width / 2;
      for (const cell of row.cells) {
        const isActive = flat === active;
        flat++;
        if (isActive) {
          const padX = px * 0.14;
          const padY = px * 0.08;
          ctx.save();
          ctx.shadowColor = "transparent";
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          ctx.fillStyle = "#facc15";
          roundRectPath(
            ctx,
            x - padX,
            y - px * 0.62 - padY,
            cell.w + padX * 2,
            px * 1.24 + padY * 2,
            px * 0.16
          );
          ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.fillStyle = "#111111";
          ctx.fillText(cell.word.text, x, y);
          ctx.restore();
        } else {
          if (stroke > 0) ctx.strokeText(cell.word.text, x, y);
          ctx.fillText(cell.word.text, x, y);
        }
        x += cell.w + spaceW;
      }
    });
    ctx.restore();
    return;
  }

  let remaining = Math.ceil(
    lines.reduce((n, l) => n + l.length, 0) * a.chars
  );
  lines.forEach((ln, i) => {
    const width = widths[i];
    const shown = ln.slice(0, Math.max(0, remaining));
    remaining -= ln.length;
    if (!shown) return;
    const y = top + i * lh;
    if (stroke > 0) ctx.strokeText(shown, -width / 2, y);
    ctx.fillText(shown, -width / 2, y);
  });
  ctx.restore();
}
