"use client";

import { useState } from "react";
import { useEditorStore } from "../../../store/editorStore";
import { useUiStore } from "../../../store/uiStore";
import { MobileIcon } from "./MobileIcons";

// Reused desktop panels / controls, dropped into the mobile bottom panel.
import FxControls from "../FxControls";
import SpeedControls from "../SpeedControls";
import ClipTransformControls from "../ClipTransformControls";
import VolumeCurveEditor from "../VolumeCurveEditor";
import CutoutControl from "../CutoutControl";
import AutoReframeButton from "../AutoReframeButton";
import TextAnimControls from "../TextAnimControls";
import TextStyleControls from "../TextStyleControls";
import LookLibrary from "../LookLibrary";
import CaptionsButton from "../CaptionsButton";
import StickerPanel from "../StickerPanel";
import AspectSelect from "../AspectSelect";
import BackgroundPanel from "../BackgroundPanel";

type PanelProps = {
  activeTool: string | null;
  setActiveTool: (id: string | null) => void;
  setPanelCollapsed: (v: boolean) => void;
  panelCollapsed: boolean;
};

function labels(lang: "en" | "te") {
  return {
    audio: lang === "te" ? "Audio" : "Audio",
    editText: lang === "te" ? "Edit text" : "Edit text",
    style: lang === "te" ? "Style" : "Style",
    animation: lang === "te" ? "Animation" : "Animation",
    split: lang === "te" ? "Split" : "Split",
    volume: lang === "te" ? "Volume" : "Volume",
    speed: lang === "te" ? "Speed" : "Speed",
    delete: lang === "te" ? "Delete" : "Delete",
    duplicate: lang === "te" ? "Duplicate" : "Duplicate",
    reverse: lang === "te" ? "Reverse" : "Reverse",
    beauty: lang === "te" ? "Beauty" : "Beauty",
    fade: lang === "te" ? "Fade" : "Fade",
    autoreframe: lang === "te" ? "Auto reframe" : "Auto reframe",
    collapse: lang === "te" ? "Collapse" : "Collapse",
    expand: lang === "te" ? "Expand" : "Expand",
    close: lang === "te" ? "Close" : "Close",
  } as Record<string, string>;
}

