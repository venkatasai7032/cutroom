import type {
  CaptionWord,
  KaraokeStyle,
  TextAlign,
  TextOverlay,
} from "../store/editorStore";

export type TextStyleValues = {
  strokeColor: string;
  strokeWidth: number;
  bgColor: string;
  bgOpacity: number;
  align: TextAlign;
  lineHeight: number;
  letterSpacing: number;
  shadow: number;
  uppercase: boolean;
  karaoke: boolean;
  karaokeColor: string;
  karaokeStyle: KaraokeStyle;
};

export const TEXT_STYLE_DEFAULTS: TextStyleValues = {
  strokeColor: "#000000",
  strokeWidth: 0,
  bgColor: "#000000",
  bgOpacity: 0,
  align: "center",
  lineHeight: 1.2,
  letterSpacing: 0,
  shadow: 45,
  uppercase: false,
  karaoke: false,
  karaokeColor: "#ffd400",
  karaokeStyle: "color",
};

export function resolveTextStyle(tx: TextOverlay): TextStyleValues {
  return {
    strokeColor: tx.strokeColor ?? TEXT_STYLE_DEFAULTS.strokeColor,
    strokeWidth: tx.strokeWidth ?? TEXT_STYLE_DEFAULTS.strokeWidth,
    bgColor: tx.bgColor ?? TEXT_STYLE_DEFAULTS.bgColor,
    bgOpacity: tx.bgOpacity ?? TEXT_STYLE_DEFAULTS.bgOpacity,
    align: tx.align ?? TEXT_STYLE_DEFAULTS.align,
    lineHeight: tx.lineHeight ?? TEXT_STYLE_DEFAULTS.lineHeight,
    letterSpacing: tx.letterSpacing ?? TEXT_STYLE_DEFAULTS.letterSpacing,
    shadow: tx.shadow ?? TEXT_STYLE_DEFAULTS.shadow,
    uppercase: tx.uppercase ?? TEXT_STYLE_DEFAULTS.uppercase,
    karaoke: tx.karaoke ?? TEXT_STYLE_DEFAULTS.karaoke,
    karaokeColor: tx.karaokeColor ?? TEXT_STYLE_DEFAULTS.karaokeColor,
    karaokeStyle: tx.karaokeStyle ?? TEXT_STYLE_DEFAULTS.karaokeStyle,
  };
}

export type TimedWord = CaptionWord & {
  index: number;
  /** Starts a new line because the author pressed Enter. */
  breakBefore?: boolean;
};

/**
 * Word timings for karaoke captions. Uses real Whisper word timestamps when
 * available, otherwise spreads the words evenly by character length.
 */
export function timedWords(tx: TextOverlay): TimedWord[] {
  const raw = tx.uppercase ? tx.text.toUpperCase() : tx.text;
  const paragraphs = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((p) => p.replace(/[ \t]+/g, " ").trim())
    .filter((p, i, arr) => p.length > 0 || (i > 0 && i < arr.length - 1));
  if (paragraphs.length === 0) return [];

  const words: TimedWord[] = [];
  let index = 0;
  paragraphs.forEach((p, pi) => {
    const parts = p.split(" ").filter(Boolean);
    parts.forEach((w, wi) => {
      words.push({
        text: w,
        start: 0,
        end: 0,
        index: index++,
        breakBefore: wi === 0 && pi > 0,
      });
    });
  });
  if (words.length === 0) return [];

  if (tx.words && tx.words.length === words.length) {
    // Real word timings from Whisper, keeping the manual line breaks.
    return words.map((w, i) => ({
      ...w,
      text: tx.words![i].text || w.text,
      start: tx.words![i].start,
      end: tx.words![i].end,
    }));
  }

  const weights = words.map((w) => Math.max(1, w.text.length));
  const sum = weights.reduce((a, b) => a + b, 0);
  let at = 0;
  return words.map((w, i) => {
    const d = (tx.duration * weights[i]) / sum;
    const item = { ...w, start: at, end: at + d };
    at += d;
    return item;
  });
}

