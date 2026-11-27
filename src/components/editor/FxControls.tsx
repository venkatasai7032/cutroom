"use client";

import { DEFAULT_FX, useEditorStore, type Fx } from "../../store/editorStore";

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
  const setFx = useEditorStore((s) => s.setFx);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const fx: Fx = { ...DEFAULT_FX, ...stored };
  const get = (k: NumKey) => fx[k] ?? DEFAULT_FX[k] ?? 0;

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
      {section("Basic", BASIC)}
      {section("Colour", COLOUR)}
      {section("Effects", EFFECTS)}
    </div>
  );
}