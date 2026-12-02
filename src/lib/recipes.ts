/**
 * Project recipes (“templates that know how to look”).
 *
 * A recipe is data: aspect, a look, a transition, a caption preset and the
 * audio defaults that suit the format. Nothing is copied into the project that
 * the user cannot undo, and nothing needs their footage first — so a template
 * can be applied before or after the edit.
 */
import type { AspectId } from "./aspect";
import type { Fx, TransitionType } from "../store/editorStore";
import { CAPTION_PRESETS } from "./subtitles";
import { sanitizeFx } from "./plugins";

export type RecipeSettings = {
  beatSnap?: boolean;
  normalizeAudio?: boolean;
  targetLufs?: number;
  denoise?: "off" | "mild" | "strong";
  duckMusic?: boolean;
  voiceEnhance?: boolean;
  fastPreview?: boolean;
};

export type Recipe = {
  id: string;
  label: string;
  labelTe: string;
  icon: string;
  blurb: string;
  blurbTe: string;
  aspect: AspectId;
  /** Look applied to every clip; merged into the clip's current look. */
  fx?: Partial<Fx>;
  /** Transition into every clip after the first. */
  transition?: { type: TransitionType; duration: number };
  speed?: number;
  /** `CAPTION_PRESETS` id applied to existing captions. */
  captionPreset?: string;
  settings?: RecipeSettings;
  /** Small JPEG data URL captured from the project the template came from. */
  poster?: string;
};

export const RECIPES: Recipe[] = [
  {
    id: "talking-head",
    label: "Talking head",
    labelTe: "మాట్లాడే వీడియో",
    icon: "🗣️",
    blurb: "Vertical, cleaned voice, readable captions — for reels and shorts.",
    blurbTe: "వర్టికల్, శుభ్రమైన వాయిస్, స్పష్టమైన క్యాప్షన్లు — రీల్స్ కోసం.",
    aspect: "9:16",
    fx: { contrast: 1.06, saturation: 1.08, sharpen: 12 },
    captionPreset: "broadcast",
    settings: {
      denoise: "mild",
      voiceEnhance: true,
      normalizeAudio: true,
      targetLufs: -14,
      beatSnap: true,
    },
  },
  {
    id: "karaoke-reel",
    label: "Karaoke reel",
    labelTe: "కరాకే రీల్",
    icon: "🎤",
    blurb: "Word-by-word captions with a punchy look that keeps eyes on screen.",
    blurbTe: "పదం-పదం క్యాప్షన్లు, ఆకర్షణీయమైన లుక్.",
    aspect: "9:16",
    fx: { contrast: 1.12, saturation: 1.2, highlights: -10 },
    captionPreset: "karaoke-gold",
    settings: { normalizeAudio: true, targetLufs: -14, beatSnap: true },
  },
  {
    id: "product-promo",
    label: "Product promo",
    labelTe: "ప్రొడక్ట్ ప్రమో",
    icon: "📦",
    blurb: "Square, crisp and bright with a zoom between beats.",
    blurbTe: "స్క్వేర్, స్పష్టమైన రంగులు, బీట్‌ల మధ్య జూమ్.",
    aspect: "1:1",
    fx: { brightness: 1.05, contrast: 1.14, saturation: 1.15, sharpen: 25, vignette: 8 },
    transition: { type: "zoom-in", duration: 0.3 },
    speed: 1.05,
    settings: { beatSnap: true, normalizeAudio: true, targetLufs: -14 },
  },
  {
    id: "podcast-clip",
    label: "Podcast clip",
    labelTe: "పాడ్‌కాస్ట్ క్లిప్",
    icon: "🎙️",
    blurb: "Two-up conversation feel: warm grade, ducked music, levelled voices.",
    blurbTe: "సంభాషణ లుక్: వెచ్చని రంగులు, తగ్గిన మ్యూజిక్, సమాన వాయిస్.",
    aspect: "9:16",
    fx: { temperature: 12, contrast: 1.05, saturation: 1.02 },
    captionPreset: "netflix",
    settings: {
      duckMusic: true,
      voiceEnhance: true,
      normalizeAudio: true,
      targetLufs: -16,
      denoise: "mild",
    },
  },
  {
    id: "travel-vlog",
    label: "Travel vlog",
    labelTe: "ట్రావెల్ వ్లాగ్",
    icon: "🌄",
    blurb: "Wide cinematic frame, warm highlights, gentle fades between shots.",
    blurbTe: "వైడ్ సినిమాటిక్ ఫ్రేమ్, వెచ్చని రంగులు, మృదువైన ఫేడ్‌లు.",
    aspect: "16:9",
    fx: { temperature: 8, contrast: 1.08, saturation: 1.1, vignette: 18, sharpen: 8 },
    transition: { type: "fade", duration: 0.5 },
    settings: { normalizeAudio: true, targetLufs: -16 },
  },
  {
    id: "beat-montage",
    label: "Beat montage",
    labelTe: "బీట్ మాంటేజ్",
    icon: "⚡",
    blurb: "Fast cuts on the beat with a wipe and a hard, saturated look.",
    blurbTe: "బీట్‌లపై వేగమైన కట్స్, వైప్ ట్రాన్సిషన్, హార్డ్ లుక్.",
    aspect: "9:16",
    fx: { contrast: 1.2, saturation: 1.3, shadows: -15, sharpen: 18 },
    transition: { type: "wipe-right", duration: 0.2 },
    settings: { beatSnap: true, normalizeAudio: true, targetLufs: -12 },
  },
];

