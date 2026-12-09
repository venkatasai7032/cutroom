"use client";

import { useState } from "react";
import { RECIPES } from "../../lib/recipes";
import { applyRecipe, captureRecipe, captureRecipePoster } from "../../engine/recipes";
import { isCustomRecipe } from "../../lib/customRecipes";
import { useProjectStore } from "../../store/projectStore";
import { useRecipeStore } from "../../store/recipeStore";

/** One-tap templates: aspect, look, transitions, captions and audio defaults. */
export default function RecipePanel() {
  const [msg, setMsg] = useState("");
  const recipeId = useProjectStore((s) => s.recipeId);
  const setRecipe = useProjectStore((s) => s.setRecipe);
  const custom = useRecipeStore((s) => s.custom);
  const addRecipe = useRecipeStore((s) => s.add);
  const removeRecipe = useRecipeStore((s) => s.remove);
  const suggestName = useRecipeStore((s) => s.suggestName);
  const all = [...RECIPES, ...custom];
  const active = recipeId ? all.find((r) => r.id === recipeId) : undefined;

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        ✨ Templates
      </summary>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        Format, look, transitions and caption style in one click.
      </p>
      {active && (
        <p className="mt-1.5 flex items-center justify-between gap-2 rounded bg-cyan-400/10 px-2 py-1 text-[11px] text-cyan-200">
          <span>
            New clips inherit · {active.label}
          </span>
          <button
            onClick={() => {
              setRecipe(null);
              setMsg("Template turned off for new clips.");
            }}
            className="text-cyan-300 underline"
          >
            off
          </button>
        </p>
      )}
      <div className="mt-2 grid gap-1.5">
        {all.map((r) => (
          <button
            key={r.id}
            onClick={() => setMsg(applyRecipe(r.id).message)}
            className={`relative rounded border px-2 py-1.5 text-left hover:border-cyan-400 ${
              recipeId === r.id ? "border-cyan-400 bg-cyan-400/10" : "border-neutral-800"
            }`}
            title={r.blurb}
          >
            {r.poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={r.poster}
                alt=""
                className="mb-1 h-12 w-full rounded object-cover opacity-90"
              />
            )}
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <span aria-hidden>{r.icon}</span>
              {r.label}
              <span className="ml-auto text-[10px] font-normal text-neutral-500">
                {r.aspect === "original" ? "AUTO" : r.aspect}
              </span>
            </span>
            <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500">
              {r.blurb}
            </span>
            {isCustomRecipe(r) && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  removeRecipe(r.id);
                  setMsg("Template deleted.");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.stopPropagation();
                    removeRecipe(r.id);
                  }
                }}
                className="absolute right-1 top-1 text-[10px] text-neutral-600 hover:text-red-400"
                title="Delete template"
              >
                ✕
              </span>
            )}
          </button>
        ))}
      </div>
      <button
        onClick={async () => {
          const name = window.prompt("Name this template?", suggestName("My template"));
          if (!name) return;
          const recipe = captureRecipe(name);
          if (!recipe) {
            setMsg("Add a clip first.");
            return;
          }
          setMsg("Making a thumbnail…");
          const poster = await captureRecipePoster().catch(() => null);
          addRecipe({ ...recipe, poster: poster ?? undefined });
          setMsg("Saved — the template now appears for every project.");
        }}
        className="mt-1.5 w-full rounded border border-dashed border-neutral-700 px-2 py-1 text-[10px] text-neutral-400 hover:border-cyan-400 hover:text-cyan-300"
      >
        + Save this project as a template
      </button>
      {msg && <p className="mt-1.5 text-[11px] text-cyan-300">{msg}</p>}
    </details>
  );
}