export function activeWordIndex(words: TimedWord[], local: number): number {
  if (words.length === 0) return -1;
  for (let i = 0; i < words.length; i++) {
    if (local >= words[i].start && local < words[i].end) return i;
  }
  if (local < words[0].start) return -1;
  return words.length - 1;
}

export type TextStylePreset = {
  id: string;
  label: string;
  /** Colours used to draw the swatch in the UI. */
  swatch: { bg: string; fg: string; stroke?: string };
  patch: Partial<Omit<TextOverlay, "id" | "text" | "start" | "duration">>;
};

export const TEXT_PRESETS: TextStylePreset[] = [
  {
    id: "bold-pop",
    label: "Bold pop",
    swatch: { bg: "#111827", fg: "#ffffff", stroke: "#000000" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 9,
      shadow: 70,
      bgOpacity: 0,
      uppercase: true,
      letterSpacing: 2,
      karaoke: false,
    },
  },
  {
    id: "clean",
    label: "Clean",
    swatch: { bg: "#1f2937", fg: "#ffffff", stroke: "#000000" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeWidth: 0,
      shadow: 30,
      bgOpacity: 0,
      uppercase: false,
      letterSpacing: 0,
      karaoke: false,
    },
  },
  {
    id: "boxed",
    label: "Boxed",
    swatch: { bg: "#000000", fg: "#ffffff" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeWidth: 0,
      shadow: 0,
      bgColor: "#000000",
      bgOpacity: 78,
      karaoke: false,
    },
  },
  {
    id: "highlight",
    label: "Yellow plate",
    swatch: { bg: "#ffd400", fg: "#111111" },
    patch: {
      bold: true,
      color: "#111111",
      strokeWidth: 0,
      shadow: 0,
      bgColor: "#ffd400",
      bgOpacity: 100,
      karaoke: false,
    },
  },
  {
    id: "meme",
    label: "Meme",
    swatch: { bg: "#f8fafc", fg: "#ffffff", stroke: "#000000" },
    patch: {
      bold: true,
      font: "Impact, sans-serif",
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 7,
      shadow: 55,
      bgOpacity: 0,
      uppercase: true,
      karaoke: false,
    },
  },
  {
    id: "karaoke-box",
    label: "Karaoke plate",
    swatch: { bg: "#ffd400", fg: "#111111" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 6,
      shadow: 40,
      karaoke: true,
      karaokeStyle: "box",
      karaokeColor: "#ffd400",
    },
  },
  {
    id: "karaoke-pop",
    label: "Karaoke pop",
    swatch: { bg: "#0e7490", fg: "#22d3ee", stroke: "#ffffff" },
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 7,
      shadow: 55,
      karaoke: true,
      karaokeStyle: "pop",
      karaokeColor: "#22d3ee",
    },
  },
  {
    id: "neon",
    label: "Neon",
    swatch: { bg: "#0b1020", fg: "#5eead4", stroke: "#22d3ee" },
    patch: {
      bold: true,
      color: "#e9feff",
      strokeColor: "#22d3ee",
      strokeWidth: 3,
      shadow: 100,
      bgOpacity: 0,
      karaoke: false,
    },
  },
  {
    id: "cinematic",
    label: "Cinematic",
    swatch: { bg: "#0f1115", fg: "#f5f5f4", stroke: "#000000" },
    patch: {
      bold: false,
      color: "#f5f5f4",
      strokeWidth: 0,
      shadow: 35,
      bgOpacity: 0,
      uppercase: true,
      letterSpacing: 12,
      lineHeight: 1.35,
      karaoke: false,
    },
  },
  {
    id: "minimal",
    label: "Minimal",
    swatch: { bg: "#334155", fg: "#e2e8f0" },
    patch: {
      bold: true,
      color: "#e2e8f0",
      strokeWidth: 0,
      shadow: 0,
      bgOpacity: 0,
      letterSpacing: 4,
      uppercase: false,
      karaoke: false,
    },
  },
];
