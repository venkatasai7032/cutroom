import type { AspectId } from "./aspect";
import type { Fx, TextOverlay, TransitionType } from "../store/editorStore";

export type TextTemplate = Omit<TextOverlay, "id">;

export type Template = {
  id: string;
  name: string;
  tagline: string;
  aspect: AspectId;
  /** Applied to every segment (merged over its current fx). */
  look?: Partial<Fx>;
  /** Style merged into every current and new text (caption look). */
  captionStyle?: Partial<Omit<TextOverlay, "id">>;
  /** Applied to every segment boundary after the first. */
  transition?: TransitionType;
  /** Texts added at project zero. */
  texts: TextTemplate[];
};

const base = {
  x: 50,
  size: 9,
  bold: true,
  color: "#ffffff",
  font: "Arial, sans-serif",
  animIn: "pop" as const,
  animOut: "none" as const,
  animDur: 0.4,
};
export const TEMPLATES: Template[] = [
  {
    id: "vlog-intro",
    name: "Vlog Intro",
    tagline: "16:9 · Big title + location tag, warm fade look",
    aspect: "16:9",
    look: { brightness: 1.05, contrast: 1.08, saturation: 1.25, temperature: 14 },
    captionStyle: { strokeWidth: 6, strokeColor: "#000000", animIn: "pop", animDur: 0.4 },
    transition: "fade",
    texts: [
      { ...base, text: "MY WEEK IN 60 SECONDS", start: 0, duration: 3, y: 22, size: 10 },
      { ...base, text: "a day in the life", start: 3, duration: 3, y: 26, size: 6.5, bold: false, animIn: "slide-up" },
    ],
  },
  {
    id: "before-after",
    name: "Before / After",
    tagline: "1:1 · Split reveal captions, punchy look, wipe cut",
    aspect: "1:1",
    look: { brightness: 1.02, contrast: 1.18, saturation: 1.3, sharpen: 20 },
    captionStyle: { strokeWidth: 7, strokeColor: "#000000", animIn: "slam", animDur: 0.3 },
    transition: "wipe-right",
    texts: [
      { ...base, text: "BEFORE", start: 0, duration: 2.5, y: 85, size: 8 },
      { ...base, text: "AFTER", start: 2.5, duration: 2.5, y: 85, size: 8, color: "#fde047" },
    ],
  },
  {
    id: "countdown",
    name: "Countdown 5-4-3-2-1",
    tagline: "9:16 · Fast slam countdown, impact font, iris cuts",
    aspect: "9:16",
    look: { brightness: 1.04, contrast: 1.25, saturation: 1.3 },
    captionStyle: { font: "Impact, sans-serif", strokeWidth: 8, strokeColor: "#000000", animIn: "slam", animDur: 0.25 },
    transition: "iris",
    texts: [
      { ...base, text: "5", start: 0, duration: 0.8, y: 50, size: 22, font: "Impact, sans-serif" },
      { ...base, text: "4", start: 0.8, duration: 0.8, y: 50, size: 22, font: "Impact, sans-serif" },
      { ...base, text: "3", start: 1.6, duration: 0.8, y: 50, size: 22, font: "Impact, sans-serif" },
      { ...base, text: "2", start: 2.4, duration: 0.8, y: 50, size: 22, font: "Impact, sans-serif" },
      { ...base, text: "1", start: 3.2, duration: 0.8, y: 50, size: 22, font: "Impact, sans-serif" },
      { ...base, text: "GO!", start: 4, duration: 1.5, y: 50, size: 18, color: "#fde047", font: "Impact, sans-serif" },
    ],
  },
  {
    id: "motivation",
    name: "Motivation Quote",
    tagline: "9:16 · Fade-up serif quote, cinematic look + vignette",
    aspect: "9:16",
    look: { brightness: 1, contrast: 1.15, saturation: 0.9, temperature: -8, shadows: -18, vignette: 40 },
    captionStyle: { font: "Georgia, serif", strokeWidth: 0, animIn: "fade", animDur: 0.6 },
    transition: "dip-black",
    texts: [
      { ...base, text: "discipline beats motivation.", start: 0.5, duration: 3.5, y: 45, size: 8, font: "Georgia, serif" },
      { ...base, text: "— every single day", start: 4, duration: 2.5, y: 55, size: 5.5, bold: false, font: "Georgia, serif" },
    ],
  },
  {
    id: "tutorial",
    name: "Tutorial Steps",
    tagline: "16:9 · Numbered steps, clean look, slide cuts",
    aspect: "16:9",
    look: { brightness: 1.05, contrast: 1.1, saturation: 1.1 },
    captionStyle: { bg: "#111111", color: "#ffffff", animIn: "slide-up", animDur: 0.35, strokeWidth: 0 },
    transition: "slide-right",
    texts: [
      { ...base, text: "STEP 1 — open the app", start: 0, duration: 2.5, y: 82, size: 6 },
      { ...base, text: "STEP 2 — make your edit", start: 2.5, duration: 2.5, y: 82, size: 6 },
      { ...base, text: "STEP 3 — export & share", start: 5, duration: 2.5, y: 82, size: 6 },
    ],
  },
  {
    id: "gaming",
    name: "Gaming Highlight",
    tagline: "16:9 · CLAP slam captions, high-contrast look, flash cuts",
    aspect: "16:9",
    look: { brightness: 1.05, contrast: 1.3, saturation: 1.45, sharpen: 25 },
    captionStyle: { font: "Impact, sans-serif", strokeWidth: 8, strokeColor: "#000000", animIn: "slam", animDur: 0.25 },
    transition: "flash",
    texts: [
      { ...base, text: "CLIP OF THE DAY", start: 0, duration: 2, y: 15, size: 8, font: "Impact, sans-serif" },
      { ...base, text: "INSANE PLAY", start: 2, duration: 2, y: 80, size: 9, color: "#fde047", font: "Impact, sans-serif" },
    ],
  },
  {
    id: "travel",
    name: "Travel Diary",
    tagline: "9:16 · Location pin captions, golden-hour look, fades",
    aspect: "9:16",
    look: { brightness: 1.06, contrast: 1.08, saturation: 1.3, temperature: 24, vignette: 20 },
    captionStyle: { bg: "#f5f5f5", color: "#111111", strokeWidth: 0, animIn: "fade", animDur: 0.5 },
    transition: "fade",
    texts: [
      { ...base, text: "day 3 — Nandyal, AP", start: 0.5, duration: 3, y: 82, size: 6.5 },
      { ...base, text: "the view from up here", start: 3.5, duration: 3, y: 82, size: 6.5, bold: false },
    ],
  },
  {
    id: "reel-hook",
    name: "Reel Hook",
    tagline: "9:16 · Bold hook + sub-caption, punchy look, fade cuts",
    aspect: "9:16",
    look: { brightness: 1.06, contrast: 1.12, saturation: 1.35, blur: 0 },
    captionStyle: {
      strokeWidth: 6,
      strokeColor: "#000000",
      animIn: "pop",
      animDur: 0.35,
    },
    transition: "fade",
    texts: [
      {
        ...base,
        text: "STOP SCROLLING",
        start: 0,
        duration: 2.5,
        y: 26,
        size: 11,
      },
      {
        ...base,
        text: "watch this till the end…",
        start: 2.5,
        duration: 2.5,
        y: 30,
        size: 6.5,
        bold: false,
        animIn: "slide-up",
      },
      {
        ...base,
        text: "follow for more",
        start: 5,
        duration: 2,
        y: 84,
        size: 5.5,
        animIn: "fade",
        animDur: 0.5,
      },
    ],
  },
  {
    id: "story-time",
    name: "Story Time",
    tagline: "9:16 · White caption cards, slide-up, soft warm look",
    aspect: "9:16",
    look: { brightness: 1.05, contrast: 1.05, saturation: 1.15, temperature: 12 },
    captionStyle: {
      bg: "#f5f5f5",
      color: "#111111",
      strokeWidth: 0,
      animIn: "slide-up",
      animDur: 0.4,
    },
    transition: "slide-left",
    texts: [
      {
        ...base,
        text: "the story I never told…",
        start: 0,
        duration: 3,
        y: 74,
        size: 6.5,
        animIn: "slide-up",
      },
      {
        ...base,
        text: "part 1",
        start: 3,
        duration: 2,
        y: 74,
        size: 5,
        bold: false,
      },
    ],
  },
  {
    id: "podcast-clip",
    name: "Podcast Clip",
    tagline: "1:1 · Minimal quote caption, soft glow look",
    aspect: "1:1",
    look: { brightness: 1.08, contrast: 0.95, saturation: 1.1, highlights: 10 },
    captionStyle: {
      strokeWidth: 5,
      strokeColor: "#000000",
      animIn: "fade",
      animDur: 0.6,
    },
    transition: undefined,
    texts: [
      {
        ...base,
        text: "“best line from the episode”",
        start: 0.5,
        duration: 4,
        y: 82,
        size: 6,
        animIn: "fade",
      },
    ],
  },
];
