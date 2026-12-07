"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEditorStore } from "../../../store/editorStore";
import { useUiStore } from "../../../store/uiStore";
import { segDur, totalDuration, fmtTime } from "../../../lib/timeline";
import { MobileIcon } from "./MobileIcons";

/** Pixels per second for the mobile timeline (kept constant; no pinch-to-zoom). */
export const PX_PER_SEC = 60;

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
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const selectedId = useEditorStore((s) => s.selectedSegmentId);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const addText = useEditorStore((s) => s.addText);

  const playheadRef = useRef(playhead);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const programmaticRef = useRef(false); // true while we set scrollLeft from code

  const [trackWidth, setTrackWidth] = useState(0);

  const total = totalDuration(timeline);
  const span = Math.max(
    total,
    ...audio.map((a) => a.start + a.duration),
    ...texts.map((t) => t.start + t.duration)
  );

  // Measure the scroller width so we can pad both sides by 50% of the track
  // width, letting the first and last frame reach the centre playhead line.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const measure = () => setTrackWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep the playhead ref in sync (read during render only for the initial value).
  useEffect(() => {
    playheadRef.current = playhead;
  }, [playhead]);

  const pad = trackWidth / 2;
  const contentWidth = trackWidth + span * PX_PER_SEC;

  const step = span <= 30 ? 5 : span <= 60 ? 10 : 15;
  const ticks = useMemo(
    () => Array.from({ length: Math.floor(span / step) + 2 }, (_, i) => i * step),
    [span, step]
  );

  const lastClip = timeline[timeline.length - 1];
  const lastEnd = lastClip ? lastClip.end : 0;

  const format = (t: number) => fmtTime(Math.max(0, Math.min(total, t)));

  // --- Scrolling scrubs the playhead (throttled with rAF) ------------------
  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || programmaticRef.current) return;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const el2 = scrollerRef.current;
      if (!el2) return;
      const t = Math.max(0, Math.min(total, el2.scrollLeft / PX_PER_SEC));
      setPlayhead(t);
      setPlaying(false); // manual scrub pauses playback
    });
  }, [setPlayhead, setPlaying, total]);

  // --- When playing, advance the playhead and drive scrollLeft ------------
  useEffect(() => {
    if (!isPlaying) return;
    startTimeRef.current = performance.now();
    const tick = () => {
      if (!isPlaying) return;
      const elapsed = (performance.now() - startTimeRef.current) / 1000;
      const t = Math.min(total, playheadRef.current + elapsed);
      programmaticRef.current = true;
      if (scrollerRef.current) scrollerRef.current.scrollLeft = t * PX_PER_SEC;
      programmaticRef.current = false;
      setPlayhead(t);
      if (t >= total) {
        setPlaying(false);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, setPlayhead, setPlaying, total]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div className="min-w-0 flex h-full flex-col border-t border-neutral-800 overflow-hidden">
      {/* Current time above the timeline: "0:03.2 / 0:10.0" */}
      <div className="shrink-0 px-3 py-1 text-[11px] text-neutral-400 bg-neutral-950/50 border-b border-neutral-800">
        {format(playhead)} / {format(total)}
      </div>

      <div className="relative flex-1 min-h-0">
        {/* Single scroller: ruler + tracks scroll together under the fixed playhead. */}
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          data-testid="mobile-timeline-scroll"
          className="min-w-0 overflow-x-auto overflow-y-hidden [scrollbar-width:none] &::-webkit-scrollbar:{display:none;}"
        >
          <div className="flex flex-col w-full" style={{ minWidth: contentWidth }}>
            {/* Ruler: ticks positioned by time so they line up with clips & playhead. */}
            <div
              className="shrink-0 border-b border-neutral-800 py-1 text-[10px] text-neutral-500 w-full relative"
              style={{ minWidth: contentWidth }}
            >
              <div className="absolute inset-0" style={{ width: contentWidth }}>
                {ticks.map((t) => (
                  <span
                    key={t}
                    className="absolute w-[1px] h-3 bg-neutral-700"
                    style={{ left: pad + t * PX_PER_SEC }}
                  />
                ))}
                <span
                  key="end"
                  className="absolute w-[1px] h-3 bg-neutral-700"
                  style={{ left: pad + span * PX_PER_SEC }}
                />
              </div>
              <div className="mt-1 absolute inset-0" style={{ width: contentWidth }}>
                {ticks.map((t) => (
                  <span
                    key={t}
                    className="absolute w-[24px] translate-x[-50%] text-center text-neutral-500"
                    style={{ left: pad + t * PX_PER_SEC }}
                  >
                    {t}s
                  </span>
                ))}
              </div>
            </div>

            {/* Tracks */}
            <div className="flex-1 min-h-0 relative">
              {/* Row labels, stuck to the left edge while scrolling horizontally. */}
              <div className="sticky left-0 inset-y-0 z-10 w-[56px] flex flex-col border-r border-neutral-800 bg-neutral-950/90 backdrop-blur-sm">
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

              {/* Clip strip (scrollable horizontally). Padding both sides = 50% of track width. */}
              <div
                className="min-w-0 relative h-full"
                style={{
                  paddingLeft: pad,
                  paddingRight: pad,
                  minWidth: contentWidth,
                }}
              >
                {/* Video track */}
                <div className="mt-6 h-10 relative">
                  {timeline.map((seg) => {
                    const clip = clips.find((c) => c.id === seg.clipId);
                    const selected = seg.id === selectedId;
                    const w = Math.max(24, segDur(seg) * PX_PER_SEC);
                    return (
                      <div
                        key={seg.id}
                        onClick={() => {
                          selectSegment(seg.id);
                          // Tapping a clip selects it; it does NOT move the playhead.
                        }}
                        className={`absolute top-0 h-9 overflow-hidden rounded border shrink-0 text-xs leading-none ${
                          selected
                            ? "border-cyan-400 bg-cyan-900/60"
                            : "border-neutral-700 bg-neutral-800"
                        }`}
                        style={{ left: seg.start * PX_PER_SEC, width: w }}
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
                    style={{ left: lastEnd * PX_PER_SEC }}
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
                    const w = Math.max(24, a.duration * PX_PER_SEC);
                    const sel = a.id === useEditorStore.getState().selectedAudioId;
                    return (
                      <div
                        key={a.id}
                        className={`absolute top-0 h-6 shrink-0 overflow-hidden rounded border text-[10px] leading-none ${
                          sel
                            ? "border-emerald-300 bg-emerald-900/60"
                            : "border-neutral-700 bg-neutral-800"
                        }`}
                        style={{ left: a.start * PX_PER_SEC, width: w }}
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
                    const w = Math.max(24, t.duration * PX_PER_SEC);
                    const sel = t.id === useEditorStore.getState().selectedTextId;
                    return (
                      <div
                        key={t.id}
                        className={`absolute top-0 h-6 shrink-0 overflow-hidden rounded border text-[10px] leading-none ${
                          sel
                            ? "border-amber-300 bg-amber-900/60"
                            : "border-neutral-700 bg-neutral-800"
                        }`}
                        style={{ left: t.start * PX_PER_SEC, width: w }}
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
              </div>
            </div>
          </div>
        </div>

        {/* Fixed playhead at the horizontal centre: tracks/ruler scroll under it. */}
        <div
          className="pointer-events-none absolute left-[50%] -translate-x-[50%] top-0 bottom-0 z-20 w-[1.5px] bg-cyan-400"
        >
          <div
            className="absolute -top-2 left-[50%] -translate-x-[50%] w-0 h-0 border-t-[6px] border-l-[4px] border-r-[4px] border-t-cyan-400 border-transparent"
          />
        </div>
      </div>
    </div>
  );
}
