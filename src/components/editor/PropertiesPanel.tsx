"use client";

import { useEditorStore } from "../../store/editorStore";
import { fmtTime, segDur, totalDuration } from "../../lib/timeline";
import FxControls from "./FxControls";
import TransitionControls from "./TransitionControls";
import ClipTransformControls from "./ClipTransformControls";
import OverlayVideoControls from "./OverlayVideoControls";
import KeyframeControls from "./KeyframeControls";
import TextAnimControls from "./TextAnimControls";
import TextStyleControls from "./TextStyleControls";
import { resolveOverlay } from "../../lib/animation";

const FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Arial Black", value: "'Arial Black', Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Impact", value: "Impact, sans-serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Poppins / system", value: "Poppins, 'Segoe UI', sans-serif" },
  { label: "Montserrat / system", value: "Montserrat, 'Segoe UI', sans-serif" },
  {
    label: "Telugu (Noto / Nirmala)",
    value: "'Noto Sans Telugu', 'Nirmala UI', sans-serif",
  },
  {
    label: "Hindi (Noto / Nirmala)",
    value: "'Noto Sans Devanagari', 'Nirmala UI', sans-serif",
  },
];

export default function PropertiesPanel() {
  const seg = useEditorStore((s) =>
    s.timeline.find((x) => x.id === s.selectedSegmentId)
  );
  const textItem = useEditorStore((s) =>
    s.texts.find((x) => x.id === s.selectedTextId)
  );
  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const setVolume = useEditorStore((s) => s.setVolume);
  const setSpeed = useEditorStore((s) => s.setSpeed);
  const updateSegment = useEditorStore((s) => s.updateSegment);
  const updateText = useEditorStore((s) => s.updateText);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const clip = clips.find((c) => c.id === seg?.clipId);
  const total = totalDuration(timeline);
  const audioItem = useEditorStore((s) =>
    s.audio.find((x) => x.id === s.selectedAudioId)
  );
  const audioClip = useEditorStore((s) =>
    s.audioClips.find((c) => c.id === audioItem?.audioId)
  );
  const updateAudio = useEditorStore((s) => s.updateAudio);
  const overlayItem = useEditorStore((s) =>
    s.overlays.find((x) => x.id === s.selectedOverlayId)
  );
  const overlayAsset = useEditorStore((s) =>
    s.overlayAssets.find((a) => a.id === overlayItem?.assetId)
  );
  const updateOverlay = useEditorStore((s) => s.updateOverlay);
  const playhead = useEditorStore((s) => s.playhead);

  const label = "mb-1 flex justify-between text-neutral-500";
  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm";

  if (overlayItem) {
    const o = overlayItem;
    const r = resolveOverlay(o, playhead - o.start);
    const spanEnd = Math.max(total, o.start + o.duration);
    return (
      <div className="space-y-4 text-sm">
        <h2 className="font-semibold">Overlay</h2>
        <div>
          <p className="text-neutral-500">File</p>
          <p className="truncate">{overlayAsset?.name}</p>
          <OverlayVideoControls overlayId={o.id} />
          <KeyframeControls overlayId={o.id} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className={label}>
              <span>X</span>
              <span>{Math.round(r.x)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={r.x}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateOverlay(o.id, { x: Number(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <p className={label}>
              <span>Y</span>
              <span>{Math.round(r.y)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={r.y}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateOverlay(o.id, { y: Number(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </div>
        </div>
        <div>
          <p className={label}>Blend mode</p>
          <select
            value={o.blend ?? "normal"}
            onChange={(e) => {
              beginEdit();
              updateOverlay(o.id, { blend: e.target.value });
            }}
            className={field}
          >
            {["normal", "screen", "multiply", "overlay", "soft-light", "hard-light", "lighten", "darken", "color-dodge", "difference", "exclusion", "hue", "saturation", "color", "luminosity"].map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p className={label}>
            <span>Size</span>
            <span>{Math.round(r.scale * 100)}%</span>
          </p>
          <input
            type="range"
            min={5}
            max={300}
            step={1}
            value={Math.round(r.scale * 100)}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { scale: Number(e.target.value) / 100 })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Rotation</span>
            <span>{Math.round(r.rotation)} deg</span>
          </p>
          <input
            type="range"
            min={-180}
            max={180}
            step={1}
            value={r.rotation}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { rotation: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Opacity</span>
            <span>{Math.round(r.opacity * 100)}%</span>
          </p>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(r.opacity * 100)}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { opacity: Number(e.target.value) / 100 })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Start</span>
            <span>{fmtTime(o.start)}</span>
          </p>
          <input
            type="range"
            min={0}
            max={Math.max(0.2, spanEnd)}
            step={0.1}
            value={Math.min(o.start, Math.max(0.2, spanEnd))}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { start: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Duration</span>
            <span>{fmtTime(o.duration)}</span>
          </p>
          <input
            type="range"
            min={0.2}
            max={Math.max(0.2, total)}
            step={0.1}
            value={Math.min(o.duration, Math.max(0.2, total))}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { duration: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete overlay
        </button>
        <p className="text-xs text-neutral-500">
          Tip: drag the image in the preview to move it, and drag the cyan corner handle to resize it.
        </p>
      </div>
    );
  }

  if (audioItem) {
    const a = audioItem;
    return (
      <div className="space-y-4 text-sm">
        <h2 className="font-semibold">Audio</h2>
        <div>
          <p className="text-neutral-500">Track</p>
          <p className="truncate">{audioClip?.name}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div>
            <p className="text-neutral-500">Start</p>
            <p>{fmtTime(a.start)}</p>
          </div>
          <div>
            <p className="text-neutral-500">Length</p>
            <p>{fmtTime(a.duration)}</p>
          </div>
        </div>
        <div>
          <p className={label}>
            <span>Volume</span>
            <span>{Math.round(a.volume * 100)}%</span>
          </p>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={a.volume}
            onPointerDown={beginEdit}
            onChange={(e) => updateAudio(a.id, { volume: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className={label}>
              <span>Fade in</span>
              <span>{(a.fadeIn ?? 0).toFixed(1)}s</span>
            </p>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, Math.min(5, a.duration))}
              step={0.1}
              value={a.fadeIn ?? 0}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateAudio(a.id, { fadeIn: Number(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <p className={label}>
              <span>Fade out</span>
              <span>{(a.fadeOut ?? 0).toFixed(1)}s</span>
            </p>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, Math.min(5, a.duration))}
              step={0.1}
              value={a.fadeOut ?? 0}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateAudio(a.id, { fadeOut: Number(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </div>
        </div>
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete audio
        </button>
        <p className="text-xs text-neutral-500">
          Tip: drag the green block on the timeline to move it, and drag its right edge to trim it.
        </p>
      </div>
    );
  }

  if (textItem) {
    const t = textItem;
    return (
      <div className="space-y-4 text-sm">
        <h2 className="font-semibold">Text</h2>
        <TextAnimControls textId={t.id} />
        <div>
          <p className={label}>Content</p>
          <textarea
            rows={3}
            value={t.text}
            onFocus={beginEdit}
            onChange={(e) => updateText(t.id, { text: e.target.value })}
            className={field}
          />
        </div>
        <div>
          <p className={label}>Font</p>
          <select
            value={t.font}
            onChange={(e) => {
              beginEdit();
              updateText(t.id, { font: e.target.value });
            }}
            className={field}
          >
            {FONTS.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p className={label}>
            <span>Size</span>
            <span>{t.size}</span>
          </p>
          <input
            type="range"
            min={2}
            max={20}
            step={0.5}
            value={t.size}
            onPointerDown={beginEdit}
            onChange={(e) => updateText(t.id, { size: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2">
            <span className="text-neutral-500">Colour</span>
            <input
              type="color"
              value={t.color}
              onFocus={beginEdit}
              onChange={(e) => updateText(t.id, { color: e.target.value })}
              className="h-7 w-10 cursor-pointer bg-transparent"
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={t.bold}
              onChange={(e) => {
                beginEdit();
                updateText(t.id, { bold: e.target.checked });
              }}
              className="accent-cyan-400"
            />
            <span>Bold</span>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className={label}>
              <span>X</span>
              <span>{Math.round(t.x)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={t.x}
              onPointerDown={beginEdit}
              onChange={(e) => updateText(t.id, { x: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <p className={label}>
              <span>Y</span>
              <span>{Math.round(t.y)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={t.y}
              onPointerDown={beginEdit}
              onChange={(e) => updateText(t.id, { y: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
        </div>
        <div>
          <p className={label}>
            <span>Start</span>
            <span>{fmtTime(t.start)}</span>
          </p>
          <input
            type="range"
            min={0}
            max={Math.max(0, total - 0.2)}
            step={0.1}
            value={Math.min(t.start, Math.max(0, total - 0.2))}
            onPointerDown={beginEdit}
            onChange={(e) => updateText(t.id, { start: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Duration</span>
            <span>{fmtTime(t.duration)}</span>
          </p>
          <input
            type="range"
            min={0.2}
            max={Math.max(0.2, total)}
            step={0.1}
            value={Math.min(t.duration, Math.max(0.2, total))}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateText(t.id, { duration: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <TextStyleControls textId={t.id} />
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete text
        </button>
        <p className="text-xs text-neutral-500">
          Tip: drag the text in the preview to change its position.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm">
      <h2 className="font-semibold">Properties</h2>
      {!seg ? (
        <p className="text-neutral-500">
          Select a clip, text or audio on the timeline
        </p>
      ) : (
        <>
          <div>
            <p className="text-neutral-500">Clip</p>
            <p className="truncate">{clip?.name}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-xs">
            <div>
              <p className="text-neutral-500">In</p>
              <p>{fmtTime(seg.start)}</p>
            </div>
            <div>
              <p className="text-neutral-500">Out</p>
              <p>{fmtTime(seg.end)}</p>
            </div>
            <div>
              <p className="text-neutral-500">Length</p>
              <p>{fmtTime(segDur(seg))}</p>
            </div>
          </div>
          <div>
            <p className={label}>
              <span>Volume</span>
              <span>{Math.round(seg.volume * 100)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={seg.volume}
              onPointerDown={beginEdit}
              onChange={(e) => setVolume(seg.id, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        <div>
            <p className={label}>
              <span>Speed</span>
              <span>{(seg.speed ?? 1).toFixed(2)}x</span>
            </p>
            <div className="mb-2 grid grid-cols-5 gap-1">
              {[0.5, 1, 1.5, 2, 3].map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    beginEdit();
                    setSpeed(seg.id, v);
                  }}
                  className={`rounded px-1 py-1 text-xs ${
                    (seg.speed ?? 1) === v
                      ? "bg-cyan-400 text-black"
                      : "bg-neutral-800 hover:bg-neutral-700"
                  }`}
                >
                  {v}x
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0.25}
              max={4}
              step={0.05}
              value={seg.speed ?? 1}
              onPointerDown={beginEdit}
              onChange={(e) => setSpeed(seg.id, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <details className="rounded border border-neutral-800 p-2">
            <summary className="cursor-pointer font-semibold">Audio fades</summary>
            <div className="mt-3 space-y-3">
              <div>
                <p className={label}>
                  <span>Fade in</span>
                  <span>{(seg.fadeIn ?? 0).toFixed(1)}s</span>
                </p>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, Math.min(5, segDur(seg) / 2))}
                  step={0.1}
                  value={seg.fadeIn ?? 0}
                  onPointerDown={beginEdit}
                  onChange={(e) =>
                    updateSegment(seg.id, { fadeIn: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
              <div>
                <p className={label}>
                  <span>Fade out</span>
                  <span>{(seg.fadeOut ?? 0).toFixed(1)}s</span>
                </p>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, Math.min(5, segDur(seg) / 2))}
                  step={0.1}
                  value={seg.fadeOut ?? 0}
                  onPointerDown={beginEdit}
                  onChange={(e) =>
                    updateSegment(seg.id, { fadeOut: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
          </details>
          <ClipTransformControls segId={seg.id} />
          <TransitionControls segId={seg.id} />
          <FxControls segId={seg.id} />
        </>
      )}
    </div>
  );
}