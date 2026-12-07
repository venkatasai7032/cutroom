"use client";

import { useMemo } from "react";
import { useEditorStore } from "../../../store/editorStore";
import { useProjectStore } from "../../../store/projectStore";
import { useUiStore } from "../../../store/uiStore";
import { segDur, totalDuration } from "../../../lib/timeline";
import { MobileIcon } from "./MobileIcons";

const PPS = 60; // pixels per second for the mobile timeline

export default function MobileTimeline() {
  const lang = useUiStore((s) => s.lang);
  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const texts = useEditorStore((s) => s.texts);
  const audio = useEditorStore((s) => s.audio);
  const playhead = useEditorStore((s) => s.playhead);
  const selectedId = useEditorStore((s) => s.selectedSegmentId);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const addText = useEditorStore((s) => s.addText);
  const toggleLock = useProjectStore((s) => s.toggleLock);
  const locks = useProjectStore((s) => s.locks);

  const total = totalDuration(timeline);
  const span = Math.max(
    total,
    ...audio.map((a) => a.start + a.duration),
    ...texts.map((t) => t.start + t.duration)
  );

  const step = span <= 30 ? 5 : span <= 60 ? 10 : 15;
  const ticks = useMemo(
    () => Array.from({ length: Math.floor(span / step) + 2 }, (_, i) => i * step),
    [span, step]
  );

  const lastClip = timeline[timeline.length - 1];
  const lastEnd = lastClip ? lastClip.end : 0;

  return (
    <div className="flex h-full flex-col border-t border-neutral-800">
      {/* Ruler */}
      <div className="shrink-0 border-b border-neutral-800 px-3 py-1 text-[10px] text-neutral-500 overflow-x-auto">
        <div className="min-w-[calc(100%+20px)] flex items-end gap-0.5">
          {ticks.map((t) => (
            <span key={t} className="shrink-0 w-[1px] h-3 bg-neutral-700" />
          ))}
          <span className="shrink-0 w-[1px] h-3 bg-neutral-700" />
        </div>
        <div className="min-w-[calc(100%+20px)] flex gap-0.5 mt-1">
          {ticks.map((t) => (
            <span key={t} className="shrink-0 text-center w-[24px]">{t}s</span>
          ))}
          <span className="shrink-0 w-[24px]" />
        </div>
      </div>

      {/* Tracks */}
      <div className="flex-1 min-h-0 overflow-x-auto overflow-y-hidden px-3 py-2">
        <div className="min-w-[calc(100%+20px)] relative">
          {/* Mute toggle + video track label */}
          <div className="absolute left-0 top-0 h-8 flex items-center gap-1 px-1">
            <MobileIcon
              name={locks.video ? "mute" : "unmute"}
              size={14}
              className={locks.video ? "text-amber-400" : "text-neutral-400"}
            />
            <button
              onClick={() => toggleLock("video")}
              className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300 hover:bg-neutral-700"
              title={locks.video ? "Unlock video track" : "Lock video track"}
            >
              {locks.video ? "Unlock" : "Lock"}
            </button>
          </div>

          {/* Video track */}
          <div className="mt-6 h-10 relative">
            {timeline.map((seg) => {
              const clip = clips.find((c) => c.id === seg.clipId);
              const selected = seg.id === selectedId;
              const w = Math.max(24, segDur(seg) * PPS);
              return (
                <div
                  key={seg.id}
                  onClick={() => selectSegment(seg.id)}
                  className={`absolute top-0 h-9 overflow-hidden rounded border shrink-0 text-xs leading-none ${
                    selected
                      ? "border-cyan-400 bg-cyan-900/60"
                      : "border-neutral-700 bg-neutral-800"
                  }`}
                  style={{ left: seg.start * PPS, width: w }}
                >
                  <span className="relative block truncate px-2 py-1">
                    {clip?.name}
                  </span>
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    className="absolute top-0 right-0 h-full w-1.5 cursor-ew-resize touch-none bg-cyan-400/40"
                  />
                </div>
              );
            })}
            {/* "+" at end of last clip */}
            <button
              className={`absolute top-0 h-9 w-9 rounded border shrink-0 flex items-center justify-center text-xs font-bold ${
                timeline.length === 0
                  ? "border-cyan-400 bg-cyan-900/60 text-cyan-300"
                  : "border-neutral-700 bg-neutral-800 text-neutral-400 hover:border-cyan-400 hover:text-cyan-300"
              }`}
              style={{ left: lastEnd * PPS }}
              title="Import video"
              aria-label="Import video"
            >
              +
            </button>
          </div>

          {/* Add audio row */}
          <div className="mt-4 h-8 relative">
            <button
              className="absolute left-0 top-0 h-7 rounded border border-neutral-700 bg-neutral-800 px-2 text-[10px] text-neutral-300 hover:bg-neutral-700"
              title="Add music"
              aria-label="Add music"
            >
              + {lang === "te" ? "సంగీతం" : "Add music"}
            </button>
          </div>

          {/* Add text row */}
          <div className="mt-3 h-8 relative">
            <button
              onClick={addText}
              disabled={total === 0}
              className="absolute left-0 top-0 h-7 rounded border border-neutral-700 bg-neutral-800 px-2 text-[10px] text-neutral-300 hover:bg-neutral-700 disabled:opacity-40"
              title="+ Text"
              aria-label="+ Text"
            >
              + T
            </button>
          </div>

          {/* Playhead */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-cyan-400"
            style={{ left: playhead * PPS }}
          />
        </div>
      </div>
    </div>
  );
}
