"use client";

import { useEditorStore } from "../../store/editorStore";
import {
  DEFAULT_MASK,
  resolveMask,
  type Mask,
  type MaskShape,
  type MaskValues,
} from "../../lib/mask";

function pickValues(v: MaskValues): MaskValues {
  return {
    x: v.x,
    y: v.y,
    w: v.w,
    h: v.h,
    rotation: v.rotation,
    feather: v.feather,
    angle: v.angle,
  };
}

const SHAPES: { id: MaskShape; label: string }[] = [
  { id: "circle", label: "Circle" },
  { id: "rect", label: "Box" },
  { id: "linear", label: "Linear" },
];

const FIELDS: {
  key: keyof MaskValues;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}[] = [
  { key: "w", label: "Width", min: 2, max: 100, step: 1, unit: "%" },
  { key: "h", label: "Height", min: 2, max: 100, step: 1, unit: "%" },
  { key: "x", label: "Position X", min: 0, max: 100, step: 1, unit: "%" },
  { key: "y", label: "Position Y", min: 0, max: 100, step: 1, unit: "%" },
  { key: "rotation", label: "Rotation", min: -180, max: 180, step: 1, unit: "°" },
  { key: "feather", label: "Feather", min: 0, max: 100, step: 1 },
  { key: "angle", label: "Angle", min: -180, max: 180, step: 1, unit: "°" },
];

