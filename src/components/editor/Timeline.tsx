"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useEditorStore, type Segment } from "../../store/editorStore";
import { fmtTime, segDur, totalDuration } from "../../lib/timeline";

export default function Timeline() {
  const [pps, setPps] = useState(60);
  const contentRef = useRef<HTMLDivElement>(null);

  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const selectedId = useEditorStore((s) => s.selectedSegmentId);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const total = totalDuration(timeline);
  const step = pps >= 50 ? 1 : 5;
  const ticks = Array.from(
    { length: Math.floor(total / step) + 2 },
    (_, i) => i * step
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement | null;
      const tag = el?.tagName;
      if ((tag === "INPUT" && el?.type !== "range") || tag === "TEXTAREA") return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key === "z" || e.key === "Z")) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && (e.key === "y" || e.key === "Y")) {
        e.preventDefault();
        redo();
      } else if (mod) {
        return;
      } else if (e.code === "Space") {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
        togglePlay();
      } else if (e.key === "s" || e.key === "S") {
        splitAtPlayhead();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, splitAtPlayhead, deleteSelected, undo, redo]);

  function startTrim(
    e: ReactPointerEvent,
    seg: Segment,
    edge: "start" | "end"
  ) {
    e.stopPropagation();
    e.preventDefault();
    const st = useEditorStore.getState();
    st.selectSegment(seg.id);
    st.setPlaying(false);
    st.beginTrim();
    const startX = e.clientX;
    const orig = edge === "start" ? seg.start : seg.end;
    const move = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / pps;
      useEditorStore.getState().trimSegment(seg.id, edge, orig + dt);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const btn =
    "rounded bg-neutral-800 px-3 py-1 hover:bg-neutral-700 disabled:opacity-40";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-neutral-800 px-3 py-2 text-sm">
        <button onClick={togglePlay} className={btn}>
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button onClick={splitAtPlayhead} className={btn}>
          Split (S)
        </button>
        <button onClick={deleteSelected} disabled={!selectedId} className={btn}>
          Delete
        </button>
        <button onClick={undo} disabled={!canUndo} className={btn}>
          Undo
        </button>
        <button onClick={redo} disabled={!canRedo} className={btn}>
          Redo
        </button>
        <span className="ml-2 font-mono text-neutral-400">
          {fmtTime(playhead)} / {fmtTime(total)}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => setPps((p) => Math.max(20, p - 20))} className={btn}>
            -
          </button>
          <button onClick={() => setPps((p) => Math.min(200, p + 20))} className={btn}>
            +
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-hidden">
        {timeline.length === 0 ? (
          <p className="p-4 text-sm text-neutral-500">
            Import a video to start editing
          </p>
        ) : (
          <div
            ref={contentRef}
            className="relative h-full cursor-pointer"
            style={{ width: total * pps + 200, minWidth: "100%" }}
            onClick={(e) => {
              const rect = contentRef.current!.getBoundingClientRect();
              const t = (e.clientX - rect.left) / pps;
              const st = useEditorStore.getState();
              st.setPlaying(false);
              st.setPlayhead(Math.max(0, Math.min(t, total)));
            }}
          >
            <div className="relative h-6 border-b border-neutral-800 text-[10px] text-neutral-500">
              {ticks.map((t) => (
                <span
                  key={t}
                  className="absolute top-1 border-l border-neutral-700 pl-1"
                  style={{ left: t * pps }}
                >
                  {t}s
                </span>
              ))}
            </div>

            <div className="mt-3 flex h-16">
              {timeline.map((seg) => {
                const clip = clips.find((c) => c.id === seg.clipId);
                const selected = seg.id === selectedId;
                return (
                  <div
                    key={seg.id}
                    onClick={() => selectSegment(seg.id)}
                    className={`relative h-full shrink-0 overflow-hidden rounded border text-xs ${
                      selected
                        ? "border-cyan-400 bg-cyan-900/60"
                        : "border-neutral-700 bg-neutral-800"
                    }`}
                    style={{ width: segDur(seg) * pps }}
                  >
                    <div
                      onPointerDown={(e) => startTrim(e, seg, "start")}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-0 left-0 z-10 h-full w-2 cursor-ew-resize touch-none bg-cyan-400/50 hover:bg-cyan-300"
                    />
                    <span className="block truncate px-3 py-1">{clip?.name}</span>
                    <div
                      onPointerDown={(e) => startTrim(e, seg, "end")}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-0 right-0 z-10 h-full w-2 cursor-ew-resize touch-none bg-cyan-400/50 hover:bg-cyan-300"
                    />
                  </div>
                );
              })}
            </div>

            <div
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-cyan-400"
              style={{ left: playhead * pps }}
            />
          </div>
        )}
      </div>
    </div>
  );
}