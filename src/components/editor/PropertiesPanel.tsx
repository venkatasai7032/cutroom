"use client";

import { useEditorStore } from "../../store/editorStore";
import { fmtTime, segDur, totalDuration } from "../../lib/timeline";
import FxControls from "./FxControls";

const FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Impact", value: "Impact, sans-serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Nirmala UI (Telugu)", value: "'Nirmala UI', sans-serif" },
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

  const label = "mb-1 flex justify-between text-neutral-500";
  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm";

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
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete audio
        </button>
        <p className="text-xs text-neutral-500">
          Tip: timeline lo green block drag chesi position maarchandi, right edge drag chesi trim cheyyandi.
        </p>
      </div>
    );
  }

  if (textItem) {
    const t = textItem;
    return (
      <div className="space-y-4 text-sm">
        <h2 className="font-semibold">Text</h2>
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
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete text
        </button>
        <p className="text-xs text-neutral-500">
          Tip: preview lo text ni drag chesi position maarchandi.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm">
      <h2 className="font-semibold">Properties</h2>
      {!seg ? (
        <p className="text-neutral-500">
          Timeline lo clip leda text select cheyyandi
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
        <FxControls segId={seg.id} />
        </>
      )}
    </div>
  );
}