export default function MobileToolPanel({
  activeTool,
  setActiveTool,
  setPanelCollapsed,
  panelCollapsed,
}: PanelProps) {
  const [textValue, setTextValue] = useState("");
  const lang = useUiStore((s) => s.lang);
  const lbl = labels(lang);
  const selectedSegmentId = useEditorStore((s) => s.selectedSegmentId);
  const selectedTextId = useEditorStore((s) => s.selectedTextId);
  const setVolume = useEditorStore((s) => s.setVolume);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const updateSegment = useEditorStore((s) => s.updateSegment);
  const updateText = useEditorStore((s) => s.updateText);
  const toggleCutout = useEditorStore((s) => s.toggleCutout);
  const timeline = useEditorStore((s) => s.timeline);
  const texts = useEditorStore((s) => s.texts);
  const seg = selectedSegmentId
    ? timeline.find((x) => x.id === selectedSegmentId)
    : undefined;
  const textItem = selectedTextId
    ? texts.find((x) => x.id === selectedTextId)
    : undefined;

  if (panelCollapsed) {
    return (
      <div
        className="safe-bottom absolute inset-x-0 bottom-16 z-30 h-10 flex items-center justify-center border-t border-neutral-800 bg-neutral-950"
      >
        <button
          onClick={() => setPanelCollapsed(false)}
          className="rounded bg-neutral-800 px-3 py-1.5 text-xs text-neutral-300 hover:bg-neutral-700 flex items-center gap-1"
          aria-label={lbl.expand}
        >
          <MobileIcon name="chevron" size={16} className="text-neutral-400" />
          <span className="text-neutral-300">{lbl.expand}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="safe-bottom absolute inset-x-0 bottom-16 z-30 max-h-[35dvh] overflow-y-auto rounded-t-xl border-t border-neutral-700 bg-neutral-950 p-3 shadow-2xl"
    >
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={() => setPanelCollapsed(true)}
          className="rounded bg-neutral-800 px-2.5 py-1 text-[10px] text-neutral-300 hover:bg-neutral-700 flex items-center gap-1"
          aria-label={lbl.collapse}
        >
          <MobileIcon name="chevron" size={14} className="text-neutral-400" />
          <span className="text-neutral-300">{lbl.collapse}</span>
        </button>
        <button
          onClick={() => setActiveTool(null)}
          className="rounded bg-neutral-800 px-2.5 py-1 text-[10px] text-neutral-300 hover:bg-neutral-700"
          aria-label={lbl.close}
        >
          ✕
        </button>
      </div>

      {/* ---- ROOT TOOL PANELS ---- */}
      {activeTool === "edit" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.edit ?? "Edit"}</h2>
          <div>
            <p className="mb-1 flex justify-between text-neutral-500 text-[11px]">
              <span>{lbl.volume}</span>
              <span>{Math.round((seg.volume ?? 1) * 100)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={seg.volume ?? 1}
              onChange={(e) => setVolume(seg.id, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <button
            onClick={() =>
              updateSegment(seg.id, { reverse: !(seg.reverse ?? false) })
            }
            className="w-full rounded bg-neutral-800 px-3 py-1.5 text-xs hover:bg-neutral-700"
          >
            {seg.reverse ? "Reverse: off" : lbl.reverse}
          </button>
        </div>
      )}
      {activeTool === "edit" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.edit ?? "Edit"}</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "audio" && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.audio}</h2>
          <p className="text-[11px] text-neutral-500">
            Select an audio item for volume and fade controls.
          </p>
        </div>
      )}
      {activeTool === "text" && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.editText}</h2>
          {textItem && (
            <>
              <textarea
                rows={3}
                value={textValue === "" ? textItem.text : textValue}
                onChange={(e) => setTextValue(e.target.value)}
                onBlur={() => updateText(textItem.id, { text: textValue })}
                className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm"
              />
              <TextStyleControls textId={textItem.id} />
              <TextAnimControls textId={textItem.id} />
            </>
          )}
          {!textItem && <p className="text-[11px] text-neutral-500">Select a text item first.</p>}
        </div>
      )}
      {activeTool === "effects" && seg && <FxControls segId={seg.id} />}
      {activeTool === "effects" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">Effects</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "overlay" && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">Overlay</h2>
          <StickerPanel />
          <p className="text-[11px] text-neutral-500">
            Add an image or video layer above the clip.
          </p>
        </div>
      )}
      {activeTool === "captions" && <CaptionsButton />}
      {activeTool === "filters" && seg && <LookLibrary />}
      {activeTool === "filters" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">Filters</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "adjust" && seg && <FxControls segId={seg.id} />}
      {activeTool === "adjust" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">Adjust</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "stickers" && <StickerPanel />}
      {activeTool === "aspect" && <AspectSelect />}
      {activeTool === "background" && <BackgroundPanel />}

      {/* ---- CLIP TOOL PANELS ---- */}
      {activeTool === "split" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.split}</h2>
          <button
            onClick={splitAtPlayhead}
            className="w-full rounded bg-cyan-400 px-3 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
          >
            Split at playhead
          </button>
          <p className="text-[11px] text-neutral-500">
            Splits the selected clip at the current playhead.
          </p>
        </div>
      )}
      {activeTool === "volume" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.volume}</h2>
          <VolumeCurveEditor segId={seg.id} />
        </div>
      )}
      {activeTool === "speed" && seg && <SpeedControls segId={seg.id} />}
      {activeTool === "animations" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.animation}</h2>
          <p className="text-[11px] text-neutral-500">
            Keyframe animation controls for the selected clip.
          </p>
        </div>
      )}
      {activeTool === "delete" && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.delete}</h2>
          <button
            onClick={deleteSelected}
            className="w-full rounded bg-red-500/15 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/25"
          >
            Delete selected
          </button>
        </div>
      )}
      {activeTool === "duplicate" && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.duplicate}</h2>
          <button
            onClick={duplicateSelected}
            className="w-full rounded bg-neutral-800 px-3 py-1.5 text-xs hover:bg-neutral-700"
          >
            Duplicate selected
          </button>
        </div>
      )}
      {activeTool === "replace" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">Replace</h2>
          <p className="text-[11px] text-neutral-500">
            Swap this clip’s source media from the library.
          </p>
        </div>
      )}
      {activeTool === "crop" && seg && <ClipTransformControls segId={seg.id} />}
      {activeTool === "reverse" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.reverse}</h2>
          <button
            onClick={() =>
              updateSegment(seg.id, { reverse: !(seg.reverse ?? false) })
            }
            className={`w-full rounded px-3 py-1.5 text-xs font-semibold ${
              seg.reverse ? "bg-amber-400 text-black" : "bg-neutral-800 hover:bg-neutral-700"
            }`}
          >
            {seg.reverse ? "Reverse: on (audio muted)" : "Reverse clip"}
          </button>
        </div>
      )}
      {activeTool === "opacity" && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.opacity ?? "Opacity"}</h2>
          <p className="text-[11px] text-neutral-500">
            Opacity control applies to overlays; select an overlay layer.
          </p>
        </div>
      )}
      {activeTool === "removebg" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">Remove BG</h2>
          <CutoutControl
            active={!!seg.cutout}
            onChange={() => toggleCutout(seg.id)}
          />
        </div>
      )}
      {activeTool === "autoreframe" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.autoreframe}</h2>
          <AutoReframeButton segId={seg.id} />
        </div>
      )}
      {activeTool === "beauty" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.beauty}</h2>
          <p className="text-[11px] text-neutral-500">
            Skin smooth, brighten, teeth whiten (on-device face model).
          </p>
          <FxControls segId={seg.id} />
        </div>
      )}
    </div>
  );
}
