"use client";

/**
 * Magic edit: one button that does the boring 80 % of the work on a talking
 * video — trims the dead air, transcribes and captions it (when the plan
 * includes AI captions) and applies the template that suits the format.
 * Everything runs on the device and every step can be undone.
 */
import { generateCaptions } from "./captions";
import { applyRecipe } from "./recipes";
import { removeSilences } from "./silence";
import { useEditorStore } from "../store/editorStore";
import { usePlanStore } from "../store/planStore";
import { PLAN_LIMITS } from "../lib/plans";

export type MagicGoal = "reel" | "podcast" | "vlog";

export type MagicResult = {
  recipe: string;
  removedSilence: number | null;
  captions: number;
  notes: string[];
};

const RECIPE_FOR: Record<MagicGoal, string> = {
  reel: "talking-head",
  podcast: "podcast-clip",
  vlog: "travel-vlog",
};

export async function runMagicEdit(
  goal: MagicGoal,
  onStatus: (message: string) => void
): Promise<MagicResult> {
  const st = useEditorStore.getState();
  if (st.timeline.length === 0) {
    throw new Error("Add a video with speech first, then press Magic edit.");
  }
  const notes: string[] = [];

  onStatus("1/3 · Trimming the silence…");
  let removedSilence: number | null = null;
  try {
    const res = await removeSilences({
      thresholdDb: -34,
      minSilence: 0.35,
      padding: 0.08,
      onStatus: (m) => onStatus(`1/3 · ${m}`),
    });
    removedSilence = res.removed;
    onStatus(`1/3 · Cut ${res.removed.toFixed(1)} s of silence`);
  } catch {
    notes.push("Silence removal skipped (no readable speech audio).");
  }

  let captions = 0;
  const plan = usePlanStore.getState().plan;
  if (PLAN_LIMITS[plan].autoCaptions) {
    onStatus("2/3 · Listening for speech…");
    try {
      const items = await generateCaptions({
        model: "fast",
        language: "auto",
        karaoke: true,
        onStatus: (m) => onStatus(`2/3 · ${m}`),
      });
      useEditorStore.getState().addCaptions(items);
      captions = items.length;
      onStatus(`2/3 · ${items.length} captions added`);
    } catch {
      notes.push("Captions could not be transcribed for this audio.");
    }
  } else {
    notes.push("Auto captions are a Pro step — the rest of the edit was still applied.");
  }

  onStatus("3/3 · Styling the edit…");
  const recipeId = RECIPE_FOR[goal];
  const applied = applyRecipe(recipeId);
  if (!applied.ok) notes.push(applied.message);

  useEditorStore.getState().setPlayhead(0);
  onStatus("Done");
  void st;
  return { recipe: recipeId, removedSilence, captions, notes };
}