/** Mask editor shared by main clips and layers. */
export default function MaskControls({
  value,
  localTime,
  onChange,
  blur = 0,
  onBlur,
}: {
  value?: Mask;
  localTime: number;
  onChange: (mask: Mask | undefined) => void;
  /** Blur inside the shape (0 - 100), for hiding faces or plates. */
  blur?: number;
  onBlur?: (v: number) => void;
}) {
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const enabled = !!value?.enabled;
  const mask = value ?? DEFAULT_MASK;
  const current = resolveMask(mask, localTime);
  const keys = value?.keys ?? [];

  const setValue = (patch: Partial<MaskValues>) => {
    if (!value) return;
    beginEdit();
    if (value.keys && value.keys.length > 0) {
      const list = [...value.keys];
      const at = list.findIndex((k) => Math.abs(k.t - localTime) < 0.06);
      const next = { ...current, ...patch, t: localTime };
      if (at >= 0) list[at] = next;
      else list.push(next);
      list.sort((a, b) => a.t - b.t);
      const base = pickValues(next);
      onChange({ ...value, ...base, keys: list });
    } else {
      onChange({ ...value, ...patch });
    }
  };

  const addKey = () => {
    beginEdit();
    const list = [...keys];
    const at = list.findIndex((k) => Math.abs(k.t - localTime) < 0.06);
    const next = { ...current, t: localTime };
    if (at >= 0) list[at] = next;
    else list.push(next);
    list.sort((a, b) => a.t - b.t);
    onChange({ ...mask, ...current, keys: list });
  };

  const removeKey = () => {
    beginEdit();
    const idx = keys.reduce(
      (best, k, i) => {
        const d = Math.abs(k.t - localTime);
        return d < best.d ? { d, i } : best;
      },
      { d: Infinity, i: -1 }
    );
    if (idx.i < 0 || idx.d > 0.2) return;
    const list = keys.filter((_, i) => i !== idx.i);
    onChange({ ...mask, keys: list.length ? list : undefined });
  };

  return (
    <details
      className="rounded-xl border border-white/10 p-2"
      open={enabled || undefined}
    >
      <summary className="cursor-pointer font-semibold">
        Mask {enabled ? "· on" : ""}
      </summary>

      <div className="mt-3 space-y-3">
        <button
          onClick={() => {
            beginEdit();
            if (!value) onChange({ ...DEFAULT_MASK });
            else onChange({ ...value, enabled: !value.enabled });
          }}
          className={`w-full rounded px-2 py-1.5 text-xs font-semibold ${
            enabled
              ? "bg-cyan-400 text-black"
              : "bg-white/[0.06] hover:bg-white/[0.1]"
          }`}
        >
          {enabled ? "Mask enabled" : "Enable mask"}
        </button>

        {enabled && (
          <>
            <div className="grid grid-cols-3 gap-1">
              {SHAPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    beginEdit();
                    onChange({ ...mask, shape: s.id });
                  }}
                  className={`rounded px-1 py-1 text-[11px] ${
                    mask.shape === s.id
                      ? "bg-cyan-400 text-black"
                      : "bg-white/[0.06] hover:bg-white/[0.1]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {FIELDS.filter(
              (f) => f.key !== "angle" || mask.shape === "linear"
            ).map((f) => (
              <div key={f.key}>
                <p className="mb-1 flex justify-between text-neutral-500">
                  <span>{f.label}</span>
                  <span>
                    {Math.round(current[f.key])}
                    {f.unit ?? ""}
                  </span>
                </p>
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={Math.round(current[f.key])}
                  onPointerDown={beginEdit}
                  onChange={(e) =>
                    setValue({ [f.key]: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            ))}

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={mask.invert}
                onChange={(e) => {
                  beginEdit();
                  onChange({ ...mask, invert: e.target.checked });
                }}
                className="accent-cyan-400"
              />
              <span>Invert mask</span>
            </label>

            {onBlur && (
              <div>
                <p className="mb-1 flex justify-between text-xs text-neutral-500">
                  <span>Blur inside mask</span>
                  <span>{Math.round(blur)}%</span>
                </p>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={blur}
                  onPointerDown={beginEdit}
                  onChange={(e) => onBlur(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
                <button
                  onClick={() => {
                    beginEdit();
                    onChange({
                      ...mask,
                      enabled: true,
                      shape: "circle",
                      x: 50,
                      y: 40,
                      w: 30,
                      h: 40,
                      feather: 8,
                    });
                    onBlur(80);
                  }}
                  className="mt-1 w-full rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
                >
                  Face / plate blur preset
                </button>
              </div>
            )}

            <div className="rounded bg-neutral-900/70 p-2">
              <p className="mb-1 flex justify-between text-[11px] text-neutral-500">
                <span>Keyframes</span>
                <span>{keys.length}</span>
              </p>
              {keys.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {keys.map((k, i) => (
                    <button
                      key={`${k.t}-${i}`}
                      onClick={() => {
                        beginEdit();
                        onChange({
                          ...mask,
                          ...k,
                          keys: keys.map((x, j) =>
                            j === i ? { ...x, t: localTime } : x
                          ),
                        });
                      }}
                      title="Jump this keyframe to the playhead"
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        Math.abs(k.t - localTime) < 0.1
                          ? "bg-cyan-400 text-black"
                          : "bg-white/[0.06] hover:bg-white/[0.1]"
                      }`}
                    >
                      {k.t.toFixed(2)}s
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-3 gap-1">
                <button
                  onClick={addKey}
                  className="rounded bg-neutral-800 px-1 py-1 text-[11px] hover:bg-neutral-700"
                >
                  Add key
                </button>
                <button
                  onClick={removeKey}
                  disabled={keys.length === 0}
                  className="rounded bg-neutral-800 px-1 py-1 text-[11px] hover:bg-neutral-700 disabled:opacity-40"
                >
                  Remove
                </button>
                <button
                  onClick={() => {
                    beginEdit();
                    onChange({ ...mask, keys: undefined });
                  }}
                  disabled={keys.length === 0}
                  className="rounded bg-neutral-800 px-1 py-1 text-[11px] hover:bg-neutral-700 disabled:opacity-40"
                >
                  Clear
                </button>
              </div>
              <p className="mt-1 text-[10px] leading-snug text-neutral-500">
                Keyframes animate the mask over time (spotlight, reveal,
                wipe).
              </p>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
