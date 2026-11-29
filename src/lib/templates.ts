import type { AspectId } from "./aspect";
import type { Fx, TransitionType } from "../store/editorStore";

export type CaptionStyle = {
  size?: number;
  y?: number;
  color?: string;
  strokeColor?: string;
  bold?: boolean;
  font?: string;
};

export type Template = {
  id: string;
  name: string;
  description: string;
  aspect: AspectId;
  look: Partial<Fx>;
  caption: CaptionStyle;
  transition?: { type: TransitionType; duration: number };
  title?: { text: string; style: CaptionStyle };
};

export const FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Arial Black", value: "'Arial Black', Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Impact", value: "Impact, sans-serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Poppins / system", value: "Poppins, 'Segoe UI', sans-serif" },
  { label: "Montserrat / system", value: "Montserrat, 'Segoe UI', sans-serif" },
  {
    label: "Telugu (Noto / Nirmala)",
    value: "'Noto Sans Telugu', 'Nirmala UI', sans-serif",
  },
  {
    label: "Hindi (Noto / Nirmala)",
    value: "'Noto Sans Devanagari', 'Nirmala UI', sans-serif",
  },
];

export const TEMPLATES: Template[] = [
  {
    id: "reels-pop",
    name: "Reels Pop",
    description: "9:16, punchy colour, big bold captions.",
    aspect: "9:16",
    look: { saturation: 1.18, contrast: 1.1, brightness: 1.03, vignette: 10 },
    caption: {
      size: 7,
      y: 76,
      color: "#ffffff",
      strokeColor: "#000000",
      bold: true,
      font: "'Arial Black', Arial, sans-serif",
    },
    transition: { type: "zoom-in", duration: 0.25 },
    title: {
      text: "Your hook here",
      style: {
        size: 10,
        y: 45,
        color: "#ffffff",
        strokeColor: "#000000",
        bold: true,
        font: "'Arial Black', Arial, sans-serif",
      },
    },
  },
  {
    id: "podcast-clip",
    name: "Podcast Clip",
    description: "9:16, clean look, readable captions.",
    aspect: "9:16",
    look: { brightness: 1.04, contrast: 1.05, saturation: 1.02, sharpen: 15 },
    caption: {
      size: 6,
      y: 82,
      color: "#ffffff",
      strokeColor: "#000000",
      bold: true,
      font: "Poppins, 'Segoe UI', sans-serif",
    },
    transition: { type: "fade", duration: 0.3 },
    title: {
      text: "Best moment",
      style: {
        size: 8,
        y: 30,
        color: "#ffffff",
        bold: true,
        font: "Poppins, 'Segoe UI', sans-serif",
      },
    },
  },
  {
    id: "youtube-cinematic",
    name: "YouTube Cinematic",
    description: "16:9, filmic contrast, subtle captions.",
    aspect: "16:9",
    look: {
      contrast: 1.12,
      saturation: 0.94,
      temperature: -6,
      shadows: -4,
      vignette: 20,
    },
    caption: {
      size: 5.5,
      y: 88,
      color: "#f5f5f5",
      strokeColor: "#000000",
      bold: false,
      font: "Georgia, serif",
    },
    transition: { type: "fade", duration: 0.4 },
    title: {
      text: "Chapter one",
      style: {
        size: 9,
        y: 52,
        color: "#f5f5f5",
        bold: false,
        font: "Georgia, serif",
      },
    },
  },
  {
    id: "product-promo",
    name: "Product Promo",
    description: "1:1, bright and clean with cyan accents.",
    aspect: "1:1",
    look: { brightness: 1.06, contrast: 1.08, saturation: 1.06 },
    caption: {
      size: 6,
      y: 80,
      color: "#ffffff",
      strokeColor: "#083344",
      bold: true,
      font: "Montserrat, 'Segoe UI', sans-serif",
    },
    transition: { type: "wipe-right", duration: 0.3 },
    title: {
      text: "New drop",
      style: {
        size: 9,
        y: 42,
        color: "#22d3ee",
        bold: true,
        font: "Montserrat, 'Segoe UI', sans-serif",
      },
    },
  },
  {
    id: "minimal-story",
    name: "Minimal Story",
    description: "9:16, muted tones, small clean captions.",
    aspect: "9:16",
    look: { saturation: 0.9, contrast: 1.04, brightness: 1.02 },
    caption: {
      size: 5,
      y: 86,
      color: "#ffffff",
      bold: false,
      font: "Poppins, 'Segoe UI', sans-serif",
    },
    transition: { type: "fade", duration: 0.2 },
  },
];
