"use client";

import { useState } from "react";
import { RECIPES } from "../../lib/recipes";
import { applyRecipe } from "../../engine/recipes";
import { useUiStore } from "../../store/uiStore";

/** One-tap templates: aspect, look, transitions, captions and audio defaults. */
export default function RecipePanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const [msg, setMsg] = useState("");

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
      <div className="mt-2 grid gap-1.5">
        {RECIPES.map((r) => (
          <button
            key={r.id}
            onClick={() => setMsg(applyRecipe(r.id).message)}
            className="rounded border border-neutral-800 px-2 py-1.5 text-left hover:border-cyan-400"
            title={r.blurb}
          >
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
          </button>
        ))}
      </div>
      {msg && <p className="mt-1.5 text-[11px] text-cyan-300">{msg}</p>}
    </details>
  );
}
