"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { JL_PRESETS } from "../../lib/jlCut";
import { fmtTime, segDur, segOpacity, totalDuration } from "../../lib/timeline";
import FxControls from "./FxControls";
import TransitionControls from "./TransitionControls";
import ClipTransformControls from "./ClipTransformControls";
import OverlayVideoControls from "./OverlayVideoControls";
import KeyframeControls from "./KeyframeControls";
import TextAnimControls from "./TextAnimControls";
import TextStyleControls from "./TextStyleControls";
import SpeedControls from "./SpeedControls";
import VolumeCurveEditor, { VolumeCurve } from "./VolumeCurveEditor";
import AutoDuckButton from "./AutoDuckButton";
import CutoutControl from "./CutoutControl";
import TrackButton from "./TrackButton";
import SyncAudioButton from "./SyncAudioButton";
import MatchLookButton from "./MatchLookButton";
import MaskControls from "./MaskControls";
import PenMaskControls from "./PenMaskControls";
import MagicEraseControls from "./MagicEraseControls";
import RotoBrushControls from "./RotoBrushControls";
import SplitScreenControls from "./SplitScreenControls";
import StabilizeButton from "./StabilizeButton";
import AutoReframeButton from "./AutoReframeButton";
import { segStartOf } from "../../lib/xform";
import { resolveOverlay } from "../../lib/animation";


const FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Arial Black", value: "'Arial Black', Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Impact", value: "Impact, sans-serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Bebas Neue (bundled)", value: "'Bebas Neue', Impact, sans-serif" },
  { label: "Poppins (bundled)", value: "Poppins, 'Segoe UI', sans-serif" },
  {
    label: "Montserrat ExtraBold (bundled)",
    value: "Montserrat, 'Segoe UI', sans-serif",
  },
  {
    label: "Telugu (Noto / Nirmala)",
    value: "'Noto Sans Telugu', 'Nirmala UI', sans-serif",
  },
  {
    label: "Hindi (Noto / Nirmala)",
    value: "'Noto Sans Devanagari', 'Nirmala UI', sans-serif",
  },
  { label: "Tamil (Noto, bundled)", value: "'Noto Sans Tamil', sans-serif" },
  { label: "Kannada (Noto, bundled)", value: "'Noto Sans Kannada', sans-serif" },
  {
    label: "Malayalam (Noto, bundled)",
    value: "'Noto Sans Malayalam', sans-serif",
  },
  { label: "Bengali (Noto, bundled)", value: "'Noto Sans Bengali', sans-serif" },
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
  const setAudioOverlap = useEditorStore((s) => s.setAudioOverlap);
  const applyOverlapsToAll = useEditorStore((s) => s.applyOverlapsToAll);
  const [jlMsg, setJlMsg] = useState("");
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
  const toggleCutout = useEditorStore((s) => s.toggleCutout);
  const moveOverlayOrder = useEditorStore((s) => s.moveOverlayOrder);
  const splitTextAtPlayhead = useEditorStore((s) => s.splitTextAtPlayhead);
  const splitAudioAtPlayhead = useEditorStore((s) => s.splitAudioAtPlayhead);
  const playhead = useEditorStore((s) => s.playhead);
  const selectedIds = useEditorStore((s) => s.selectedSegmentIds);
  const groupSelected = useEditorStore((s) => s.groupSelected);
  const ungroupSelected = useEditorStore((s) => s.ungroupSelected);
  const renameGroup = useEditorStore((s) => s.renameGroup);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const multiCount =
    selectedIds.length + (seg && !selectedIds.includes(seg.id) ? 1 : 0);

  const label = "mb-1 flex justify-between text-neutral-500";
  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm";

  if (overlayItem) {
    const o = overlayItem;
    const r = resolveOverlay(o, playhead - o.start);
    const spanEnd = Math.max(total, o.start + o.duration);
    return (
      <div data-tour="props" className="space-y-4 text-sm">
        <h2 className="font-semibold">Overlay</h2>
        <div>
          <p className="text-neutral-500">File</p>
          <p className="truncate">{overlayAsset?.name}</p>
          <OverlayVideoControls overlayId={o.id} />
          <KeyframeControls overlayId={o.id} />
        </div>
        <MaskControls
          value={o.mask}
          localTime={Math.max(0, playhead - o.start)}
          onChange={(mask) => updateOverlay(o.id, { mask })}
          blur={o.maskBlur ?? 0}
          onBlur={(v) => updateOverlay(o.id, { maskBlur: v })}
        />
        <CutoutControl
          active={!!o.cutout}
          onChange={(on) => updateOverlay(o.id, { cutout: on })}
          note="Cuts the subject out of this layer on your device. Great for product shots, stickers and full-frame video layers."
        />
        <TrackButton overlayId={o.id} />
        <div>
          <p className={label}>Frame</p>
          <div className="grid grid-cols-4 gap-1">
            {(["natural", "cover", "contain", "stretch"] as const).map((f) => (
              <button
                key={f}
                onClick={() => {
                  beginEdit();
                  updateOverlay(o.id, { fit: f });
                }}
                className={`rounded px-1 py-1 text-[11px] capitalize ${
                  (o.fit ?? "natural") === f
                    ? "bg-cyan-400 text-black"
                    : "bg-white/[0.06] hover:bg-white/[0.1]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-2 gap-1">
            <button
              onClick={() => {
                beginEdit();
                updateOverlay(o.id, {
                  fit: "cover",
                  scale: 1,
                  x: 50,
                  y: 50,
                  rotation: 0,
                });
              }}
              className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
            >
              Fill frame
            </button>
            <button
              onClick={() => {
                beginEdit();
                updateOverlay(o.id, { scale: 0.35, fit: "natural" });
              }}
              className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
            >
              Picture in picture
            </button>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-neutral-500">
            A full-frame layer works like a second video track. Use the order
            buttons below to decide what sits on top.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            onClick={() => moveOverlayOrder(o.id, -1)}
            className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
          >
            Bring forward
          </button>
          <button
            onClick={() => moveOverlayOrder(o.id, 1)}
            className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
          >
            Send back
          </button>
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
      <div data-tour="props" className="space-y-4 text-sm">
        <h2 className="font-semibold">Audio</h2>
        <button
          onClick={splitAudioAtPlayhead}
          className="w-full rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700"
          title="Cut this audio into two pieces at the playhead"
        >
          ✂ Split audio at playhead
        </button>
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
        <AutoDuckButton
          start={a.start}
          duration={a.duration}
          onKeys={(keys) => {
            beginEdit();
            updateAudio(a.id, { volumeKeys: keys });
          }}
        />
        <VolumeCurve
          keys={a.volumeKeys}
          level={a.volume ?? 1}
          label="Music level line"
          onChange={(keys) => {
            beginEdit();
            updateAudio(a.id, { volumeKeys: keys });
          }}
        />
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
      <div data-tour="props" className="space-y-4 text-sm">
        <h2 className="font-semibold">Text</h2>
        <button
          onClick={splitTextAtPlayhead}
          className="w-full rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700"
          title="Cut this text into two pieces at the playhead (caption words split too)"
        >
          ✂ Split text at playhead
        </button>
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

  if (multiCount > 1) {
    const grouped = selectedIds.some(
      (id) => timeline.find((x) => x.id === id)?.groupId
    );
    return (
      <div className="space-y-3 text-sm">
        <h2 className="font-semibold">Properties</h2>
        <p className="text-neutral-400">
          {multiCount} clips selected{grouped ? " · group" : ""}
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => groupSelected()}
            className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
          >
            Group
          </button>
          <button
            onClick={ungroupSelected}
            className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40"
            disabled={!grouped}
          >
            Ungroup
          </button>
          <button
            onClick={duplicateSelected}
            className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
          >
            Duplicate
          </button>
          <button
            onClick={deleteSelected}
            className="rounded bg-red-500/15 px-2 py-1.5 text-xs text-red-300 hover:bg-red-500/25"
          >
            Delete
          </button>
        </div>
        {selectedIds.some(
          (id) => timeline.find((x) => x.id === id)?.groupId
        ) && (
          <input
            placeholder="Group name (compound clip)"
            onChange={(e) => renameGroup(e.target.value)}
            className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs"
          />
        )}
        <p className="text-xs leading-snug text-neutral-500">
          Shift-click clips on the timeline to add them. Grouped clips select,
          duplicate and delete together.
        </p>
        <button
          onClick={() => useEditorStore.getState().selectSegment(seg?.id ?? null)}
          className="text-xs text-neutral-500 underline hover:text-neutral-300"
        >
          Edit just the highlighted clip
        </button>
      </div>
    );
  }

  return (
    <div data-tour="props" className="space-y-4 text-sm">
      <h2 className="font-semibold">Properties</h2>
      {!seg ? (
        <p className="text-neutral-500">Select a clip, text or audio on the timeline</p>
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
          <VolumeCurveEditor segId={seg.id} />
          <div>
            <p className={label}>
              <span>J / L cut</span>
              <span className="text-[10px] text-neutral-500">sound vs picture</span>
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-400">
              {(
                [
                  { key: "lead" as const, title: "J · sound early", value: seg.audioLead ?? 0 },
                  { key: "tail" as const, title: "L · sound late", value: seg.audioTail ?? 0 },
                ]
              ).map((row) => (
                <label key={row.key} className="block">
                  <span className="flex justify-between">
                    <span>{row.title}</span>
                    <span className="font-mono">{row.value.toFixed(2)}s</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={row.value}
                    onPointerDown={beginEdit}
                    onChange={(e) =>
                      setAudioOverlap(seg.id, { [row.key]: Number(e.target.value) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </label>
              ))}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {JL_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    beginEdit();
                    setAudioOverlap(seg.id, { lead: p.lead, tail: p.tail });
                  }}
                  className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] hover:bg-neutral-700"
                >
                  {p.label}
                </button>
              ))}
              <button
                onClick={() => {
                  const preset = JL_PRESETS[2];
                  beginEdit();
                  applyOverlapsToAll(preset.lead, preset.tail);
                  setJlMsg("Podcast overlap applied to every cut.");
                }}
                className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/30"
                title="Set the podcast overlap on every cut in the timeline"
              >
                ⇄ All cuts
              </button>
            </div>
            {jlMsg && <p className="mt-1 text-[10px] text-cyan-300">{jlMsg}</p>}
            <p className="mt-1 text-[10px] leading-snug text-neutral-500">
              Sound can only reach into the clip&apos;s own handles; trim a little
              extra first if a slider stops early.
            </p>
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
        <SpeedControls segId={seg.id} />
          <button
            onClick={() => {
              beginEdit();
              updateSegment(seg.id, { reverse: !seg.reverse });
            }}
            className={`w-full rounded px-2 py-1.5 text-xs font-semibold ${
              seg.reverse
                ? "bg-amber-400 text-black"
                : "bg-white/[0.06] hover:bg-white/[0.1]"
            }`}
          >
            {seg.reverse ? "Reverse: on (audio muted)" : "Reverse clip"}
          </button>
          <StabilizeButton segId={seg.id} />
          <SplitScreenControls segId={seg.id} />
          <MatchLookButton segId={seg.id} />
          <SyncAudioButton segId={seg.id} />
          <PenMaskControls segId={seg.id} />
          <MagicEraseControls segId={seg.id} />
          <RotoBrushControls segId={seg.id} />
          <MaskControls
            value={seg.mask}
            localTime={Math.max(0, playhead - segStartOf(timeline, seg.id))}
            onChange={(mask) => updateSegment(seg.id, { mask })}
            blur={seg.maskBlur ?? 0}
            onBlur={(v) => updateSegment(seg.id, { maskBlur: v })}
          />
          <CutoutControl
            active={!!seg.cutout}
            onChange={() => toggleCutout(seg.id)}
            note="Removes the background from this clip on your device and keeps the subject over whatever is underneath. Export re-runs the model for every frame, so it is slower."
          />
          <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-2">
            <p className={label}>
              <span>Portrait blur</span>
              <span>{Math.round(seg.portraitBlur ?? 0)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={seg.portraitBlur ?? 0}
              onPointerDown={() => beginEdit()}
              onChange={(e) =>
                updateSegment(seg.id, { portraitBlur: Number(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
            <p className="mt-1 text-[11px] leading-snug text-neutral-500">
              Keeps the subject sharp and blurs the background with the same
              on-device matte as background removal. 0% is off.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-2">
            <p className={label}>
              <span>Clip opacity</span>
              <span>{Math.round(segOpacity(seg) * 100)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(segOpacity(seg) * 100)}
              onPointerDown={() => beginEdit()}
              onChange={(e) =>
                updateSegment(seg.id, { opacity: Number(e.target.value) / 100 })
              }
              className="w-full accent-cyan-400"
            />
            <p className="mt-1 text-[11px] leading-snug text-neutral-500">
              Fades this clip over whatever is underneath. 100% is fully
              opaque; preview and export match.
            </p>
          </div>
          <details className="rounded-xl border border-white/10 p-2">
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
          <AutoReframeButton segId={seg.id} />
          <TransitionControls segId={seg.id} />
          <FxControls segId={seg.id} />
        </>
      )}
    </div>
  );
}