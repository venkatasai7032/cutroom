"use client";

import { useEditorStore, DEFAULT_FX, type Fx } from "../../store/editorStore";

type NumKey =
  | "brightness"
  | "contrast"
  | "saturation"
  | "blur"
  | "temperature"
  | "tint"
  | "highlights"
  | "shadows"
  | "vignette"
  | "sharpen";

type SliderDef = {
  key: NumKey;
  label: string;
  min: number;
  max: number;
  step: number;
  digits: number;
};

const SLIDERS: SliderDef[] = [
  { key: "brightness", label: "Brightness", min: 0.2, max: 2, step: 0.05, digits: 2 },
  { key: "contrast", label: "Contrast", min: 0.2, max: 2, step: 0.05, digits: 2 },
  { key: "saturation", label: "Saturation", min: 0, max: 3, step: 0.05, digits: 2 },
  { key: "blur", label: "Blur", min: 0, max: 10, step: 0.5, digits: 1 },
  { key: "temperature", label: "Temperature", min: -100, max: 100, step: 1, digits: 0 },
  { key: "tint", label: "Tint", min: -100, max: 100, step: 1, digits: 0 },
  { key: "highlights", label: "Highlights", min: -100, max: 100, step: 1, digits: 0 },
  { key: "shadows", label: "Shadows", min: -100, max: 100, step: 1, digits: 0 },
  { key: "vignette", label: "Vignette", min: 0, max: 100, step: 1, digits: 0 },
  { key: "sharpen", label: "Sharpen", min: 0, max: 100, step: 1, digits: 0 },
];

/** Grade controls for an adjustment layer (an overlay carrying Fx). */
export default function AdjustmentControls({ overlayId }: { overlayId: string }) {
  const fx = useEditorStore(
    (s) => s.overlays.find((x) => x.id === overlayId)?.fx
  );
  const updateOverlay = useEditorStore((s) => s.updateOverlay);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  if (!fx) return null;
  const get = (k: NumKey) => fx[k] ?? DEFAULT_FX[k] ?? 0;

  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">
        Adjustment layers apply their grade to the base video underneath —
        non-destructively. Brightness/contrast/saturation multiply; the
        colour axes add.
      </p>
      <button
        onClick={() => {
          beginEdit();
          updateOverlay(overlayId, { fx: { ...DEFAULT_FX } });
        }}
        className="w-full rounded border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-cyan-400"
      >
        Reset adjustment
      </button>
      {SLIDERS.map((s) => (
        <div key={s.key}>
          <p className="mb-1 flex justify-between text-neutral-500">
            <span>{s.label}</span>
            <span>{get(s.key).toFixed(s.digits)}</span>
          </p>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={get(s.key)}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(overlayId, {
                fx: { ...fx, [s.key]: Number(e.target.value) } as Fx,
              })
            }
            className="w-full accent-violet-400"
          />
        </div>
      ))}
    </div>
  );
}
