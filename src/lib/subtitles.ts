/**
 * Subtitle helpers: caption style presets, balanced line wrapping and an
 * auto-fit that shrinks long captions until they sit inside the safe area.
 */
import type { TextOverlay } from "../store/editorStore";

export type CaptionPreset = {
  id: string;
  label: string;
  swatch: { bg: string; fg: string; stroke?: string };
  patch: Partial<Omit<TextOverlay, "id" | "text" | "start" | "duration">>;
};

/** Styles that read well at phone size, all rendered by the same text engine. */
export const CAPTION_PRESETS: CaptionPreset[] = [
  {
    id: "broadcast",
    label: "Broadcast",
    swatch: { bg: "#0f172a", fg: "#ffffff", stroke: "#000000" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 6,
      bgOpacity: 0,
      shadow: 40,
      uppercase: false,
      letterSpacing: 0,
      karaoke: false,
      size: 6,
    },
  },
  {
    id: "netflix",
    label: "Streaming",
    swatch: { bg: "#111111", fg: "#f8fafc" },
    patch: {
      bold: true,
      color: "#f8fafc",
      strokeWidth: 0,
      bgColor: "#000000",
      bgOpacity: 62,
      shadow: 0,
      uppercase: false,
      letterSpacing: 0,
      karaoke: false,
      size: 6,
    },
  },
  {
    id: "tiktok",
    label: "TikTok bold",
    swatch: { bg: "#ff2d55", fg: "#ffffff", stroke: "#000000" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 10,
      bgOpacity: 0,
      shadow: 70,
      uppercase: true,
      letterSpacing: 1,
      karaoke: false,
      size: 7,
    },
  },
  {
    id: "karaoke-gold",
    label: "Karaoke gold",
    swatch: { bg: "#0b0b0b", fg: "#ffd400", stroke: "#000000" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 7,
      bgOpacity: 0,
      shadow: 55,
      uppercase: true,
      karaoke: true,
      karaokeColor: "#ffd400",
      karaokeStyle: "color",
      size: 7,
    },
  },
  {
    id: "karaoke-box",
    label: "Karaoke box",
    swatch: { bg: "#22d3ee", fg: "#0a0a0a" },
    patch: {
      bold: true,
      color: "#0a0a0a",
      strokeWidth: 0,
      bgColor: "#22d3ee",
      bgOpacity: 92,
      shadow: 0,
      uppercase: false,
      karaoke: true,
      karaokeColor: "#ffffff",
      karaokeStyle: "box",
      size: 6,
    },
  },
  {
    id: "editorial",
    label: "Editorial",
    swatch: { bg: "#1c1917", fg: "#fef3c7", stroke: "#000000" },
    patch: {
      bold: false,
      color: "#fef3c7",
      strokeColor: "#000000",
      strokeWidth: 3,
      bgOpacity: 0,
      shadow: 25,
      uppercase: false,
      letterSpacing: 2,
      karaoke: false,
      size: 5.5,
    },
  },
];

/** Rough width of a string at a font size, in pixels (used for tests / fallbacks). */
export function approxMeasure(text: string, px: number): number {
  let units = 0;
  for (const ch of text) {
    if (ch === " ") units += 0.28;
    else if (/[ilIjtf.,;:'!|]/.test(ch)) units += 0.32;
    else if (/[mwMW@%]/.test(ch)) units += 0.92;
    else if (/[A-Z0-9]/.test(ch)) units += 0.62;
    else units += 0.54;
  }
  return units * px;
}

/** Greedy wrap into at most `maxChars` per line, keeping words whole. */
export function wrapByChars(text: string, maxChars: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > Math.max(1, maxChars) && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Balanced split: dynamic-programming line breaking that keeps every line
 * inside `maxChars` while making the lines as even as possible. Trailing edits
 * would otherwise leave a caption with one long and one short line.
 */
export function balanceLines(text: string, maxChars = 24): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  const words = clean.split(" ").filter(Boolean);
  if (words.length <= 1) return words;
  const cap = Math.max(1, maxChars);
  const n = words.length;
  const lens = words.map((w) => w.length);
  const cost = new Float64Array(n + 1).fill(Infinity);
  const from = new Int32Array(n + 1).fill(-1);
  cost[0] = 0;
  for (let end = 1; end <= n; end++) {
    let len = 0;
    for (let start = end - 1; start >= 0; start--) {
      len += lens[start]! + (start < end - 1 ? 1 : 0);
      if (len > cap) break;
      const slack = cap - len;
      // The last line is not padded, so it is free; everything else dislikes
      // slack, which pushes breaks towards even lines.
      const add = end === n ? 0 : slack * slack;
      const total = cost[start]! + add;
      if (total < cost[end]!) {
        cost[end] = total;
        from[end] = start;
      }
    }
  }
  if (from[n] === -1) return wrapByChars(clean, cap);
  const out: string[] = [];
  let at = n;
  while (at > 0) {
    const start = from[at]!;
    if (start < 0) return wrapByChars(clean, cap);
    out.unshift(words.slice(start, at).join(" "));
    at = start;
  }
  return out;
}

export type Measure = (text: string, px: number) => number;

/**
 * Largest font size (in percent of frame height) at which `text` fits in
 * `maxLines` lines inside `maxWidth` pixels. Never returns below `minSize`.
 */
export function autoFitSize(opts: {
  text: string;
  maxWidth: number;
  maxLines?: number;
  size: number;
  minSize?: number;
  frameH: number;
  measure?: Measure;
  lineHeight?: number;
}): number {
  const {
    text,
    maxWidth,
    maxLines = 3,
    size,
    minSize = 2.5,
    frameH,
    measure = approxMeasure,
  } = opts;
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length || maxWidth <= 0) return size;
  let px = Math.max(minSize, size) * (frameH / 100);

  for (let i = 0; i < 24; i++) {
    const space = measure(" ", px);
    const widths = words.map((w) => measure(w, px));
    let lines = 1;
    let lineW = 0;
    const overflow = widths.some((w) => w > maxWidth);
    for (let j = 0; j < words.length; j++) {
      const add = lineW > 0 ? space + widths[j]! : widths[j]!;
      if (lineW > 0 && lineW + add > maxWidth) {
        lines++;
        lineW = widths[j]!;
      } else {
        lineW += add;
      }
    }
    if (!overflow && lines <= maxLines) break;
    px *= 0.94;
    if (px * 100 / frameH <= minSize) break;
  }
  return Math.round(Math.max(minSize, (px * 100) / frameH) * 100) / 100;
}
