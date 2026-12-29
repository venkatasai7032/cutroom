import type { TextOverlay } from "../store/editorStore";
import { textAnimState } from "../lib/animation.ts";
import {
  activeWordIndex,
  resolveTextStyle,
  timedWords,
  type TimedWord,
} from "../lib/textStyles.ts";

export type TextRect = { x: number; y: number; w: number; h: number };

type Word = TimedWord & { width: number };
type Line = { words: Word[]; width: number };

const SPACE = 1;

/** Font families bundled for Telugu / Devanagari captions + display fonts. */
const TEXT_FONT_FAMILIES = [
  "Noto Sans Telugu",
  "Noto Sans Devanagari",
  "Noto Sans Tamil",
  "Noto Sans Kannada",
  "Noto Sans Malayalam",
  "Noto Sans Bengali",
  "Bebas Neue",
  "Poppins",
  "Montserrat",
];

/** Kick off font loading as soon as the renderer module is imported so the
 *  fonts are ready before the first preview frame or export frame is drawn. */
let textFontsReady: Promise<void>;
if (typeof document !== "undefined" && "fonts" in document) {
  textFontsReady = ensureFontsLoaded(TEXT_FONT_FAMILIES).catch(() => undefined);
} else {
  textFontsReady = Promise.resolve();
}

/** Awaits the bundled text fonts before measuring / drawing canvas text. */
export async function loadTextFonts(): Promise<void> {
  await textFontsReady;
}

function flushLine(lines: Line[], line: Line) {
  if (line.words.length > 0) lines.push(line);
  return { words: [], width: 0 };
}

