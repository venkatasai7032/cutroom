"use client";

import { useEditorStore, type TextAnim } from "../../store/editorStore";
import { TEXT_ANIM_IN, TEXT_ANIM_OUT } from "../../lib/animation";

export default function TextAnimControls({ textId }: { textId: string }) {
  const t = useEditorStore((s) => s.texts.find((x) => x.id === textId));
  const updateText = useEditorStore((s) => s.updateText);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const setAllTextAnim = useEditorStore((s) => s.setAllTextAnim);

  if (!t) return null;
  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm";
  const dur = t.animDur ?? 0.5;

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">Animation</summary>
      <div className="mt-3 space-y-3">
        <div>
          <p className="mb-1 text-neutral-500">In</p>
          <select
            value={t.animIn ?? "none"}
            onChange={(e) => {
              beginEdit();
              updateText(t.id, { animIn: e.target.value as TextAnim });
            }}
            className={field}
          >
            {TEXT_ANIM_IN.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p className="mb-1 text-neutral-500">Out</p>
          <select
            value={t.animOut ?? "none"}
            onChange={(e) => {
              beginEdit();
              updateText(t.id, { animOut: e.target.value as TextAnim });
            }}
            className={field}
          >
            {TEXT_ANIM_OUT.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p className="mb-1 flex justify-between text-neutral-500">
            <span>Animation length</span>
            <span>{dur.toFixed(1)}s</span>
          </p>
          <input
            type="range"
            min={0.1}
            max={1.5}
            step={0.1}
            value={dur}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateText(t.id, { animDur: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <button
          onClick={() =>
            setAllTextAnim({
              animIn: t.animIn ?? "none",
              animOut: t.animOut ?? "none",
              animDur: t.animDur ?? 0.5,
            })
          }
          className="w-full rounded bg-neutral-800 px-3 py-1.5 text-xs hover:bg-neutral-700"
        >
          Apply to all text (captions)
        </button>
      </div>
    </details>
  );
}