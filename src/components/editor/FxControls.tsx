"use client";

import { DEFAULT_FX, useEditorStore, type Fx, type Easing } from "../../store/editorStore";
import { resolveFxAt } from "../../lib/fxkeys";
import { segStartOf } from "../../lib/xform";
import { fmtTime } from "../../lib/timeline";

const ZERO = {
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  vignette: 0,
  sharpen: 0,
};

const look = (
  brightness: number,
  contrast: number,
  saturation: number,
  extra: Partial<Fx> = {}
): Fx => ({ brightness, contrast, saturation, blur: 0, ...ZERO, ...extra });

const PRESETS: { label: string; fx: Fx }[] = [
  { label: "Normal", fx: look(1, 1, 1) },
  { label: "B&W", fx: look(1, 1.1, 0) },
  { label: "Warm", fx: look(1.05, 1.05, 1.3, { temperature: 25 }) },
  { label: "Cool", fx: look(1, 1.05, 1.1, { temperature: -25 }) },
  { label: "Vivid", fx: look(1.05, 1.2, 1.6) },
  { label: "Fade", fx: look(1.1, 0.85, 0.8, { shadows: 30 }) },
  { label: "Dark", fx: look(0.8, 1.25, 1.1) },
  {
    label: "Cinematic",
    fx: look(1, 1.15, 0.9, {
      temperature: -8,
      shadows: -20,
      highlights: -10,
      vignette: 35,
      sharpen: 15,
    }),
  },
  {
    label: "Golden hour",
    fx: look(1.05, 1.1, 1.2, {
      temperature: 35,
      tint: 5,
      highlights: -10,
      vignette: 20,
    }),
  },
  {
    label: "Moody",
    fx: look(0.9, 1.25, 0.8, {
      temperature: -15,
      shadows: -25,
      vignette: 45,
    }),
  },
  {
    label: "Punchy",
    fx: look(1, 1.15, 1.35, { highlights: -15, shadows: 15, sharpen: 30 }),
  },
  {
    label: "Soft glow",
    fx: look(1.08, 0.9, 1.1, { highlights: 10, vignette: 10 }),
  },
  {
    label: "Auto enhance",
    fx: look(1.04, 1.14, 1.2, {
      highlights: 8,
      shadows: 12,
      sharpen: 12,
    }),
  },
  {
    label: "Teal & Orange",
    fx: look(1.02, 1.15, 1.3, {
      temperature: 20,
      tint: -12,
      shadows: -12,
      highlights: 8,
      vignette: 25,
    }),
  },
  {
    label: "Noir",
    fx: look(0.95, 1.35, 0, {
      shadows: -30,
      highlights: -15,
      vignette: 50,
      sharpen: 20,
    }),
  },
  {
    label: "Retro 80s",
    fx: look(1.06, 0.98, 1.45, {
      temperature: 18,
      tint: 18,
      highlights: 12,
      shadows: 15,
      vignette: 30,
    }),
  },
  {
    label: "Arctic",
    fx: look(1.04, 1.08, 0.75, {
      temperature: -35,
      tint: -8,
      highlights: 15,
      shadows: -10,
    }),
  },
  {
    label: "Bleach bypass",
    fx: look(1, 1.3, 0.35, { highlights: -15, shadows: -10, sharpen: 20 }),
  },
  {
    label: "Cross process",
    fx: look(1.02, 1.25, 1.3, { tint: 22, temperature: -12, shadows: -15 }),
  },
  {
    label: "Sepia",
    fx: look(1.03, 1.05, 0.25, { temperature: 38, tint: 8 }),
  },
  {
    label: "Vintage film",
    fx: look(1.08, 0.9, 0.7, { temperature: 12, shadows: 18, highlights: -18, vignette: 35 }),
  },
  {
    label: "Teal fade",
    fx: look(1.05, 0.95, 0.85, { temperature: -18, tint: -6, shadows: 12 }),
  },
  {
    label: "Sunset punch",
    fx: look(1.06, 1.15, 1.4, { temperature: 28, tint: -6, highlights: -8, sharpen: 18 }),
  },
  {
    label: "Day for night",
    fx: look(0.72, 1.15, 0.6, { temperature: -30, shadows: -20, vignette: 30 }),
  },
  {
    label: "Cyberpunk",
    fx: look(1, 1.2, 1.5, { tint: 28, temperature: -22, shadows: -18, highlights: 6 }),
  },
  {
    label: "Golden mono",
    fx: look(1, 1.1, 0.35, { temperature: 22, tint: 6, vignette: 25 }),
  },
  {
    label: "Flat log",
    fx: look(1.02, 0.78, 0.9, { shadows: 12, highlights: -12 }),
  },
];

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