function layoutLines(
  ctx: CanvasRenderingContext2D,
  words: Word[],
  maxW: number,
  spaceW: number
): Line[] {
  const lines: Line[] = [];
  let line: Line = { words: [], width: 0 };
  for (const w of words) {
    const add = line.words.length ? spaceW + w.width : w.width;
    if (
      line.words.length > 0 &&
      (w.breakBefore || line.width + add > maxW)
    ) {
      line = flushLine(lines, line);
    }
    if (w.width > maxW) {
      // Word is wider than the line: split it into grapheme clusters so we
      // never break inside a Telugu / Devanagari conjunct or vowel sign.
      const clusters = splitGraphemes(w.text);
      let clusterLine: Line = { words: [], width: 0 };
      for (const g of clusters) {
        const gw = ctx.measureText(g).width;
        const gadd = clusterLine.words.length ? spaceW + gw : gw;
        if (clusterLine.words.length > 0 && clusterLine.width + gadd > maxW) {
          clusterLine = flushLine(lines, clusterLine);
        }
        clusterLine.words.push({ ...w, text: g, width: gw });
        clusterLine.width += gadd;
      }
      line = flushLine(lines, clusterLine);
    } else {
      line.words.push(w);
      line.width += add;
    }
  }
  flushLine(lines, line);
  return lines;
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function lightColor(hex: string): boolean {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draws a text / caption overlay on a canvas. The exact same function powers
 * the live preview and the exported video, so what you see is what you get.
 *
 * Returns the on screen bounding box (useful for hit testing in the preview).
 */
export function drawAnimatedText(
  ctx: CanvasRenderingContext2D,
  tx: TextOverlay,
  W: number,
  H: number,
  t: number
): TextRect | null {
  if (t < tx.start || t >= tx.start + tx.duration) return null;
  const anim = textAnimState(tx, t);
  if (anim.opacity <= 0.001) return null;
  const st = resolveTextStyle(tx);
  let px = (H * tx.size) / 100;
  if (px < 2) return null;

  ctx.save();
  const applyFont = (size: number) => {
    ctx.font = `${tx.bold ? 700 : 400} ${size}px ${tx.font}`;
    const spacingPx = (st.letterSpacing / 100) * size;
    try {
      (
        ctx as CanvasRenderingContext2D & { letterSpacing: string }
      ).letterSpacing = `${spacingPx.toFixed(2)}px`;
    } catch {
      // letterSpacing is not supported everywhere; text still renders.
    }
  };
  applyFont(px);
  const maxW = W * 0.92;
  const maxLines = 3;
  const measureWords = (): Word[] =>
    timedWords(tx).map((w) => ({
      ...w,
      width: ctx.measureText(w.text).width,
    }));

  let words = measureWords();
  if (words.length === 0) {
    ctx.restore();
    return null;
  }
  // Auto-fit: shrink long captions until every word and line fits the frame.
  if (tx.autofit !== false) {
    for (let i = 0; i < 12; i++) {
      const space = ctx.measureText(" ").width;
      const lines = layoutLines(ctx, words, maxW, space);
      const fits =
        lines.length <= maxLines && words.every((w) => w.width <= maxW);
      if (fits || (px * 100) / H <= 2.5) break;
      px *= 0.93;
      applyFont(px);
      words = measureWords();
    }
  }
  const spaceW = ctx.measureText(" ").width;
  const lines = layoutLines(ctx, words, maxW, spaceW);
  const lh = px * st.lineHeight;
  const blockW = Math.max(...lines.map((l) => l.width), 1);
  const blockH = lines.length * lh;
  const top = -((lines.length - 1) * lh) / 2;

  const cx = (tx.x / 100) * W + (anim.dx / 100) * W;
  const cy = (tx.y / 100) * H + (anim.dy / 100) * H;
  ctx.translate(cx, cy);
  ctx.scale(anim.scale, anim.scale);
  if (anim.rotation) ctx.rotate((anim.rotation * Math.PI) / 180);
  if (anim.blur > 0.01) ctx.filter = `blur(${((anim.blur / 100) * px).toFixed(2)}px)`;
  ctx.globalAlpha = anim.opacity;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const padX = px * 0.28;
  const radius = px * 0.2;

  // Background plates, one per line, like CapCut / Premiere captions.
  if (st.bgOpacity > 0) {
    ctx.save();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = hexToRgba(st.bgColor, st.bgOpacity / 100);
    lines.forEach((line, i) => {
      const y = top + i * lh;
      const lx =
        st.align === "left"
          ? -blockW / 2
          : st.align === "right"
            ? blockW / 2 - line.width
            : -line.width / 2;
      roundRect(
        ctx,
        lx - padX,
        y - lh / 2,
        line.width + padX * 2,
        lh,
        radius
      );
      ctx.fill();
    });
    ctx.restore();
  }

  const totalChars =
    words.reduce((n, w) => n + w.text.length, 0) +
    Math.max(0, words.length - 1);
  let budget =
    anim.chars >= 1 ? Number.POSITIVE_INFINITY : Math.ceil(totalChars * anim.chars);

  const timed = timedWords(tx);
  const local = t - tx.start;
  const active = st.karaoke ? activeWordIndex(timed, local) : -1;

  const shadowStrength = st.shadow / 100;
  const shadowBlur = Math.max(0, H * 0.014 * shadowStrength);
  const shadowOffset = H * 0.004 * shadowStrength;

  ctx.fillStyle = tx.color;
  lines.forEach((line, li) => {
    const y = top + li * lh;
    let x =
      st.align === "left"
        ? -blockW / 2
        : st.align === "right"
          ? blockW / 2 - line.width
          : -line.width / 2;

    for (let i = 0; i < line.words.length; i++) {
      const word = line.words[i];
      let label = word.text;
      if (budget <= 0) label = "";
      else if (label.length > budget) label = label.slice(0, budget);
      budget -= word.text.length + SPACE;

      if (label) {
        const isActive = word.index === active;
        const pending = st.karaoke && word.start > local;
        const activeColor =
          st.karaokeStyle === "color" ||
          st.karaokeStyle === "pop" ||
          st.karaokeStyle === "underline";

        ctx.save();
        if (pending) ctx.globalAlpha *= 0.55;

        if (isActive && st.karaokeStyle === "box") {
          ctx.save();
          ctx.shadowColor = "transparent";
          ctx.fillStyle = hexToRgba(st.karaokeColor, 0.95);
          roundRect(
            ctx,
            x - padX * 0.7,
            y - lh / 2,
            word.width + padX * 1.4,
            lh,
            radius * 0.8
          );
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = lightColor(st.karaokeColor) ? "#111111" : "#ffffff";
        } else if (isActive && activeColor) {
          ctx.fillStyle = st.karaokeColor;
        } else {
          ctx.fillStyle = tx.color;
        }

        if (isActive && st.karaokeStyle === "pop") {
          const k = 1.14;
          ctx.translate(x + word.width / 2, y);
          ctx.scale(k, k);
          ctx.translate(-(x + word.width / 2), -y);
        }

        if (st.strokeWidth > 0.05) {
          ctx.save();
          ctx.shadowColor = "transparent";
          ctx.strokeStyle = st.strokeColor;
          ctx.lineWidth = (st.strokeWidth / 100) * px;
          ctx.strokeText(label, x, y);
          ctx.restore();
        }

        if (shadowBlur > 0.2) {
          ctx.shadowColor = "rgba(0,0,0,0.85)";
          ctx.shadowBlur = shadowBlur;
          ctx.shadowOffsetY = shadowOffset;
        } else {
          ctx.shadowColor = "transparent";
        }
        ctx.fillText(label, x, y);
        ctx.shadowColor = "transparent";

        if (isActive && st.karaokeStyle === "underline") {
          ctx.fillStyle = st.karaokeColor;
          roundRect(
            ctx,
            x,
            y + lh * 0.34,
            word.width,
            Math.max(2, px * 0.08),
            px * 0.04
          );
          ctx.fill();
        }
        ctx.restore();
      }
      x += word.width + spaceW;
    }
  });

  ctx.restore();

  const bw = blockW * anim.scale;
  const bh = blockH * anim.scale;
  return { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
}

/** Await document.fonts.load() for each font family before canvas text render/export. */
export async function ensureFontsLoaded(families: string[]): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) return;
  const unique = Array.from(new Set(families.filter(Boolean)));
  await Promise.all(
    unique.map((f) => document.fonts.load(`16px "${f}"`).catch(() => []))
  );
}

/** Split text into grapheme clusters (safe for Telugu/Devanagari conjuncts). */
export function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(seg.segment(text), (x) => x.segment);
  }
  return Array.from(text);
}
