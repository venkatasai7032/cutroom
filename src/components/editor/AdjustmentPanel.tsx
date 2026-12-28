"use client";

import { useState } from "react";
import {
  useEditorStore,
  type AdjustKey,
  type Fx,
} from "../../store/editorStore";
import { fmtTime, totalDuration } from "../../lib/timeline";
import { activeAdjustmentLayers } from "../../lib/adjust";
import { DEFAULT_MASK, type Mask } from "../../lib/mask";

const BLEND_MODES: { id: string; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "multiply", label: "Multiply" },
  { id: "screen", label: "Screen" },
  { id: "overlay", label: "Overlay" },
  { id: "darken", label: "Darken" },
  { id: "lighten", label: "Lighten" },
  { id: "color", label: "Color" },
  { id: "luminosity", label: "Luminosity" },
];

/** Quick one-click looks. Applying one is undoable (updateAdjustment). */
const PRESETS: { id: string; label: string; fx: Partial<Fx> }[] = [
  {
    id: "cinematic-contrast",
    label: "Cinematic contrast",
    fx: { brightness: 0.95, contrast: 1.25, saturation: 0.92, vignette: 30, shadows: -15 },
  },
  { id: "warm", label: "Warm", fx: { temperature: 25, saturation: 1.1 } },
  { id: "cool", label: "Cool", fx: { temperature: -25, saturation: 0.95 } },
  {
    id: "black-white",
    label: "Black and white",
    fx: { saturation: 0, contrast: 1.1 },
  },
  { id: "soft-blur", label: "Soft blur", fx: { blur: 2, brightness: 1.05 } },
  {
    id: "vignette-focus",
    label: "Vignette focus",
    fx: { vignette: 50, blur: 0.5, contrast: 1.05 },
  },
];

type FxRow = {
  key: keyof Fx;
  label: string;
  min: number;
  max: number;
  step: number;
  neutral: number;
};

const FX_ROWS: FxRow[] = [
  { key: "brightness", label: "Brightness", min: 0, max: 2, step: 0.01, neutral: 1 },
  { key: "contrast", label: "Contrast", min: 0, max: 2, step: 0.01, neutral: 1 },
  { key: "saturation", label: "Saturation", min: 0, max: 2, step: 0.01, neutral: 1 },
  { key: "blur", label: "Blur", min: 0, max: 20, step: 0.1, neutral: 0 },
  { key: "temperature", label: "Temperature", min: -100, max: 100, step: 1, neutral: 0 },
  { key: "tint", label: "Tint", min: -100, max: 100, step: 1, neutral: 0 },
  { key: "highlights", label: "Highlights", min: -100, max: 100, step: 1, neutral: 0 },
  { key: "shadows", label: "Shadows", min: -100, max: 100, step: 1, neutral: 0 },
  { key: "sharpen", label: "Sharpen", min: 0, max: 100, step: 1, neutral: 0 },
  { key: "vignette", label: "Vignette", min: 0, max: 100, step: 1, neutral: 0 },
];

