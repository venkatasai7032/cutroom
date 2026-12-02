"use client";

import { useProjectStore } from "../../store/projectStore";
import { useUiStore } from "../../store/uiStore";

const PRESETS = ["#101014", "#000000", "#0f766e", "#1e1b4b", "#7c2d12", "#f5f5f5"];

/** Colour that fills the frame outside the video — useful for vertical cuts. */
export default function BackgroundPanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const kind = useProjectStore((s) => s.bgKind);
  const colour = useProjectStore((s) => s.bgColor);
  const setBg = useProjectStore((s) => s.setBackground);

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "🎨 నేపథ్యం" : "🎨 Background"}
      </summary>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {te
          ? "వీడియో బయట ఉండే ఖాళీని రంగుతో నింపండి (వర్టికల్ ఎడిట్‌లకు)."
          : "Fills the bars when the clip does not match the frame — great for 9:16."}
      </p>
      <div className="mt-2 flex gap-1">
        <button
          onClick={() => setBg("black")}
          className={`flex-1 rounded px-2 py-1 text-[11px] ${
            kind === "black" ? "bg-cyan-400 text-black" : "bg-neutral-800 hover:bg-neutral-700"
          }`}
        >
          {te ? "నలుపు" : "Black"}
        </button>
        <button
          onClick={() => setBg("colour")}
          className={`flex-1 rounded px-2 py-1 text-[11px] ${
            kind === "colour" ? "bg-cyan-400 text-black" : "bg-neutral-800 hover:bg-neutral-700"
          }`}
        >
          {te ? "రంగు" : "Colour"}
        </button>
      </div>
      {kind === "colour" && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {PRESETS.map((c) => (
            <button
              key={c}
              onClick={() => setBg("colour", c)}
              aria-label={c}
              className={`h-6 w-6 rounded border ${
                colour.toLowerCase() === c ? "border-cyan-400" : "border-neutral-700"
              }`}
              style={{ background: c }}
            />
          ))}
          <input
            type="color"
            value={colour}
            onChange={(e) => setBg("colour", e.target.value)}
            className="h-6 w-8 cursor-pointer rounded bg-transparent"
            aria-label="Background colour"
          />
        </div>
      )}
    </details>
  );
}
