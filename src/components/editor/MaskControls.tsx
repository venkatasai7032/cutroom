"use client";

import { DEFAULT_MASK, type MaskShape, type MaskShapeName } from "../../lib/mask";

const SHAPES: { id: MaskShapeName; label: string }[] = [
  { id: "rect", label: "Rect" },
  { id: "ellipse", label: "Ellipse" },
  { id: "heart", label: "Heart" },
  { id: "star", label: "Star" },
];

/** Shape-mask editor (rect / ellipse / heart / star). */
export default function MaskControls({
  mask,
  onBegin,
  onChange,
  onClear,
}: {
  mask?: MaskShape;
  onBegin: () => void;
  onChange: (m: MaskShape) => void;
  onClear: () => void;
}) {
  const m = mask ?? DEFAULT_MASK;
  const label = "mb-1 flex justify-between text-neutral-500";
  const pct = (v: number) => `${Math.round(v)}%`;
  const slider = (key: "x" | "y" | "w" | "h", text: string, min: number, max: number) => (
    <div key={key}>
      <p className={label}>
        <span>{text}</span>
        <span>{pct(m[key])}</span>
      </p>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={m[key]}
        onPointerDown={onBegin}
        onChange={(e) => onChange({ ...m, [key]: Number(e.target.value) })}
        className="w-full accent-violet-400"
      />
    </div>
  );

  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3">
      <p className="font-semibold">Mask</p>
      <div className="grid grid-cols-5 gap-2">
        {SHAPES.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              onBegin();
              onChange({ ...m, shape: s.id });
            }}
            aria-pressed={!!mask && m.shape === s.id}
            className={`rounded px-2 py-1.5 text-xs ${
              mask && m.shape === s.id
                ? "bg-violet-500 text-white"
                : "bg-neutral-800 hover:bg-neutral-700"
            }`}
          >
            {s.label}
          </button>
        ))}
        <button
          onClick={onClear}
          className={`rounded px-2 py-1.5 text-xs ${
            !mask
              ? "bg-neutral-700 text-white"
              : "bg-neutral-800 hover:bg-neutral-700"
          }`}
        >
          None
        </button>
      </div>
      {mask && (
        <div className="space-y-2">
          {slider("x", "Position X", 0, 100)}
          {slider("y", "Position Y", 0, 100)}
          {slider("w", "Width", 1, 100)}
          {slider("h", "Height", 1, 100)}
        </div>
      )}
      <p className="text-[10px] text-neutral-500">
        Shape masks are not feathered and cannot be inverted yet.
      </p>
    </div>
  );
}
