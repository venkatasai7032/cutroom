import type { AspectId } from "./aspect";
import type { Fx } from "../store/editor/types";
import type { TextAnim, TransitionType } from "../store/editor/types";

/** A one-tap editing template: aspect ratio, look, animation and text style
 *  that can be applied to the current edit in a single undoable step. */
export type Template = {
  id: string;
  /** Display name, per language. */
  name: string;
  /** Target aspect ratio for the project. */
  aspect: AspectId;
  /** Caption / text overlay style applied by the template. */
  caption: {
    animIn: TextAnim;
    animOut: TextAnim;
    color: string;
    size: number;
    bold: boolean;
    font: string;
    karaoke: boolean;
  };
  /** Title card animation (applied to the first text overlay). */
  titleAnim: TextAnim;
  /** Transition applied between clips (none when undefined). */
  transition: TransitionType | undefined;
  /** Colour grade applied to every clip on the timeline. */
  colourLook: Partial<Fx>;
  /** Add an end-card text overlay at the end of the timeline. */
  endCard: boolean;
};

/** All built-in templates. Plain data — no side effects. */
export const TEMPLATES: Template[] = [
  {
    id: "reels-beat",
    name: "Reels Beat",
    aspect: "9:16",
    caption: {
      animIn: "pop",
      animOut: "pop",
      color: "#ffffff",
      size: 8,
      bold: true,
      font: "Arial, sans-serif",
      karaoke: false,
    },
    titleAnim: "pop",
    transition: "slide-left",
    colourLook: { contrast: 1.1, saturation: 1.15, vignette: 10 },
    endCard: true,
  },
  {
    id: "reels-calm",
    name: "Reels Calm",
    aspect: "9:16",
    caption: {
      animIn: "fade",
      animOut: "fade",
      color: "#e5e7eb",
      size: 7,
      bold: false,
      font: "Georgia, serif",
      karaoke: false,
    },
    titleAnim: "fade",
    transition: "fade",
    colourLook: { temperature: 1.05, tint: 5, vignette: 5 },
    endCard: true,
  },
  {
    id: "shorts-punchy",
    name: "Shorts Punchy",
    aspect: "9:16",
    caption: {
      animIn: "typewriter",
      animOut: "slide-up",
      color: "#fbbf24",
      size: 9,
      bold: true,
      font: "Impact, sans-serif",
      karaoke: true,
    },
    titleAnim: "typewriter",
    transition: "slide-left",
    colourLook: { brightness: 1.05, contrast: 1.1, sharpen: 15 },
    endCard: false,
  },
  {
    id: "shorts-clean",
    name: "Shorts Clean",
    aspect: "9:16",
    caption: {
      animIn: "fade",
      animOut: "fade",
      color: "#ffffff",
      size: 7,
      bold: false,
      font: "Arial, sans-serif",
      karaoke: false,
    },
    titleAnim: "fade",
    transition: undefined,
    colourLook: { contrast: 1.05 },
    endCard: false,
  },
  {
    id: "whatsapp-status",
    name: "WhatsApp Status",
    aspect: "9:16",
    caption: {
      animIn: "slide-up",
      animOut: "slide-down",
      color: "#22d3ee",
      size: 8,
      bold: true,
      font: "Arial, sans-serif",
      karaoke: false,
    },
    titleAnim: "slide-up",
    transition: "wipe-right",
    colourLook: { saturation: 1.1, vignette: 8 },
    endCard: true,
  },
  {
    id: "youtube-cinematic",
    name: "YouTube Cinematic",
    aspect: "16:9",
    caption: {
      animIn: "fade",
      animOut: "fade",
      color: "#f3f4f6",
      size: 6,
      bold: false,
      font: "Georgia, serif",
      karaoke: false,
    },
    titleAnim: "fade",
    transition: "dip-black",
    colourLook: { temperature: 0.95, tint: -5, vignette: 15, shadows: 10 },
    endCard: true,
  },
  {
    id: "youtube-vlog",
    name: "YouTube Vlog",
    aspect: "16:9",
    caption: {
      animIn: "pop",
      animOut: "slide-down",
      color: "#ffffff",
      size: 7,
      bold: true,
      font: "Verdana, sans-serif",
      karaoke: false,
    },
    titleAnim: "pop",
    transition: "slide-right",
    colourLook: { brightness: 1.05, saturation: 1.1 },
    endCard: false,
  },
  {
    id: "square",
    name: "Square 1:1",
    aspect: "1:1",
    caption: {
      animIn: "typewriter",
      animOut: "none",
      color: "#ffffff",
      size: 7,
      bold: true,
      font: "Arial, sans-serif",
      karaoke: false,
    },
    titleAnim: "typewriter",
    transition: undefined,
    colourLook: { contrast: 1.05, vignette: 5 },
    endCard: false,
  },
  {
    id: "portrait-45",
    name: "Portrait 4:5",
    aspect: "4:5",
    caption: {
      animIn: "slide-down",
      animOut: "slide-up",
      color: "#e5e7eb",
      size: 7,
      bold: false,
      font: "Georgia, serif",
      karaoke: false,
    },
    titleAnim: "slide-down",
    transition: "fade",
    colourLook: { temperature: 1.03, shadows: 8 },
    endCard: false,
  },
  {
    id: "cinema-219",
    name: "Cinema 21:9",
    aspect: "21:9",
    caption: {
      animIn: "fade",
      animOut: "fade",
      color: "#f3f4f6",
      size: 6,
      bold: false,
      font: "Georgia, serif",
      karaoke: false,
    },
    titleAnim: "fade",
    transition: "dip-black",
    colourLook: { temperature: 0.9, tint: -10, vignette: 20, shadows: 15 },
    endCard: true,
  },
  {
    id: "telugu-karaoke",
    name: "Telugu Karaoke",
    aspect: "9:16",
    caption: {
      animIn: "typewriter",
      animOut: "pop",
      color: "#22d3ee",
      size: 9,
      bold: true,
      font: "'Noto Sans Telugu', 'Nirmala UI', sans-serif",
      karaoke: true,
    },
    titleAnim: "typewriter",
    transition: undefined,
    colourLook: { brightness: 1.02, saturation: 1.08 },
    endCard: true,
  },
  {
    id: "minimal",
    name: "Minimal",
    aspect: "16:9",
    caption: {
      animIn: "none",
      animOut: "none",
      color: "#ffffff",
      size: 6,
      bold: false,
      font: "Arial, sans-serif",
      karaoke: false,
    },
    titleAnim: "none",
    transition: undefined,
    colourLook: {},
    endCard: false,
  },
  {
    id: "telugu-comedy",
    name: "Telugu Comedy",
    aspect: "9:16",
    caption: {
      animIn: "pop",
      animOut: "pop",
      color: "#facc15",
      size: 9,
      bold: true,
      font: "'Noto Sans Telugu', 'Nirmala UI', sans-serif",
      karaoke: true,
    },
    titleAnim: "bounce",
    transition: "zoom-in",
    colourLook: { saturation: 1.25, contrast: 1.12, sharpen: 10 },
    endCard: true,
  },
  {
    id: "hindi-shorts",
    name: "Hindi Shorts",
    aspect: "9:16",
    caption: {
      animIn: "typewriter",
      animOut: "slide-left",
      color: "#fb923c",
      size: 9,
      bold: true,
      font: "'Noto Sans Devanagari', 'Nirmala UI', sans-serif",
      karaoke: true,
    },
    titleAnim: "typewriter",
    transition: "slide-left",
    colourLook: { temperature: 1.06, saturation: 1.15, contrast: 1.08 },
    endCard: true,
  },
  {
    id: "coaching-class",
    name: "Coaching Class",
    aspect: "16:9",
    caption: {
      animIn: "fade",
      animOut: "fade",
      color: "#ffffff",
      size: 6.5,
      bold: false,
      font: "Arial, sans-serif",
      karaoke: false,
    },
    titleAnim: "fade",
    transition: "fade",
    colourLook: { brightness: 1.04, contrast: 1.08 },
    endCard: false,
  },
  {
    id: "wedding-teaser",
    name: "Wedding Teaser",
    aspect: "9:16",
    caption: {
      animIn: "fade",
      animOut: "fade",
      color: "#f5e6c8",
      size: 7,
      bold: false,
      font: "Georgia, serif",
      karaoke: false,
    },
    titleAnim: "fade",
    transition: "fade",
    colourLook: { temperature: 1.08, saturation: 1.05, vignette: 12 },
    endCard: true,
  },
  {
    id: "realtor-tour",
    name: "Realtor Tour",
    aspect: "9:16",
    caption: {
      animIn: "slide-up",
      animOut: "slide-down",
      color: "#ffffff",
      size: 8,
      bold: true,
      font: "Arial, sans-serif",
      karaoke: false,
    },
    titleAnim: "slide-up",
    transition: "wipe-right",
    colourLook: { brightness: 1.08, saturation: 1.12, sharpen: 12 },
    endCard: true,
  },
  {
    id: "product-sale",
    name: "Product Sale",
    aspect: "1:1",
    caption: {
      animIn: "bounce",
      animOut: "pop",
      color: "#ffffff",
      size: 9,
      bold: true,
      font: "Impact, sans-serif",
      karaoke: false,
    },
    titleAnim: "bounce",
    transition: "zoom-out",
    colourLook: { saturation: 1.2, contrast: 1.15, vignette: 6 },
    endCard: false,
  },
];

/** Look up a template by id. Returns undefined when the id is unknown. */
export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