export default function AdjustmentPanel() {
  const adjustments = useEditorStore((s) => s.adjustments);
  const selectedAdjustmentId = useEditorStore((s) => s.selectedAdjustmentId);
  const addAdjustment = useEditorStore((s) => s.addAdjustment);
  const updateAdjustment = useEditorStore((s) => s.updateAdjustment);
  const removeAdjustment = useEditorStore((s) => s.removeAdjustment);
  const toggleAdjustmentEnabled = useEditorStore((s) => s.toggleAdjustmentEnabled);
  const duplicateAdjustment = useEditorStore((s) => s.duplicateAdjustment);
  const selectAdjustment = useEditorStore((s) => s.selectAdjustment);
  const playhead = useEditorStore((s) => s.playhead);
  const timeline = useEditorStore((s) => s.timeline);
  const total = totalDuration(timeline);
  const [openId, setOpenId] = useState<string | null>(null);
  const live = activeAdjustmentLayers(adjustments, playhead);

  const isOpen = (id: string) => openId === id || selectedAdjustmentId === id;

  return (
    <div className="rounded border border-neutral-800 p-2">
      <div className="flex items-center justify-between mb-2">
        <p className="font-semibold">Adjustment layer</p>
        <button
          onClick={() => {
            addAdjustment({ start: playhead, duration: 3 });
            setOpenId(useEditorStore.getState().adjustments.at(-1)?.id ?? null);
            selectAdjustment(
              useEditorStore.getState().adjustments.at(-1)?.id ?? null
            );
          }}
          disabled={total <= 0}
          className="rounded bg-amber-400/15 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/25 disabled:opacity-40"
          aria-label="Add adjustment layer"
        >
          + Add
        </button>
      </div>

      {adjustments.length === 0 && (
        <p className="mt-1 text-[11px] leading-snug text-neutral-500">
          Grades everything under it for its time span — one look across many
          clips without touching each clip. Lower layers apply first, higher
          layers apply on top.
        </p>
      )}

      <div className="mt-2 space-y-1">
        {adjustments.map((a) => {
          const open = isOpen(a.id);
          const layerLive = live.some((l) => l.adjustment.id === a.id);
          return (
            <div
              key={a.id}
              className={`rounded border px-1.5 py-1 text-[11px] ${
                layerLive
                  ? "border-amber-400/50 bg-amber-400/5"
                  : "border-neutral-800"
              }`}
            >
              <div className="flex items-center gap-1 mb-1">
                <button
                  onClick={() => {
                    setOpenId(open ? null : a.id);
                    selectAdjustment(open ? null : a.id);
                    useEditorStore.getState().setPlayhead(a.start + 0.01);
                  }}
                  className="min-w-0 flex-1 truncate text-left"
                  title={`Jump to ${a.name}`}
                  aria-label={`Adjustment layer ${fmtTime(a.start)} to ${fmtTime(a.start + a.duration)}`}
                >
                  {fmtTime(a.start)} → {fmtTime(a.start + a.duration)}
                </button>
                <label
                  className="flex items-center gap-1 text-[10px] text-neutral-400 cursor-pointer select-none"
                  title={a.enabled ? "Enabled" : "Disabled"}
                >
                  <input
                    type="checkbox"
                    checked={a.enabled}
                    onChange={() => toggleAdjustmentEnabled(a.id)}
                    className="accent-amber-400"
                    aria-checked={a.enabled}
                  />
                  {a.enabled ? "Enabled" : "Disabled"}
                </label>
                <button
                  onClick={() => duplicateAdjustment(a.id)}
                  className="text-neutral-500 hover:text-amber-400"
                  title="Duplicate layer"
                  aria-label="Duplicate adjustment layer"
                >
                  ↳
                </button>
                <button
                  onClick={() => removeAdjustment(a.id)}
                  className="text-neutral-500 hover:text-red-400"
                  title="Delete layer"
                  aria-label="Delete adjustment layer"
                >
                  ✕
                </button>
              </div>

              {open && (
                <div className="mt-1 space-y-1.5 border-t border-neutral-800 pt-1.5">
                  <label className="flex items-center gap-1">
                    <span className="w-16 text-neutral-500">Name</span>
                    <input
                      type="text"
                      value={a.name}
                      onChange={(e) =>
                        updateAdjustment(a.id, { name: e.target.value })
                      }
                      className="w-32 rounded bg-neutral-800 px-1 py-0.5 text-[10px]"
                      aria-label="Adjustment layer name"
                    />
                  </label>

                  <div className="grid grid-cols-3 gap-1 mb-1">
                    {PRESETS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() =>
                          updateAdjustment(a.id, { fx: { ...a.fx, ...p.fx } })
                        }
                        className="overflow-hidden rounded border border-neutral-800 hover:border-amber-400"
                        title={p.label}
                        aria-label={`Apply preset ${p.label}`}
                      >
                        <span
                          className="block h-5 w-full"
                          style={{
                            background: "linear-gradient(135deg, hsl(28 60% 55%), hsl(200 55% 50%))",
                            filter: `brightness(${p.fx.brightness ?? 1}) contrast(${p.fx.contrast ?? 1}) saturate(${p.fx.saturation ?? 1})`,
                          }}
                        />
                        <span className="block truncate px-1 py-0.5 text-[10px]">
                          {p.label}
                        </span>
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 text-[10px]">
                    <span className="w-16 text-neutral-500">Blend</span>
                    <select
                      value={a.blend}
                      onChange={(e) => updateAdjustment(a.id, { blend: e.target.value })}
                      className="rounded bg-neutral-800 px-1 py-0.5 text-[10px] border border-neutral-700"
                      aria-label="Adjustment layer blend mode"
                    >
                      {BLEND_MODES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <span className="w-16 text-neutral-500">Opacity</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={a.opacity}
                      onChange={(e) =>
                        updateAdjustment(a.id, { opacity: Number(e.target.value) })
                      }
                      className="w-20 accent-amber-400"
                      aria-label="Adjustment layer opacity"
                    />
                    <span className="w-16 text-neutral-500 text-right">
                      {Number(a.opacity).toFixed(2)}
                    </span>
                  </label>

                  {FX_ROWS.map(({ key, label, min, max, step, neutral }) => {
                    const value = a.fx[key] ?? neutral;
                    return (
                      <label key={key} className="block">
                        <span className="flex justify-between text-neutral-500 text-[10px]">
                          <span>{label}</span>
                          <span>{Number(value).toFixed(2)}</span>
                        </span>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          step={step}
                          value={value}
                          onChange={(e) =>
                            updateAdjustment(a.id, {
                              fx: { [key]: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-amber-400"
                          aria-label={label}
                        />
                      </label>
                    );
                  })}

                  <div className="border-t border-neutral-800 pt-1 mt-1">
                    <label className="flex items-center gap-2 text-[10px]">
                      <span className="w-16 text-neutral-500">Mask</span>
                      <input
                        type="checkbox"
                        checked={!!a.mask?.enabled}
                        onChange={(e) =>
                          updateAdjustment(a.id, {
                            mask: e.target.checked
                              ? { ...DEFAULT_MASK, enabled: true }
                              : undefined,
                          })
                        }
                        className="accent-amber-400"
                        aria-label="Adjustment layer mask enabled"
                      />
                      <span className="text-neutral-400">
                        {a.mask?.enabled ? "On" : "Off"}
                      </span>
                    </label>
                    {a.mask && (
                      <div className="mt-1 space-y-1">
                        <label className="flex items-center gap-2 text-[10px]">
                          <span className="w-16 text-neutral-500">Shape</span>
                          <select
                            value={a.mask.shape}
                            onChange={(e) =>
                              updateAdjustment(a.id, {
                                mask: { ...a.mask!, shape: e.target.value as Mask["shape"] },
                              })
                            }
                            className="rounded bg-neutral-800 px-1 py-0.5 text-[10px] border border-neutral-700 w-24"
                          >
                            <option value="circle">Circle</option>
                            <option value="rect">Rectangle</option>
                            <option value="linear">Linear</option>
                          </select>
                          <span className="w-16 text-neutral-500">Feather</span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            step="1"
                            value={a.mask.feather}
                            onChange={(e) =>
                              updateAdjustment(a.id, {
                                mask: { ...a.mask!, feather: Number(e.target.value) },
                              })
                            }
                            className="w-20 accent-amber-400"
                          />
                          <span className="w-16 text-neutral-500 text-right">
                            {a.mask.feather}
                          </span>
                        </label>
                      </div>
                    )}

                    <div className="mt-1 border-t border-neutral-800 pt-1">
                      <label className="flex items-center gap-2 text-[10px] text-neutral-500">
                        <span className="w-16">Keyframes</span>
                        <span>
                          {a.keys?.length ?? 0} keyframe
                          {a.keys?.length !== 1 ? "s" : ""} at
                          {a.keys?.map((k) => k.t.toFixed(2)).join(", ") ?? "—"}
                        </span>
                      </label>
                      <button
                        onClick={() => {
                          const key: AdjustKey = {
                            t: Math.max(
                              0,
                              Math.min(a.duration, playhead - a.start)
                            ),
                            opacity: a.opacity,
                            brightness: a.fx.brightness,
                            contrast: a.fx.contrast,
                            saturation: a.fx.saturation,
                            blur: a.fx.blur,
                            temperature: a.fx.temperature,
                            tint: a.fx.tint,
                            vignette: a.fx.vignette,
                          };
                          const keys = [...(a.keys ?? []), key].sort(
                            (x, y) => x.t - y.t
                          );
                          updateAdjustment(a.id, { keys });
                        }}
                        disabled={playhead < a.start || playhead >= a.start + a.duration}
                        className="rounded border border-neutral-800 bg-neutral-800/50 px-1.5 py-0.5 text-[10px] text-neutral-300 hover:border-amber-400 disabled:opacity-40"
                        title="Add keyframe at playhead"
                        aria-label="Add adjustment keyframe at playhead"
                      >
                        Add keyframe
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