const BASIC: SliderDef[] = [
  { key: "brightness", label: "Brightness", min: 0.2, max: 2, step: 0.05, digits: 2 },
  { key: "contrast", label: "Contrast", min: 0.2, max: 2, step: 0.05, digits: 2 },
  { key: "saturation", label: "Saturation", min: 0, max: 3, step: 0.05, digits: 2 },
  { key: "blur", label: "Blur", min: 0, max: 10, step: 0.5, digits: 1 },
];

const COLOUR: SliderDef[] = [
  { key: "temperature", label: "Temperature (cool / warm)", min: -100, max: 100, step: 1, digits: 0 },
  { key: "tint", label: "Tint (green / magenta)", min: -100, max: 100, step: 1, digits: 0 },
  { key: "highlights", label: "Highlights", min: -100, max: 100, step: 1, digits: 0 },
  { key: "shadows", label: "Shadows", min: -100, max: 100, step: 1, digits: 0 },
];

const EFFECTS: SliderDef[] = [
  { key: "vignette", label: "Vignette", min: 0, max: 100, step: 1, digits: 0 },
  { key: "sharpen", label: "Sharpen", min: 0, max: 100, step: 1, digits: 0 },
];

export default function FxControls({ segId }: { segId: string }) {
  const stored = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.fx
  );
  const fxKeys = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.fxKeys
  );
  const setFx = useEditorStore((s) => s.setFx);
  const addFxKey = useEditorStore((s) => s.addFxKey);
  const removeFxKey = useEditorStore((s) => s.removeFxKey);
  const clearFxKeys = useEditorStore((s) => s.clearFxKeys);
  const setFxKeyEase = useEditorStore((s) => s.setFxKeyEase);
  const seg = useEditorStore((s) => s.timeline.find((x) => x.id === segId));
  const segStart = useEditorStore((s) => segStartOf(s.timeline, segId));
  const playhead = useEditorStore((s) => s.playhead);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const segDur = seg ? (seg.end - seg.start) / (seg.speed ?? 1) : 0;
  const local = Math.min(Math.max(0, playhead - segStart), segDur);
  const inRange = playhead >= segStart && playhead <= segStart + segDur;
  const resolved = resolveFxAt(stored, fxKeys, local);
  const fx: Fx = resolved;
  const get = (k: NumKey) => fx[k] ?? DEFAULT_FX[k] ?? 0;
  const keyList = fxKeys ?? [];
  const btn =
    "rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40";

  const renderSlider = (s: SliderDef) => (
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
        onChange={(e) => setFx(segId, { [s.key]: Number(e.target.value) })}
        className="w-full accent-cyan-400"
      />
    </div>
  );

  const section = (title: string, defs: SliderDef[]) => (
    <details open className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-3 space-y-3">{defs.map(renderSlider)}</div>
    </details>
  );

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
      <button
        onClick={() => {
          beginEdit();
          setFx(segId, PRESETS[0].fx);
        }}
        className="w-full rounded border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-cyan-400"
      >
        Reset look
      </button>
      <div className="space-y-2 rounded border border-neutral-800 p-2">
        <p className="font-semibold">Animate look</p>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={!inRange}
            onClick={() => addFxKey(segId)}
            className={btn}
          >
            {"\u25C6"} Add keyframe at playhead
          </button>
          {keyList.length > 0 && (
            <button onClick={() => clearFxKeys(segId)} className={btn}>
              Clear FX animation
            </button>
          )}
        </div>
        {keyList.length === 0 ? (
          <p className="text-xs text-neutral-500">
            Add a keyframe, move the playhead, change the look — the grade
            animates between keyframes (brightness → saturation → colour).
          </p>
        ) : (
          <ul className="max-h-32 space-y-1 overflow-y-auto pr-1">
            {keyList.map((k, i) => (
              <li key={i} className="flex items-center gap-2 text-xs">
                <button
                  onClick={() => {
                    setPlaying(false);
                    setPlayhead(segStart + k.t);
                  }}
                  className={`rounded px-2 py-1 font-mono ${
                    Math.abs(local - k.t) < 0.05
                      ? "bg-yellow-300 text-black"
                      : "bg-neutral-800 hover:bg-neutral-700"
                  }`}
                >
                  {"\u25C6"} {fmtTime(k.t)}
                </button>
                <select
                  value={k.ease ?? "ease"}
                  onChange={(e) =>
                    setFxKeyEase(segId, i, e.target.value as Easing)
                  }
                  className="rounded border border-neutral-700 bg-neutral-900 px-1 py-1"
                >
                  <option value="ease">Smooth</option>
                  <option value="linear">Linear</option>
                </select>
                <button
                  onClick={() => removeFxKey(segId, i)}
                  className="ml-auto text-neutral-400 hover:text-red-400"
                >
                  x
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {section("Basic", BASIC)}
      {section("Colour", COLOUR)}
      {section("Effects", EFFECTS)}
    </div>
  );
}