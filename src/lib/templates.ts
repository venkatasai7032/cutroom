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
