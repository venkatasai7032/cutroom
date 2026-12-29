"use client";

import { useEffect, useState } from "react";
import { useEditorStore } from "../../../store/editorStore";
import { MobileIcon } from "./MobileIcons";
import { segOpacity } from "../../../lib/timeline";

// Reused desktop panels / controls, dropped into the mobile bottom panel.
import FxControls from "../FxControls";
import SpeedControls from "../SpeedControls";
import ClipTransformControls from "../ClipTransformControls";
import VolumeCurveEditor from "../VolumeCurveEditor";
import CutoutControl from "../CutoutControl";
import MagicEraseControls from "../MagicEraseControls";
import AutoReframeButton from "../AutoReframeButton";
import TextAnimControls from "../TextAnimControls";
import TextStyleControls from "../TextStyleControls";
import LookLibrary from "../LookLibrary";
import CaptionsButton from "../CaptionsButton";
import StickerPanel from "../StickerPanel";
import AspectSelect from "../AspectSelect";
import BackgroundPanel from "../BackgroundPanel";
import LutPanel from "../LutPanel";
import RotoBrushControls from "../RotoBrushControls";
import LongShortsPanel from "../LongShortsPanel";
import TranscriptPanel from "../TranscriptPanel";
import RetentionPanel from "../RetentionPanel";
import SfxPanel from "../SfxPanel";
import FaceBlurPanel from "../FaceBlurPanel";
import CaptionPresetsPanel from "../CaptionPresetsPanel";
import StudioVoicePanel from "../StudioVoicePanel";
import ThumbnailPanel from "../ThumbnailPanel";
import ReviewCommentsPanel from "../ReviewCommentsPanel";
import VfxPanel from "../VfxPanel";
import FreezeFrameButton from "../FreezeFrameButton";
import StabilizeButton from "../StabilizeButton";
import MaskControls from "../MaskControls";
import PenMaskControls from "../PenMaskControls";
import TransitionControls from "../TransitionControls";
import { segStartOf } from "../../../lib/xform";

type PanelProps = {
  activeTool: string | null;
  setActiveTool: (id: string | null) => void;
  setPanelCollapsed: (v: boolean) => void;
};

function labels() {
  return {
    audio: "Audio",
    editText: "Edit text",
    style: "Style",
    animation: "Animation",
    split: "Split",
    volume: "Volume",
    speed: "Speed",
    delete: "Delete",
    duplicate: "Duplicate",
    reverse: "Reverse",
    eraser: "Magic erase",
    freeze: "Freeze frame",
    stabilize: "Stabilize",
    mask: "Mask",
    transition: "Transition",
    opacity: "Opacity",
    beauty: "Beauty",
    fade: "Fade",
    autoreframe: "Auto reframe",
    collapse: "Collapse",
    expand: "Expand",
    close: "Close",
  } as Record<string, string>;
}

