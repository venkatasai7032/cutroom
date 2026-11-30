"use client";

import { useState } from "react";
import { DEFAULT_FX, useEditorStore, type Fx } from "../../store/editorStore";
import { fmtTime, totalDuration } from "../../lib/timeline";
import { activeAt } from "../../lib/adjust";

const ZERO: Partial<Fx> = {
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  vignette: 0,
  sharpen: 0,
};

const presets: { label: string; fx: Fx }[] = [
  { label: "Neutral", fx: { ...DEFAULT_FX, ...ZERO } },
  { label: "Warm", fx: { brightness: 1.05, contrast: 1.05, saturation: 1.2, blur: 0, ...ZERO, temperature: 30 } },
  { label: "Cool", fx: { brightness: 1, contrast: 1.08, saturation: 1.05, blur: 0, ...ZERO, temperature: -30 } },
  { label: "B&W", fx: { brightness: 1.02, contrast: 1.15, saturation: 0, blur: 0, ...ZERO } },
  { label: "Cinematic", fx: { brightness: 0.98, contrast: 1.18, saturation: 0.92, blur: 0, ...ZERO, temperature: -10, shadows: -20, vignette: 40, sharpen: 15 } },
  { label: "Dreamy", fx: { brightness: 1.06, contrast: 0.92, saturation: 1.1, blur: 1.5, ...ZERO, highlights: 15, vignette: 20 } },
];

const SWATCH =
  "linear-gradient(135deg, hsl(28 60% 55%), hsl(200 55% 50%))";

export default function AdjustmentPanel() {
  const adjustments = useEditorStore((s) => s.adjustments);
  const addAdjustment = useEditorStore((s) => s.addAdjustment);
  const updateAdjustment = useEditorStore((s) => s.updateAdjustment);
  const removeAdjustment = useEditorStore((s) => s.removeAdjustment);
  const playhead = useEditorStore((s) => s.playhead);
  const timeline = useEditorStore((s) => s.timeline);
  const [openId, setOpenId] = useState<string | null>(null);
  const total = totalDuration(timeline);
  const live = activeAt(adjustments, playhead);

  return (
    <div className="rounded border border-neutral-800 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Adjustment layer</p>
        <button
          onClick={() => {
            addAdjustment({ start: playhead, duration: 3 });
            setOpenId(useEditorStore.getState().adjustments.at(-1)?.id ?? null);
          }}
          disabled={total <= 0}
          className="rounded bg-amber-400/15 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/25 disabled:opacity-40"
        >
          + Add
        </button>
      </div>
      {adjustments.length === 0 && (
        <p className="mt-1 text-[11px] leading-snug text-neutral-500">
          Grades everything under it for its time span — one look across many
          clips without touching each clip.
        </p>
      )}
      <div className="mt-2 space-y-1">
        {adjustments.map((a) => {
          const open = openId === a.id;
          return (
            <div
              key={a.id}
              className={`rounded border px-1.5 py-1 text-[11px] ${
                live?.id === a.id
                  ? "border-amber-400/50 bg-amber-400/5"
                  : "border-neutral-800"
              }`}
            >
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    setOpenId(open ? null : a.id);
                    useEditorStore.getState().setPlayhead(a.start + 0.01);
                  }}
                  className="min-w-0 flex-1 truncate text-left"
                  title="Jump to the layer"
                >
                  {fmtTime(a.start)} → {fmtTime(a.start + a.duration)}
                </button>
                <button
                  onClick={() => removeAdjustment(a.id)}
                  className="text-neutral-500 hover:text-red-400"
                  title="Delete layer"
                >
                  ✕
                </button>
              </div>
              {open && (
                <div className="mt-1 space-y-1.5 border-t border-neutral-800 pt-1.5">
                  <label className="flex items-center gap-1">
                    <span className="w-12 text-neutral-500">Start</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={Math.max(0, total - 0.2)}
                      value={Number(a.start.toFixed(2))}
                      onChange={(e) =>
                        updateAdjustment(a.id, { start: Number(e.target.value) })
                      }
                      className="w-16 rounded bg-neutral-800 px-1 py-0.5"
                    />
                    <span className="w-12 text-neutral-500">Length</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0.2}
                      max={Math.max(0.2, total - a.start)}
                      value={Number(a.duration.toFixed(2))}
                      onChange={(e) =>
                        updateAdjustment(a.id, {
                          duration: Number(e.target.value),
                        })
                      }
                      className="w-16 rounded bg-neutral-800 px-1 py-0.5"
                    />
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {presets.map((p) => (
                      <button
                        key={p.label}
                        onClick={() => updateAdjustment(a.id, { fx: p.fx })}
                        className="overflow-hidden rounded border border-neutral-800 hover:border-amber-400"
                      >
                        <span
                          className="block h-5 w-full"
                          style={{
                            background: SWATCH,
                            filter: `brightness(${p.fx.brightness}) contrast(${p.fx.contrast}) saturate(${p.fx.saturation})`,
                          }}
                        />
                        <span className="block truncate px-1 py-0.5 text-[10px]">
                          {p.label}
                        </span>
                      </button>
                    ))}
                  </div>
                  {(
                    [
                      ["brightness", "Brightness", 0.5, 1.5, 0.01],
                      ["contrast", "Contrast", 0.5, 1.5, 0.01],
                      ["saturation", "Saturation", 0, 2, 0.01],
                      ["temperature", "Temperature", -100, 100, 1],
                      ["vignette", "Vignette", 0, 100, 1],
                      ["blur", "Blur", 0, 10, 0.1],
                    ] as const
                  ).map(([key, label, min, max, step]) => (
                    <label key={key} className="block">
                      <span className="flex justify-between text-neutral-500">
                        <span>{label}</span>
                        <span>{Number(a.fx[key] ?? 0).toFixed(2)}</span>
                      </span>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={Number(a.fx[key] ?? (key === "brightness" || key === "contrast" || key === "saturation" ? 1 : 0))}
                        onChange={(e) =>
                          updateAdjustment(a.id, {
                            fx: { [key]: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-amber-400"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
