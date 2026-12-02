"use client";

import { recipeById, recipeCaptionPatch, recipeLook } from "../lib/recipes";
import { newCustomRecipeId } from "../lib/customRecipes";
import { projectPoster } from "./projectThumbs";
import { currentProject } from "./persist";
import type { Recipe } from "../lib/recipes";
import { useEditorStore } from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";

export type RecipeResult = { ok: boolean; message: string };

/**
 * Applies a template to the open project: aspect, look, transitions, speed,
 * caption style and the audio defaults. One undo step, and it never removes
 * anything the user made.
 */
/** Styles a single (usually just-imported) segment with the active template. */
export function styleSegmentFromRecipe(segId: string): boolean {
  const id = useProjectStore.getState().recipeId;
  if (!id) return false;
  const recipe = recipeById(id);
  if (!recipe) return false;
  const st = useEditorStore.getState();
  const index = st.timeline.findIndex((s) => s.id === segId);
  if (index < 0) return false;
  const look = recipeLook(recipe);
  st.beginEdit();
  if (Object.keys(look).length > 0) st.setFx(segId, look);
  if (recipe.speed) st.updateSegment(segId, { speed: recipe.speed });
  if (recipe.transition && index > 0) st.setTransition(segId, { ...recipe.transition });
  return true;
}

/** Convenience for import paths: styles whatever segment was added last. */
export function styleLatestSegment(): boolean {
  const last = useEditorStore.getState().timeline.at(-1);
  return last ? styleSegmentFromRecipe(last.id) : false;
}

export function applyRecipe(id: string): RecipeResult {
  const recipe = recipeById(id);
  if (!recipe) return { ok: false, message: "That template does not exist." };

  const st = useEditorStore.getState();
  const project = useProjectStore.getState();
  const empty = st.timeline.length === 0;

  st.beginEdit();
  project.setAspect(recipe.aspect);
  project.setRecipe(recipe.id);

  const look = recipeLook(recipe);
  const hasLook = Object.keys(look).length > 0;
  st.timeline.forEach((seg, i) => {
    if (hasLook) st.setFx(seg.id, look);
    if (recipe.speed) st.updateSegment(seg.id, { speed: recipe.speed });
    if (recipe.transition) {
      st.setTransition(seg.id, i === 0 ? undefined : { ...recipe.transition });
    }
  });

  const patch = recipeCaptionPatch(recipe);
  if (patch) {
    for (const text of st.texts) {
      if (text.words && text.words.length > 0) st.updateText(text.id, patch);
    }
  }

  const s = recipe.settings ?? {};
  if (typeof s.beatSnap === "boolean") project.setBeatSnap(s.beatSnap);
  if (typeof s.normalizeAudio === "boolean") project.setNormalizeAudio(s.normalizeAudio);
  if (typeof s.targetLufs === "number") project.setTargetLufs(s.targetLufs);
  if (s.denoise) project.setDenoise(s.denoise);
  if (typeof s.duckMusic === "boolean") project.setDuckMusic(s.duckMusic);
  if (typeof s.voiceEnhance === "boolean") project.setVoiceEnhance(s.voiceEnhance);
  if (typeof s.fastPreview === "boolean") project.setFastPreview(s.fastPreview);

  const captions = patch ? st.texts.filter((t) => t.words?.length).length : 0;
  const parts = [`Applied “${recipe.label}”`];
  if (!empty) parts.push(`${st.timeline.length} clip${st.timeline.length === 1 ? "" : "s"} styled`);
  if (patch) {
    parts.push(
      captions > 0 ? `captions restyled` : "run Auto captions to get this caption style"
    );
  }
  return { ok: true, message: `${parts.join(" · ")}.` };
}

/**
 * Turns the open project into a reusable template: look from the first styled
 * clip, transition from the second cut, speed and the audio defaults.
 */
export function captureRecipe(name: string): Recipe | null {
  const st = useEditorStore.getState();
  const p = useProjectStore.getState();
  if (st.timeline.length === 0) return null;
  const styled = st.timeline.find((s) => s.fx);
  const second = st.timeline[1];
  const first = st.timeline[0];
  const recipe: Recipe = {
    id: newCustomRecipeId(),
    label: name.trim().slice(0, 40) || "My template",
    labelTe: name.trim().slice(0, 40) || "నా టెంప్లేట్",
    icon: "⭐",
    blurb: `Saved from a project · ${st.timeline.length} clip${st.timeline.length === 1 ? "" : "s"}`,
    blurbTe: `ప్రాజెక్ట్ నుంచి సేవ్ చేసినది · ${st.timeline.length} క్లిప్‌లు`,
    aspect: p.aspect,
    fx: styled?.fx ? { ...styled.fx } : undefined,
    transition: second?.transition ? { ...second.transition } : undefined,
    speed: first?.speed && first.speed !== 1 ? first.speed : undefined,
    settings: {
      beatSnap: p.beatSnap,
      normalizeAudio: p.normalizeAudio,
      targetLufs: p.targetLufs,
      denoise: p.denoise,
      duckMusic: p.duckMusic,
      voiceEnhance: p.voiceEnhance,
      fastPreview: p.fastPreview,
    },
  };
  return recipe;
}

/** Thumbnail for a template saved from the open project (null if no media). */
export async function captureRecipePoster(): Promise<string | null> {
  const { id } = currentProject();
  if (!id) return null;
  return projectPoster(id, 320);
}