export default function MobileToolPanel({
  activeTool,
  setActiveTool,
  setPanelCollapsed,
}: PanelProps) {
  // Hooks must run unconditionally, before any early return.
  const [textValue, setTextValue] = useState("");
  const lbl = labels();
  const selectedSegmentId = useEditorStore((s) => s.selectedSegmentId);
  const selectedTextId = useEditorStore((s) => s.selectedTextId);
  const setVolume = useEditorStore((s) => s.setVolume);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const splitTextAtPlayhead = useEditorStore((s) => s.splitTextAtPlayhead);
  const splitAudioAtPlayhead = useEditorStore((s) => s.splitAudioAtPlayhead);
  const updateSegment = useEditorStore((s) => s.updateSegment);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const updateText = useEditorStore((s) => s.updateText);
  const toggleCutout = useEditorStore((s) => s.toggleCutout);
  const eraseEditId = useEditorStore((s) => s.eraseEditId);
  const setEraseEdit = useEditorStore((s) => s.setEraseEdit);

  // Leaving the Erase tool stops point-drawing on the preview, so taps
  // elsewhere never add stray erase points.
  useEffect(() => {
    if (activeTool !== "eraser" && eraseEditId) setEraseEdit(null);
  }, [activeTool, eraseEditId, setEraseEdit]);
  const timeline = useEditorStore((s) => s.timeline);
  const playhead = useEditorStore((s) => s.playhead);
  const texts = useEditorStore((s) => s.texts);
  const seg = selectedSegmentId
    ? timeline.find((x) => x.id === selectedSegmentId)
    : undefined;
  const textItem = selectedTextId
    ? texts.find((x) => x.id === selectedTextId)
    : undefined;

  // Panel is CLOSED by default: render nothing when no tool is active.
  if (!activeTool) return null;

  return (
    <div
      className="safe-bottom absolute inset-x-0 bottom-16 z-30 max-h-[35dvh] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-neutral-950/95 p-3 shadow-[0_-24px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl"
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
            onClick={() => {
              beginEdit();
              updateSegment(seg.id, { reverse: !(seg.reverse ?? false) });
            }}
            className={`w-full min-h-[44px] rounded px-3 py-1.5 text-xs font-semibold ${
              seg.reverse ? "bg-amber-400 text-black" : "bg-white/[0.06] hover:bg-white/[0.1]"
            }`}
          >
            {seg.reverse ? "Reverse: on (audio muted)" : "Reverse clip"}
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
      {activeTool === "effects" && seg && (
        <>
          <FxControls segId={seg.id} />
          <RotoBrushControls segId={seg.id} />
          <LutPanel />
          <LongShortsPanel />
          <TranscriptPanel />
          <RetentionPanel />
          <SfxPanel />
          <FaceBlurPanel />
          <CaptionPresetsPanel />
          <StudioVoicePanel />
          <ThumbnailPanel />
          <ReviewCommentsPanel />
        </>
      )}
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
      {activeTool === "stickers" && (
        <div className="space-y-3">
          <VfxPanel />
          <StickerPanel />
        </div>
      )}
      {activeTool === "aspect" && <AspectSelect />}
      {activeTool === "background" && <BackgroundPanel />}

      {/* ---- CLIP TOOL PANELS ---- */}
      {activeTool === "split" && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.split}</h2>
          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={splitAtPlayhead}
              className="rounded bg-cyan-400 px-2 py-2 text-xs font-semibold text-black hover:bg-cyan-300"
            >
              Clip
            </button>
            <button
              onClick={splitTextAtPlayhead}
              className="rounded bg-neutral-800 px-2 py-2 text-xs font-semibold hover:bg-neutral-700"
            >
              Text
            </button>
            <button
              onClick={splitAudioAtPlayhead}
              className="rounded bg-neutral-800 px-2 py-2 text-xs font-semibold hover:bg-neutral-700"
            >
              Audio
            </button>
          </div>
          <p className="text-[11px] text-neutral-500">
            Splits the clip, caption or sound under the playhead into two
            pieces. Move the playhead first, then tap.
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
            Swap this clip&rsquo;s source media from the library.
          </p>
        </div>
      )}
      {activeTool === "crop" && seg && <ClipTransformControls segId={seg.id} />}
      {activeTool === "reverse" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.reverse}</h2>
          <button
            onClick={() => {
              beginEdit();
              updateSegment(seg.id, { reverse: !(seg.reverse ?? false) });
            }}
            className={`w-full min-h-[44px] rounded px-3 py-1.5 text-xs font-semibold ${
              seg.reverse ? "bg-amber-400 text-black" : "bg-white/[0.06] hover:bg-white/[0.1]"
            }`}
          >
            {seg.reverse ? "Reverse: on (audio muted)" : "Reverse clip"}
          </button>
          <p className="text-[11px] text-neutral-500">
            Plays this clip backwards; its sound is muted while reversed.
          </p>
        </div>
      )}
      {activeTool === "opacity" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.opacity}</h2>
          <div>
            <p className="mb-1 flex justify-between text-neutral-500 text-[11px]">
              <span>Clip opacity</span>
              <span>{Math.round(segOpacity(seg) * 100)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(segOpacity(seg) * 100)}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateSegment(seg.id, { opacity: Number(e.target.value) / 100 })
              }
              className="w-full accent-cyan-400"
            />
            <p className="mt-1 text-[11px] text-neutral-500">
              Fades this clip over what is underneath. Same in preview and export.
            </p>
          </div>
        </div>
      )}
      {activeTool === "opacity" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.opacity}</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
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
      {activeTool === "eraser" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.eraser}</h2>
          <MagicEraseControls segId={seg.id} />
          <p className="text-[11px] text-neutral-500">
            Tap &quot;Draw area&quot;, then tap points around the object on the preview
            above. For a moving object, tap Track movement and it follows
            automatically. Closing this tool stops drawing.
          </p>
        </div>
      )}
      {activeTool === "eraser" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.eraser}</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "freeze" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.freeze}</h2>
          <FreezeFrameButton />
          <p className="text-[11px] text-neutral-500">
            Freezes the frame under the playhead as a still layer for a few
            seconds.
          </p>
        </div>
      )}
      {activeTool === "freeze" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.freeze}</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "stabilize" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.stabilize}</h2>
          <StabilizeButton segId={seg.id} />
        </div>
      )}
      {activeTool === "stabilize" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.stabilize}</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "mask" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.mask}</h2>
          <PenMaskControls segId={seg.id} />
          <MaskControls
            value={seg.mask}
            localTime={Math.max(0, playhead - segStartOf(timeline, seg.id))}
            onChange={(mask) => updateSegment(seg.id, { mask })}
            blur={seg.maskBlur ?? 0}
            onBlur={(v) => updateSegment(seg.id, { maskBlur: v })}
          />
        </div>
      )}
      {activeTool === "mask" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.mask}</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
        </div>
      )}
      {activeTool === "transition" && seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.transition}</h2>
          <TransitionControls segId={seg.id} />
        </div>
      )}
      {activeTool === "transition" && !seg && (
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{lbl.transition}</h2>
          <p className="text-[11px] text-neutral-500">Select a clip first.</p>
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
