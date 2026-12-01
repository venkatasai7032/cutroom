"use client";

import { BEZIER_PRESETS, type Bezier } from "../../lib/easing";

const FIELDS: { i: 0 | 1 | 2 | 3; label: string }[] = [
  { i: 0, label: "x1" },
  { i: 1, label: "y1" },
  { i: 2, label: "x2" },
  { i: 3, label: "y2" },
];

const same = (a?: Bezier, b?: Bezier) =>
  !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) < 0.005);

/**
 * The four numbers of a cubic-bezier, with four presets worth knowing. Leaving
 * it empty hands the keyframe back to the named easings.
 */
export default function EaseCurveRow({
  curve,
  onChange,
  te,
}: {
  curve?: Bezier;
  onChange: (curve: Bezier | null) => void;
  te: boolean;
}) {
  const value = curve ?? [0.42, 0, 0.58, 1];
  return (
    <div className="mt-1 rounded border border-neutral-800 px-1.5 py-1">
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[10px] text-neutral-500">∿</span>
        {BEZIER_PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => onChange(p.curve)}
            className={`rounded px-1 py-0.5 text-[10px] ${
              same(curve, p.curve)
                ? "bg-cyan-400 font-semibold text-black"
                : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
            }`}
            title={`cubic-bezier(${p.curve.join(", ")})`}
          >
            {te ? p.labelTe : p.label}
          </button>
        ))}
        {curve && (
          <button
            onClick={() => onChange(null)}
            className="ml-auto rounded bg-neutral-800 px-1 py-0.5 text-[10px] text-neutral-400 hover:text-red-300"
            title={te ? "కర్వ్ తీసేయి" : "Remove the curve"}
          >
            ✕
          </button>
        )}
      </div>
      <div className="mt-1 flex items-center gap-1">
        {FIELDS.map((f) => (
          <label key={f.label} className="flex items-center gap-0.5">
            <span className="text-[9px] text-neutral-500">{f.label}</span>
            <input
              type="number"
              step={0.05}
              value={value[f.i]}
              onChange={(e) => {
                const next = [...value] as Bezier;
                const n = Number(e.target.value);
                next[f.i] = Number.isFinite(n) ? n : 0;
                onChange(next);
              }}
              className="w-11 rounded border border-neutral-700 bg-neutral-900 px-1 py-0.5 text-[10px]"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
