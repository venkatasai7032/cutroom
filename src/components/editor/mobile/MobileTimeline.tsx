"use client";

import { useMemo } from "react";
import { useEditorStore } from "../../../store/editorStore";
import { useUiStore } from "../../../store/uiStore";
import { segDur, totalDuration } from "../../../lib/timeline";
import { MobileIcon } from "./MobileIcons";

const PPS = 60; // pixels per second for the mobile timeline

export default function MobileTimeline({
  pickVideo,
  pickAudio,
}: {
  pickVideo: () => void;
  pickAudio: () => void;
}) {
  const lang = useUiStore((s) => s.lang);
  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const audioClips = useEditorStore((s) => s.audioClips);
  const audio = useEditorStore((s) => s.audio);
  const texts = useEditorStore((s) => s.texts);
  const playhead = useEditorStore((s) => s.playhead);
  const selectedId = useEditorStore((s) => s.selectedSegmentId);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const addText = useEditorStore((s) => s.addText);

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
    <div className="min-w-0 flex h-full flex-col border-t border-neutral-800 overflow-hidden">
      {/* Ruler */}
      <div className="min-w-0 shrink-0 border-b border-neutral-800 px-[56px] py-1 text-[10px] text-neutral-500 overflow-x-auto">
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

      {/* Tracks: fixed left gutter + horizontally scrolling clip strip */}
      <div className="min-w-0 flex-1 min-h-0 overflow-x-auto overflow-y-hidden">
        <div className="min-w-full relative">
          {/* Left gutter with row labels */}
          <div className="absolute left-0 top-0 bottom-0 w-[56px] flex flex-col">
            <div
              className="h-10 flex items-center justify-center gap-1 px-1 text-[10px] text-neutral-400 border-b border-neutral-800"
            >
              <MobileIcon name="unmute" size={14} className="text-neutral-400" />
              <span>Mute</span>
            </div>
            <div
              className="h-10 flex items-center justify-center gap-1 px-1 text-[10px] text-neutral-400 border-b border-neutral-800"
            >
              <MobileIcon name="audio" size={14} className="text-neutral-400" />
              <span>Audio</span>
            </div>
            <div
              className="h-10 flex items-center justify-center gap-1 px-1 text-[10px] text-neutral-400"
            >
              <MobileIcon name="text" size={14} className="text-neutral-400" />
              <span>Text</span>
            </div>
          </div>

          {/* Clip strip (scrollable horizontally) */}
          <div className="ml-[56px] min-w-0 relative h-full">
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
              {/* "+" add tile at end of strip, not over the clip */}
              <button
                onClick={pickVideo}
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

            {/* Audio track row — existing clips + "Add audio" button */}
            <div className="mt-4 h-8 relative">
              {audio.map((a) => {
                const clip = audioClips.find((c) => c.id === a.audioId);
                const w = Math.max(24, a.duration * PPS);
                const sel = a.id === useEditorStore.getState().selectedAudioId;
                return (
                  <div
                    key={a.id}
                    className={`absolute top-0 h-6 shrink-0 overflow-hidden rounded border text-[10px] leading-none ${
                      sel
                        ? "border-emerald-300 bg-emerald-900/60"
                        : "border-neutral-700 bg-neutral-800"
                    }`}
                    style={{ left: a.start * PPS, width: w }}
                  >
                    <span className="relative block truncate px-2 py-0.5">
                      {clip?.name ?? "Audio"}
                    </span>
                  </div>
                );
              })}
              <button
                onClick={pickAudio}
                className="absolute left-0 top-0 h-7 rounded border border-neutral-700 bg-neutral-800 px-2 text-[10px] text-neutral-300 hover:bg-neutral-700"
                title="Add audio"
                aria-label="Add audio"
              >
                + {lang === "te" ? "సంగీతం" : "Add audio"}
              </button>
            </div>

            {/* Text track row — existing clips + "+ T" button */}
            <div className="mt-3 h-8 relative">
              {texts.map((t) => {
                const w = Math.max(24, t.duration * PPS);
                const sel = t.id === useEditorStore.getState().selectedTextId;
                return (
                  <div
                    key={t.id}
                    className={`absolute top-0 h-6 shrink-0 overflow-hidden rounded border text-[10px] leading-none ${
                      sel
                        ? "border-amber-300 bg-amber-900/60"
                        : "border-neutral-700 bg-neutral-800"
                    }`}
                    style={{ left: t.start * PPS, width: w }}
                  >
                    <span className="relative block truncate px-2 py-0.5">
                      T {t.text}
                    </span>
                  </div>
                );
              })}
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
    </div>
  );
}
