"use client";

import { DEFAULT_FX, useEditorStore, type Fx } from "../../store/editorStore";

const PRESETS: { label: string; fx: Fx }[] = [
  { label: "Normal", fx: DEFAULT_FX },
  { label: "B&W", fx: { brightness: 1, contrast: 1.1, saturation: 0, blur: 0 } },
  { label: "Warm", fx: { brightness: 1.05, contrast: 1.05, saturation: 1.3, blur: 0 } },
  { label: "Vivid", fx: { brightness: 1.05, contrast: 1.2, saturation: 1.6, blur: 0 } },
  { label: "Fade", fx: { brightness: 1.1, contrast: 0.85, saturation: 0.8, blur: 0 } },
  { label: "Dark", fx: { brightness: 0.8, contrast: 1.25, saturation: 1.1, blur: 0 } },
];

const SLIDERS: { key: keyof Fx; label: string; min: number; max: number; step: number }[] = [
  { key: "brightness", label: "Brightness", min: 0.2, max: 2, step: 0.05 },
  { key: "contrast", label: "Contrast", min: 0.2, max: 2, step: 0.05 },
  { key: "saturation", label: "Saturation", min: 0, max: 3, step: 0.05 },
  { key: "blur", label: "Blur", min: 0, max: 10, step: 0.5 },
];

export default function FxControls({ segId }: { segId: string }) {
  const stored = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.fx
  );
  const setFx = useEditorStore((s) => s.setFx);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const fx: Fx = { ...DEFAULT_FX, ...stored };

  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3">
      <p className="font-semibold">Look</p>
      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => {
              beginEdit();
              setFx(segId, p.fx);
            }}
            className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
          >
            {p.label}
          </button>
        ))}
      </div>
      {SLIDERS.map((s) => (
        <div key={s.key}>
          <p className="mb-1 flex justify-between text-neutral-500">
            <span>{s.label}</span>
            <span>{fx[s.key].toFixed(2)}</span>
          </p>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={fx[s.key]}
            onPointerDown={beginEdit}
            onChange={(e) => setFx(segId, { [s.key]: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>
      ))}
    </div>
  );
}