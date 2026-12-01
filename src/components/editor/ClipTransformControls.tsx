"use client";

import { useEditorStore, type Easing } from "../../store/editorStore";
import { resolveXf, segStartOf, XF_PRESETS } from "../../lib/xform";
import { fmtTime } from "../../lib/timeline";
import EaseCurveRow from "./EaseCurveRow";
import { useUiStore } from "../../store/uiStore";

type SliderDef = {
  key: "scale" | "x" | "y" | "rotation";
  label: string;
  min: number;
  max: number;
  step: number;
  fromUi: (v: number) => number;
  toUi: (v: number) => number;
  show: (v: number) => string;
};

const SLIDERS: SliderDef[] = [
  {
    key: "scale",
    label: "Zoom",
    min: 10,
    max: 400,
    step: 1,
    fromUi: (v) => v / 100,
    toUi: (v) => Math.round(v * 100),
    show: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: "x",
    label: "Position X",
    min: -100,
    max: 100,
    step: 0.5,
    fromUi: (v) => v,
    toUi: (v) => v,
    show: (v) => v.toFixed(1),
  },
  {
    key: "y",
    label: "Position Y",
    min: -100,
    max: 100,
    step: 0.5,
    fromUi: (v) => v,
    toUi: (v) => v,
    show: (v) => v.toFixed(1),
  },
  {
    key: "rotation",
    label: "Rotation",
    min: -180,
    max: 180,
    step: 1,
    fromUi: (v) => v,
    toUi: (v) => v,
    show: (v) => `${Math.round(v)} deg`,
  },
];

export default function ClipTransformControls({ segId }: { segId: string }) {
  const seg = useEditorStore((s) => s.timeline.find((x) => x.id === segId));
  const start = useEditorStore((s) => segStartOf(s.timeline, segId));
  const playhead = useEditorStore((s) => s.playhead);
  const setXf = useEditorStore((s) => s.setXf);
  const addXfKey = useEditorStore((s) => s.addXfKey);
  const removeXfKey = useEditorStore((s) => s.removeXfKey);
  const clearXfKeys = useEditorStore((s) => s.clearXfKeys);
  const setXfKeys = useEditorStore((s) => s.setXfKeys);
  const copyKeys = useEditorStore((s) => s.copyClipKeys);
  const pasteKeys = useEditorStore((s) => s.pasteClipKeys);
  const clipboard = useEditorStore((s) => s.animClipboard);
  const setXfEase = useEditorStore((s) => s.setXfEase);
  const setXfCurve = useEditorStore((s) => s.setXfCurve);
  const te = useUiStore((s) => s.lang) === "te";
  const resetXf = useEditorStore((s) => s.resetXf);
  const toggleFlip = useEditorStore((s) => s.toggleFlip);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);
  const setPlaying = useEditorStore((s) => s.setPlaying);

  if (!seg) return null;
  const dur = (seg.end - seg.start) / (seg.speed ?? 1);
  const local = playhead - start;
  const inRange = local >= 0 && local <= dur;
  const pose = resolveXf(seg.xf, Math.min(Math.max(0, local), dur));
  const keys = seg.xf?.keys ?? [];
  const btn =
    "rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40";

  return (
    <details open className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        Transform and animation
      </summary>
      <div className="mt-3 space-y-3">
        {SLIDERS.map((s) => (
          <div key={s.key}>
            <p className="mb-1 flex justify-between text-neutral-500">
              <span>{s.label}</span>
              <span>{s.show(pose[s.key])}</span>
            </p>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={s.toUi(pose[s.key])}
              onPointerDown={beginEdit}
              onChange={(e) =>
                setXf(segId, { [s.key]: s.fromUi(Number(e.target.value)) })
              }
              className="w-full accent-cyan-400"
            />
          </div>
        ))}

        <div>
          <p className="mb-1 text-xs text-neutral-500">Quick animations</p>
          <div className="grid grid-cols-2 gap-1">
            {XF_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => setXfKeys(segId, p.build(dur))}
                className={btn}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            disabled={!inRange}
            onClick={() => addXfKey(segId)}
            className={btn}
          >
            {"\u25C6"} Add keyframe
          </button>
          <button
            disabled={keys.length === 0}
            onClick={() => copyKeys(segId)}
            className={btn}
            title="Copy this camera move"
          >
            Copy
          </button>
          <button
            disabled={clipboard?.kind !== "clip"}
            onClick={() => pasteKeys(segId)}
            className={btn}
            title="Paste the copied camera move, fitted to this clip"
          >
            Paste
          </button>
          {keys.length > 0 && (
            <button onClick={() => clearXfKeys(segId)} className={btn}>
              Clear animation
            </button>
          )}
          <button
            onClick={() => toggleFlip(segId)}
            className={`${btn} ${seg.flipX ? "bg-cyan-400 text-black" : ""}`}
            title="Mirror the picture left to right"
          >
            ⇋ {seg.flipX ? "Mirrored" : "Mirror"}
          </button>
          <button onClick={() => resetXf(segId)} className={btn}>
            Reset transform
          </button>
        </div>

        {keys.length === 0 ? (
          <p className="text-xs text-neutral-500">
            Pick a quick animation, or add a keyframe at the playhead. Then move
            the playhead to another time and change Zoom or Position to create
            the next keyframe automatically.
          </p>
        ) : (
          <ul className="max-h-40 space-y-1 overflow-y-auto pr-1">
            {keys.map((k, i) => (
              <li key={i} className="text-xs">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setPlayhead(start + k.t);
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
                    value={k.curve ? "curve" : (k.ease ?? "ease")}
                    onChange={(e) => {
                      if (e.target.value === "curve") {
                        setXfCurve(segId, i, k.curve ?? [0.42, 0, 0.58, 1]);
                        return;
                      }
                      setXfCurve(segId, i, null);
                      setXfEase(segId, i, e.target.value as Easing);
                    }}
                    className="rounded border border-neutral-700 bg-neutral-900 px-1 py-1 disabled:opacity-40"
                    disabled={i === keys.length - 1}
                    title={
                      i === keys.length - 1
                        ? "The last keyframe has nothing after it"
                        : undefined
                    }
                  >
                    <option value="ease">Smooth</option>
                    <option value="ease-in">Ease in</option>
                    <option value="ease-out">Ease out</option>
                    <option value="linear">Linear</option>
                    <option value="curve">Custom ∿</option>
                  </select>
                  <button
                    onClick={() => removeXfKey(segId, i)}
                    className="ml-auto text-neutral-400 hover:text-red-400"
                  >
                    x
                  </button>
                </div>
                {k.curve && (
                  <EaseCurveRow
                    curve={k.curve}
                    onChange={(c) => setXfCurve(segId, i, c)}
                    te={te}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}