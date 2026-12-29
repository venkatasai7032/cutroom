/**
 * Trending animated caption style presets: one tap restyles every
 * caption overlay (word timings kept) with the looks short-form
 * creators actually ship — karaoke word-pop, heavy stroke, boxed
 * plates — positioned in the platform safe zone (above the
 * Shorts/Reels UI chrome) for the current aspect ratio.
 */
import type { TextOverlay } from "../store/editor/types";

export type CaptionPreset = {
  id: string;
  name: string;
  blurb: string;
  patch: Partial<Omit<TextOverlay, "id" | "text" | "start" | "duration" | "words">>;
};

export const CAPTION_PRESETS: CaptionPreset[] = [
  {
    id: "viral-pop",
    name: "Viral Pop",
    blurb: "Word-by-word karaoke pop in yellow — the #1 Shorts look.",
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 8,
      shadow: 40,
      bgOpacity: 0,
      uppercase: true,
      letterSpacing: 1,
      karaoke: true,
      karaokeColor: "#ffd400",
      karaokeStyle: "pop",
      animIn: "pop",
      animOut: "fade",
      animDur: 0.18,
      align: "center",
      autofit: true,
    },
  },
  {
    id: "hormozi",
    name: "Hormozi Blocks",
    blurb: "Chunky white caps, thick outline, karaoke colour sweep.",
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 11,
      shadow: 20,
      bgOpacity: 0,
      uppercase: true,
      letterSpacing: 2,
      karaoke: true,
      karaokeColor: "#22d3ee",
      karaokeStyle: "color",
      animIn: "pop",
      animOut: "fade",
      animDur: 0.15,
      align: "center",
      autofit: true,
    },
  },
  {
    id: "mrbeast",
    name: "MrBeast",
    blurb: "Big yellow words, black outline — maximum thumbnail energy.",
    patch: {
      bold: true,
      color: "#ffd400",
      strokeColor: "#000000",
      strokeWidth: 12,
      shadow: 60,
      bgOpacity: 0,
      uppercase: true,
      letterSpacing: 1,
      karaoke: true,
      karaokeColor: "#ffffff",
      karaokeStyle: "box",
      animIn: "bounce",
      animOut: "fade",
      animDur: 0.22,
      align: "center",
      autofit: true,
    },
  },
  {
    id: "boxed",
    name: "Boxed",
    blurb: "Clean black plate behind every line. Readable anywhere.",
    patch: {
      bold: true,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 2,
      shadow: 0,
      bgColor: "#000000",
      bgOpacity: 78,
      uppercase: false,
      karaoke: false,
      animIn: "fade",
      animOut: "fade",
      animDur: 0.15,
      align: "center",
      autofit: true,
    },
  },
  {
    id: "highlight",
    name: "Highlight",
    blurb: "Yellow marker plate, black text — study-notes energy.",
    patch: {
      bold: true,
      color: "#111111",
      strokeColor: "#ffd400",
      strokeWidth: 0,
      shadow: 0,
      bgColor: "#ffd400",
      bgOpacity: 100,
      uppercase: false,
      karaoke: false,
      animIn: "slide-up",
      animOut: "fade",
      animDur: 0.18,
      align: "center",
      autofit: true,
    },
  },
  {
    id: "minimal",
    name: "Minimal",
    blurb: "Soft white text, gentle fade. Premium/calm channels.",
    patch: {
      bold: false,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 3,
      shadow: 45,
      bgOpacity: 0,
      uppercase: false,
      letterSpacing: 0,
      karaoke: false,
      animIn: "fade",
      animOut: "fade",
      animDur: 0.25,
      align: "center",
      autofit: true,
    },
  },
];

/**
 * Safe-zone Y (0-100) for captions.
 * Portrait platforms reserve the bottom ~28% for UI (title, buttons);
 * landscape reserves much less. x is always centred at 50.
 */
export function captionYForAspect(aspectW: number, aspectH: number): number {
  if (aspectH > aspectW) return 70; // 9:16 — clear of Shorts/Reels chrome
  if (aspectH === aspectW) return 78; // 1:1
  return 82; // 16:9
}

export function presetPatch(
  preset: CaptionPreset,
  aspectW: number,
  aspectH: number,
): Partial<Omit<TextOverlay, "id" | "text" | "start" | "duration" | "words">> {
  return {
    ...preset.patch,
    x: 50,
    y: captionYForAspect(aspectW, aspectH),
  };
}