export const ASPECT_IDS: AspectId[] = ["original", "9:16", "16:9", "1:1", "4:5", "21:9"];
export const TRANSITION_IDS: TransitionType[] = [
  "fade",
  "dip-black",
  "slide-left",
  "slide-right",
  "zoom-in",
  "wipe-right",
];

export function recipeById(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}

/** The clamped look for a recipe, ready to merge into a clip. */
export function recipeLook(recipe: Recipe): Partial<Fx> {
  if (!recipe.fx) return {};
  const full = sanitizeFx(recipe.fx);
  const out: Partial<Fx> = {};
  for (const key of Object.keys(recipe.fx) as (keyof Fx)[]) out[key] = full[key];
  return out;
}

/** Text patch for a recipe's caption preset (null when it has none). */
export function recipeCaptionPatch(
  recipe: Recipe
): Partial<Omit<import("../store/editorStore").TextOverlay, "id" | "text" | "start" | "duration">> | null {
  if (!recipe.captionPreset) return null;
  return CAPTION_PRESETS.find((p) => p.id === recipe.captionPreset)?.patch ?? null;
}

/** Returns a list of problems; an empty list means every recipe is valid. */
export function validateRecipes(list: Recipe[] = RECIPES): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const r of list) {
    if (!r.id) problems.push("recipe without id");
    if (ids.has(r.id)) problems.push(`duplicate id ${r.id}`);
    ids.add(r.id);
    if (!r.label || !r.labelTe) problems.push(`${r.id}: missing labels`);
    if (!ASPECT_IDS.includes(r.aspect)) problems.push(`${r.id}: bad aspect ${r.aspect}`);
    if (r.transition) {
      if (!TRANSITION_IDS.includes(r.transition.type))
        problems.push(`${r.id}: bad transition ${r.transition.type}`);
      if (!(r.transition.duration > 0.05 && r.transition.duration <= 3))
        problems.push(`${r.id}: transition duration ${r.transition.duration}`);
    }
    if (r.speed !== undefined && !(r.speed >= 0.25 && r.speed <= 4))
      problems.push(`${r.id}: speed ${r.speed}`);
    if (r.captionPreset && !CAPTION_PRESETS.some((p) => p.id === r.captionPreset))
      problems.push(`${r.id}: unknown caption preset ${r.captionPreset}`);
    const lufs = r.settings?.targetLufs;
    if (lufs !== undefined && !(lufs >= -30 && lufs <= -8))
      problems.push(`${r.id}: loudness ${lufs}`);
    const look = recipeLook(r);
    for (const [k, v] of Object.entries(look)) {
      if (typeof v !== "number" || !Number.isFinite(v))
        problems.push(`${r.id}: look ${k} is ${v}`);
    }
  }
  return problems;
}
