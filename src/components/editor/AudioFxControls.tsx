"use client";

import {
  VOICE_PRESETS,
  type AudioFx,
  hasAudioFx,
} from "../../lib/audioFx";

type NumKey = "eqLow" | "eqMid" | "eqHigh" | "compress" | "reverb" | "pitch";

type SliderDef = {
  key: NumKey;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
};

const SLIDERS: SliderDef[] = [
  { key: "eqLow", label: "Bass (220 Hz)", min: -12, max: 12, step: 0.5, format: (v) => `${v.toFixed(1)} dB` },
  { key: "eqMid", label: "Mids (1 kHz)", min: -12, max: 12, step: 0.5, format: (v) => `${v.toFixed(1)} dB` },
  { key: "eqHigh", label: "Treble (5.5 kHz)", min: -12, max: 12, step: 0.5, format: (v) => `${v.toFixed(1)} dB` },
  { key: "compress", label: "Compressor", min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "reverb", label: "Reverb (wet)", min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "pitch", label: "Pitch (semitones)", min: -12, max: 12, step: 0.5, format: (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)} st` },
];

/**
 * FX rack controls — EQ / compressor / reverb / tape-style pitch voice
 * changer. Works for audio items and base-video segments alike.
 */
export default function AudioFxControls({
  fx,
  onBegin,
  onChange,
  onReset,
}: {
  fx?: AudioFx;
  onBegin: () => void;
  onChange: (fx: AudioFx | undefined) => void;
  onReset: () => void;
}) {
  const get = (k: NumKey) => fx?.[k] ?? 0;
  const cur: AudioFx = fx ?? {};

  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3">
      <p className="font-semibold">FX rack</p>
      <div>
        <p className="mb-1 text-xs text-neutral-500">Voice / presets</p>
        <div className="grid grid-cols-4 gap-1">
          {VOICE_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onBegin();
                onChange(p.fx ? { ...p.fx } : undefined);
              }}
              className="rounded bg-neutral-800 px-1 py-1.5 text-[11px] hover:bg-neutral-700"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {SLIDERS.map((s) => (
        <div key={s.key}>
          <p className="mb-1 flex justify-between text-neutral-500">
            <span>{s.label}</span>
            <span>{s.format(get(s.key))}</span>
          </p>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={get(s.key)}
            onPointerDown={onBegin}
            onChange={(e) =>
              onChange({ ...cur, [s.key]: Number(e.target.value) })
            }
            className="w-full accent-emerald-400"
          />
        </div>
      ))}
      {hasAudioFx(fx) && (
        <button
          onClick={onReset}
          className="w-full rounded border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-emerald-400"
        >
          Reset FX rack
        </button>
      )}
      <p className="text-[10px] text-neutral-500">
        Pitch is tape-style: it re-times the clip (no formant preservation).
        Reverb is a generated impulse — no external IR files.
      </p>
    </div>
  );
}
