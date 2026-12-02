"use client";

import { useEditorStore, type Easing } from "../../store/editorStore";
import { OVERLAY_PRESETS } from "../../lib/animation";
import { fmtTime } from "../../lib/timeline";
import EaseCurveRow from "./EaseCurveRow";
import { useUiStore } from "../../store/uiStore";

export default function KeyframeControls({ overlayId }: { overlayId: string }) {
  const o = useEditorStore((s) => s.overlays.find((x) => x.id === overlayId));
  const playhead = useEditorStore((s) => s.playhead);
  const addKeyframe = useEditorStore((s) => s.addKeyframe);
  const removeKeyframe = useEditorStore((s) => s.removeKeyframe);
  const clearKeyframes = useEditorStore((s) => s.clearKeyframes);
  const setKeyframes = useEditorStore((s) => s.setKeyframes);
  const setKeyEase = useEditorStore((s) => s.setKeyEase);
  const setKeyCurve = useEditorStore((s) => s.setKeyCurve);
  const te = useUiStore((s) => s.lang) === "te";
  const copyKeys = useEditorStore((s) => s.copyOverlayKeys);
  const pasteKeys = useEditorStore((s) => s.pasteOverlayKeys);
  const clipboard = useEditorStore((s) => s.animClipboard);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);
  const setPlaying = useEditorStore((s) => s.setPlaying);

  if (!o) return null;
  const keys = o.keys ?? [];
  const local = playhead - o.start;
  const inRange = local >= 0 && local <= o.duration;
  const btn =
    "rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40";

  return (
    <details open className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">Animation</summary>
      <div className="mt-3 space-y-3">
        <div>
          <p className="mb-1 text-xs text-neutral-500">Quick presets</p>
          <div className="grid grid-cols-3 gap-1">
            {OVERLAY_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => setKeyframes(o.id, p.build(o))}
                className={btn}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            disabled={!inRange}
            onClick={() => addKeyframe(o.id)}
            className={btn}
          >
            {"\u25C6"} Add keyframe
          </button>
          {keys.length > 0 && (
            <button onClick={() => clearKeyframes(o.id)} className={btn}>
              Clear animation
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <button
            disabled={keys.length === 0}
            onClick={() => copyKeys(o.id)}
            className={btn}
            title="Copy this animation"
          >
            Copy keys
          </button>
          <button
            disabled={clipboard?.kind !== "overlay"}
            onClick={() => pasteKeys(o.id)}
            className={btn}
            title="Paste a copied animation, stretched to this layer's length"
          >
            Paste keys
            {clipboard?.kind === "overlay" ? ` (${clipboard.keys.length})` : ""}
          </button>
        </div>

        {keys.length === 0 ? (
          <p className="text-xs text-neutral-500">
            Pick a preset, or add a keyframe at the playhead. After that, move
            the playhead to another time and drag or resize the item in the
            preview to create the next keyframe automatically.
          </p>
        ) : (
          <ul className="space-y-1">
            {keys.map((k, i) => (
              <li key={i} className="text-xs">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setPlayhead(o.start + k.t);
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
                        setKeyCurve(o.id, i, k.curve ?? [0.42, 0, 0.58, 1]);
                        return;
                      }
                      setKeyCurve(o.id, i, null);
                      setKeyEase(o.id, i, e.target.value as Easing);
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
                    onClick={() => removeKeyframe(o.id, i)}
                    className="ml-auto text-neutral-400 hover:text-red-400"
                  >
                    x
                  </button>
                </div>
                {k.curve && (
                  <EaseCurveRow
                    curve={k.curve}
                    onChange={(c) => setKeyCurve(o.id, i, c)}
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