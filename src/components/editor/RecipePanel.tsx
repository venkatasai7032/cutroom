"use client";

import { useState } from "react";
import { RECIPES } from "../../lib/recipes";
import { applyRecipe, captureRecipe, captureRecipePoster } from "../../engine/recipes";
import { isCustomRecipe } from "../../lib/customRecipes";
import { useUiStore } from "../../store/uiStore";
import { useProjectStore } from "../../store/projectStore";
import { useRecipeStore } from "../../store/recipeStore";

/** One-tap templates: aspect, look, transitions, captions and audio defaults. */
export default function RecipePanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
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
        {te ? "✨ టెంప్లేట్స్" : "✨ Templates"}
      </summary>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {te
          ? "ఫార్మాట్, లుక్, ట్రాన్సిషన్, క్యాప్షన్ స్టైల్ — ఒక క్లిక్‌లో."
          : "Format, look, transitions and caption style in one click."}
      </p>
      {active && (
        <p className="mt-1.5 flex items-center justify-between gap-2 rounded bg-cyan-400/10 px-2 py-1 text-[11px] text-cyan-200">
          <span>
            {te ? "కొత్త క్లిప్‌లకు" : "New clips inherit"} · {te ? active.labelTe : active.label}
          </span>
          <button
            onClick={() => {
              setRecipe(null);
              setMsg(te ? "టెంప్లేట్ ఆఫ్ చేశాం." : "Template turned off for new clips.");
            }}
            className="text-cyan-300 underline"
          >
            {te ? "ఆఫ్" : "off"}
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
              {te ? r.labelTe : r.label}
              <span className="ml-auto text-[10px] font-normal text-neutral-500">
                {r.aspect === "original" ? "AUTO" : r.aspect}
              </span>
            </span>
            <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500">
              {te ? r.blurbTe : r.blurb}
            </span>
            {isCustomRecipe(r) && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  removeRecipe(r.id);
                  setMsg(te ? "టెంప్లేట్ తొలగించాం." : "Template deleted.");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.stopPropagation();
                    removeRecipe(r.id);
                  }
                }}
                className="absolute right-1 top-1 text-[10px] text-neutral-600 hover:text-red-400"
                title={te ? "తొలగించు" : "Delete template"}
              >
                ✕
              </span>
            )}
          </button>
        ))}
      </div>
      <button
        onClick={async () => {
          const name = window.prompt(
            te ? "టెంప్లేట్ పేరు?" : "Name this template?",
            suggestName(te ? "నా టెంప్లేట్" : "My template")
          );
          if (!name) return;
          const recipe = captureRecipe(name);
          if (!recipe) {
            setMsg(te ? "మొదట ఒక క్లిప్ జోడించండి." : "Add a clip first.");
            return;
          }
          setMsg(te ? "థంబ్‌నెయిల్ తయారవుతోంది…" : "Making a thumbnail…");
          const poster = await captureRecipePoster().catch(() => null);
          addRecipe({ ...recipe, poster: poster ?? undefined });
          setMsg(
            te
              ? "టెంప్లేట్ సేవ్ అయింది — ఇప్పుడు అన్ని ప్రాజెక్ట్‌లలో కనిపిస్తుంది."
              : "Saved — the template now appears for every project."
          );
        }}
        className="mt-1.5 w-full rounded border border-dashed border-neutral-700 px-2 py-1 text-[10px] text-neutral-400 hover:border-cyan-400 hover:text-cyan-300"
      >
        {te ? "＋ ఈ ప్రాజెక్ట్‌ను టెంప్లేట్‌గా సేవ్ చేయండి" : "+ Save this project as a template"}
      </button>
      {msg && <p className="mt-1.5 text-[11px] text-cyan-300">{msg}</p>}
    </details>
  );
}
