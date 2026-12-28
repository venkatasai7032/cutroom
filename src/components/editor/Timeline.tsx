"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  useEditorStore,
  type AudioItem,
  type OverlayItem,
  type Segment,
  type TextOverlay,
} from "../../store/editorStore";
import {
  fmtTime,
  segDur,
  speedAtSource,
  totalDuration,
} from "../../lib/timeline";
import { curvePath } from "../../lib/volumeCurve";
import { useExportStore } from "../../store/exportStore";
import { startVoiceover, stopVoiceover } from "../../engine/voiceover";
import Waveform from "./Waveform";
import { useProjectStore } from "../../store/projectStore";
import { useUiStore } from "../../store/uiStore";
import { formatCombo } from "../../lib/shortcuts";
import { findAction } from "../../lib/shortcuts";

const ROW_H = 36;

type TrackState = ReturnType<typeof useEditorStore.getState>;

/** Every edge (and the playhead) that a drag can snap to. */
function snapPoints(
  st: TrackState,
  excludeId: string | undefined,
  beats: number[]
): number[] {
  const pts = new Set<number>([0, st.playhead, ...beats]);
  let acc = 0;
  for (const s of st.timeline) {
    if (s.id !== excludeId) {
      pts.add(acc);
      pts.add(acc + segDur(s));
    }
    acc += segDur(s);
  }
  for (const t of st.texts) {
    if (t.id === excludeId) continue;
    pts.add(t.start);
    pts.add(t.start + t.duration);
  }
  for (const a of st.audio) {
    if (a.id === excludeId) continue;
    pts.add(a.start);
    pts.add(a.start + a.duration);
  }
  for (const o of st.overlays) {
    if (o.id === excludeId) continue;
    pts.add(o.start);
    pts.add(o.start + o.duration);
  }
  return [...pts];
}

function nearestSnap(
  start: number,
  duration: number,
  points: number[],
  tolerance: number
): { value: number; at: number } | null {
  let best: { value: number; at: number; delta: number } | null = null;
  for (const p of points) {
    const ds = Math.abs(p - start);
    if (ds <= tolerance && (!best || ds < best.delta)) {
      best = { value: p, at: p, delta: ds };
    }
    const de = Math.abs(p - (start + duration));
    if (de <= tolerance && (!best || de < best.delta)) {
      best = { value: p - duration, at: p, delta: de };
    }
  }
  return best ? { value: best.value, at: best.at } : null;
}

export default function Timeline() {
  const bindings = useUiStore((s) => s.bindings);
  const [pps, setPps] = useState(60);
  const [snapAt, setSnapAt] = useState<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const ppsRef = useRef(pps);

  useEffect(() => {
    ppsRef.current = pps;
  }, [pps]);

  // Two-finger pinch zooms the timeline on touch devices.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let pinch: { dist: number; pps: number } | null = null;
    const spread = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinch = { dist: Math.max(1, spread(e.touches)), pps: ppsRef.current };
      }
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinch) return;
      e.preventDefault();
      const ratio = spread(e.touches) / pinch.dist;
      setPps(Math.max(5, Math.min(400, pinch.pps * ratio)));
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);
  const recStartRef = useRef(0);
  // In / out marks for the export portion, shared with the export dialog.
  const locks = useProjectStore((s) => s.locks);
  const toggleLock = useProjectStore((s) => s.toggleLock);
  const rangeIn = useExportStore((s) => s.rangeIn);
  const rangeOut = useExportStore((s) => s.rangeOut);
  const markIn = useExportStore((s) => s.markIn);
  const markOut = useExportStore((s) => s.markOut);
  const clearRange = useExportStore((s) => s.clearRange);

  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const texts = useEditorStore((s) => s.texts);
  const audio = useEditorStore((s) => s.audio);
  const audioClips = useEditorStore((s) => s.audioClips);
  const overlays = useEditorStore((s) => s.overlays);
  const overlayAssets = useEditorStore((s) => s.overlayAssets);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const isRecording = useEditorStore((s) => s.isRecording);
  const selectedId = useEditorStore((s) => s.selectedSegmentId);
  const selectedIds = useEditorStore((s) => s.selectedSegmentIds);
  const selectedTextId = useEditorStore((s) => s.selectedTextId);
  const selectedAudioId = useEditorStore((s) => s.selectedAudioId);
  const selectedOverlayId = useEditorStore((s) => s.selectedOverlayId);
  const selectedAdjustmentId = useEditorStore((s) => s.selectedAdjustmentId);
  const selectAdjustment = useEditorStore((s) => s.selectAdjustment);
  const adjustments = useEditorStore((s) => s.adjustments);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const clipboard = useEditorStore((s) => s.clipboard);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const addText = useEditorStore((s) => s.addText);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const copySelected = useEditorStore((s) => s.copySelected);
  const pasteClipboard = useEditorStore((s) => s.pasteClipboard);

  const total = totalDuration(timeline);
  const span = Math.max(
    total,
    ...audio.map((a) => a.start + a.duration),
    ...overlays.map((o) => o.start + o.duration),
    ...texts.map((t) => t.start + t.duration),
    ...adjustments.map((a) => a.start + a.duration)
  );
  const overlayRows =
    overlays.length > 0 ? Math.max(...overlays.map((o) => o.row)) + 1 : 0;
  const step = pps >= 90 ? 1 : pps >= 40 ? 2 : pps >= 18 ? 5 : 10;
  const ticks = useMemo(
    () =>
      Array.from(
        { length: Math.floor(span / step) + 2 },
        (_, i) => i * step
      ),
    [span, step]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement | null;
      const tag = el?.tagName;
      if (tag === "TEXTAREA" || tag === "SELECT") return;
      if (tag === "INPUT" && el?.type !== "range") return;
      const key = e.key.toLowerCase();
      // Ctrl/Cmd shortcuts no longer hard-coded: they come from the editor.
      const action = findAction(e, bindings);
      if (action) {
        e.preventDefault();
        if (action === "play") {
          (document.activeElement as HTMLElement | null)?.blur();
          togglePlay();
        } else if (action === "split") splitAtPlayhead();
        else if (action === "text") addText();
        else if (action === "delete") deleteSelected();
        else if (action === "undo") undo();
        else if (action === "redo") redo();
        else if (action === "copy") copySelected();
        else if (action === "paste") pasteClipboard();
        else if (action === "duplicate") duplicateSelected();
        else if (action === "markIn") markIn(useEditorStore.getState().playhead);
        else if (action === "markOut") markOut(useEditorStore.getState().playhead);
        else if (action === "clearRange") clearRange();
        return;
      }
      if (e.ctrlKey || e.metaKey) return;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        e.preventDefault();
        const st = useEditorStore.getState();
        const d = (e.shiftKey ? 1 : 0.1) * (key === "ArrowLeft" ? -1 : 1);
        st.setPlaying(false);
        st.setPlayhead(
          Math.max(0, Math.min(totalDuration(st.timeline), st.playhead + d))
        );
      } else if (key === "Home") {
        e.preventDefault();
        useEditorStore.getState().setPlayhead(0);
      } else if (key === "End") {
        e.preventDefault();
        useEditorStore
          .getState()
          .setPlayhead(totalDuration(useEditorStore.getState().timeline));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    togglePlay,
    splitAtPlayhead,
    deleteSelected,
    addText,
    undo,
    redo,
    copySelected,
    pasteClipboard,
    duplicateSelected,
    bindings,
    markIn,
    markOut,
    clearRange,
  ]);

  // Ctrl / Cmd + wheel zooms the timeline, like Premiere and CapCut.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const dir = e.deltaY > 0 ? -1 : 1;
      setPps((p) => Math.max(5, Math.min(400, p * (dir > 0 ? 1.15 : 1 / 1.15))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Follow the playhead while playing.
  useEffect(() => {
    if (!isPlaying) return;
    const el = scrollRef.current;
    if (!el) return;
    const x = playhead * pps;
    if (x < el.scrollLeft + 30 || x > el.scrollLeft + el.clientWidth - 90) {
      el.scrollLeft = Math.max(0, x - el.clientWidth * 0.3);
    }
  }, [playhead, pps, isPlaying]);

  function fitToWindow() {
    const el = scrollRef.current;
    if (!el) return;
    const wide = Math.max(1, span, total);
    const next = (el.clientWidth - 60) / Math.max(1, wide);
    setPps(Math.max(5, Math.min(400, next)));
    el.scrollLeft = 0;
  }

  async function toggleRecord() {
    const st = useEditorStore.getState();
    if (!st.isRecording) {
      try {
        await startVoiceover();
      } catch {
        alert(
          "Microphone access was denied. Please allow the microphone in your browser or app settings."
        );
        return;
      }
      if (totalDuration(useEditorStore.getState().timeline) > 0) {
        if (!useEditorStore.getState().isPlaying) {
          useEditorStore.getState().togglePlay();
        }
      }
      recStartRef.current = useEditorStore.getState().playhead;
      useEditorStore.getState().setRecording(true);
    } else {
      useEditorStore.getState().setPlaying(false);
      useEditorStore.getState().setRecording(false);
      const res = await stopVoiceover();
      if (res) {
        useEditorStore.getState().addAudio(
          {
            id: crypto.randomUUID(),
            name: "Voiceover",
            url: res.url,
            duration: res.duration,
          },
          { start: recStartRef.current, fit: false }
        );
      }
    }
  }

  function drag(
    move: (ev: PointerEvent) => void,
    stop?: () => void
  ) {
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setSnapAt(null);
      stop?.();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const snapTolerance = 9 / pps;
  const beats = useProjectStore((s) => s.beats);
  const bpm = useProjectStore((s) => s.bpm);
  const beatSnap = useProjectStore((s) => s.beatSnap);
  const markers = useProjectStore((s) => s.markers);
  const bookmarks = useProjectStore((s) => s.bookmarks);
  const addBookmark = useProjectStore((s) => s.addBookmark);
  const removeBookmark = useProjectStore((s) => s.removeBookmark);
  const moveSegment = useEditorStore((s) => s.moveSegment);

  const [dropAt, setDropAt] = useState<number | null>(null);
  /** Folded compound clips: one bar instead of five. */
  const [folded, setFolded] = useState<Record<string, true>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; segId: string } | null>(
    null
  );
  const snapBeatList = [
    ...(beatSnap ? beats : []),
    ...markers,
    ...bookmarks.map((b) => b.t),
  ];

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
    st.beginEdit();
    const startX = e.clientX;
    const orig = edge === "start" ? seg.start : seg.end;
    drag((ev) => {
      const dt = (ev.clientX - startX) / pps;
      const st2 = useEditorStore.getState();
      const edgeTime = edge === "start" ? seg.start : seg.end;
      const speed = Math.max(
        0.0625,
        Math.min(16, speedAtSource(seg, edgeTime))
      );
      let value = orig + dt * speed;
      const points = snapPoints(st2, seg.id, snapBeatList);
      const vol = nearestSnap(value / speed, 0, points, snapTolerance);
      if (vol) {
        value = vol.at * speed;
        setSnapAt(vol.at);
      } else {
        setSnapAt(null);
      }
      if (ev.altKey) st2.rollTrimSegment(seg.id, edge, value);
      else st2.trimSegment(seg.id, edge, value);
    });
  }

  function startTextDrag(
    e: ReactPointerEvent,
    t: TextOverlay,
    mode: "move" | "resize"
  ) {
    e.stopPropagation();
    e.preventDefault();
    const st = useEditorStore.getState();
    st.selectText(t.id);
    st.setPlaying(false);
    st.beginEdit();
    const startX = e.clientX;
    const limit = totalDuration(st.timeline);
    drag((ev) => {
      const dt = (ev.clientX - startX) / pps;
      const update = useEditorStore.getState().updateText;
      if (mode === "move") {
        const raw = Math.max(0, Math.min(t.start + dt, limit - t.duration));
        const points = snapPoints(useEditorStore.getState(), t.id, snapBeatList);
        const sn = nearestSnap(raw, t.duration, points, snapTolerance);
        setSnapAt(sn ? sn.at : null);
        update(t.id, { start: Math.max(0, (sn ? sn.value : raw)) });
      } else {
        const raw = Math.max(0.2, Math.min(t.duration + dt, limit - t.start));
        update(t.id, { duration: raw });
      }
    });
  }

  function startAudioDrag(
    e: ReactPointerEvent,
    item: AudioItem,
    mode: "move" | "resize"
  ) {
    e.stopPropagation();
    e.preventDefault();
    const st = useEditorStore.getState();
    st.selectAudio(item.id);
    if (!st.isRecording) st.setPlaying(false);
    st.beginEdit();
    const startX = e.clientX;
    drag((ev) => {
      const dt = (ev.clientX - startX) / pps;
      const update = useEditorStore.getState().updateAudio;
      if (mode === "move") {
        const raw = Math.max(0, item.start + dt);
        const points = snapPoints(useEditorStore.getState(), item.id, snapBeatList);
        const sn = nearestSnap(raw, item.duration, points, snapTolerance);
        setSnapAt(sn ? sn.at : null);
        update(item.id, { start: Math.max(0, sn ? sn.value : raw) });
      } else {
        update(item.id, { duration: item.duration + dt });
      }
    });
  }

  function startOverlayDrag(
    e: ReactPointerEvent,
    item: OverlayItem,
    mode: "move" | "resize"
  ) {
    e.stopPropagation();
    e.preventDefault();
    const st = useEditorStore.getState();
    st.selectOverlay(item.id);
    st.setPlaying(false);
    st.beginEdit();
    const startX = e.clientX;
    drag((ev) => {
      const dt = (ev.clientX - startX) / pps;
      const update = useEditorStore.getState().updateOverlay;
      if (mode === "move") {
        const raw = Math.max(0, item.start + dt);
        const points = snapPoints(useEditorStore.getState(), item.id, snapBeatList);
        const sn = nearestSnap(raw, item.duration, points, snapTolerance);
        setSnapAt(sn ? sn.at : null);
        update(item.id, { start: Math.max(0, sn ? sn.value : raw) });
      } else {
        update(item.id, { duration: item.duration + dt });
      }
    });
  }

  /** Drags one edge of the export range along the timeline. */
  function startRangeEdge(e: ReactPointerEvent, edge: "in" | "out") {
    e.stopPropagation();
    e.preventDefault();
    const el = contentRef.current;
    if (!el) return;
    useEditorStore.getState().setPlaying(false);
    const apply = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      const t = Math.max(0, Math.min((clientX - rect.left) / pps, total));
      if (edge === "in") markIn(Math.round(t * 100) / 100);
      else markOut(Math.round(t * 100) / 100);
    };
    apply(e.clientX);
    drag((ev) => apply(ev.clientX));
  }

  function startScrub(e: ReactPointerEvent) {
    e.stopPropagation();
    e.preventDefault();
    const el = contentRef.current;
    if (!el) return;
    useEditorStore.getState().setPlaying(false);
    const apply = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      const t = (clientX - rect.left) / pps;
      useEditorStore.getState().setPlayhead(Math.max(0, Math.min(t, total)));
    };
    apply(e.clientX);
    drag((ev) => apply(ev.clientX));
  }

  const btn =
    "shrink-0 whitespace-nowrap rounded bg-neutral-800 px-3 py-2 text-xs font-medium hover:bg-neutral-700 disabled:opacity-40 md:px-2.5 md:py-1 md:text-sm";
  const hint = (label: string, action: keyof typeof bindings) => {
    const combo = formatCombo(bindings[action] ?? "");
    return combo ? `${label} (${combo})` : label;
  };
  const lockChip = (kind: "video" | "music" | "text", label: string) => (
    <button
      onClick={() => toggleLock(kind)}
      title={`${label} track: ${locks[kind] ? "locked — edits are refused" : "unlocked"}`}
      className={`shrink-0 rounded px-2 py-1 text-[11px] ${
        locks[kind]
          ? "bg-amber-400 font-semibold text-black"
          : "bg-neutral-800 text-neutral-400 hover:bg-neutral-700"
      }`}
    >
      {locks[kind] ? "🔒" : "🔓"} {label}
    </button>
  );
  const recBtn =
    "shrink-0 whitespace-nowrap rounded bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-500 md:px-2.5 md:py-1 md:text-sm";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-neutral-800 px-2 py-1.5 text-sm md:py-2">
        <button onClick={togglePlay} className={btn} title={hint(isPlaying ? "Pause" : "Play", "play")}>
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button onClick={splitAtPlayhead} className={btn} title={hint("Split at playhead", "split")}>
          Split
        </button>
        <button onClick={addText} disabled={total === 0} className={btn} title={hint("Add text", "text")}>
          + Text
        </button>
        <button onClick={toggleRecord} className={isRecording ? recBtn : btn}>
          {isRecording ? "Stop" : "Voice"}
        </button>
        <button
          onClick={duplicateSelected}
          disabled={
            !selectedId &&
            !selectedTextId &&
            !selectedAudioId &&
            !selectedOverlayId
          }
          className={btn}
          title={hint("Duplicate", "duplicate")}
        >
          Duplicate
        </button>
        <button onClick={copySelected} className={btn} title={hint("Copy", "copy")}>
          Copy
        </button>
        <button
          onClick={pasteClipboard}
          disabled={!clipboard}
          className={btn}
          title={hint("Paste at playhead", "paste")}
        >
          Paste
        </button>
        <button
          onClick={deleteSelected}
          disabled={
            !selectedId &&
            !selectedTextId &&
            !selectedAudioId &&
            !selectedOverlayId &&
            !selectedAdjustmentId
          }
          className={btn}
          title={hint("Delete", "delete")}
        >
          Delete
        </button>
        <button onClick={undo} disabled={!canUndo} className={btn} title={hint("Undo", "undo")}>
          Undo
        </button>
        <button onClick={redo} disabled={!canRedo} className={btn} title={hint("Redo", "redo")}>
          Redo
        </button>
        {lockChip("video", "V")}
        {lockChip("music", "A")}
        {lockChip("text", "T")}
        <span className="ml-2 shrink-0 whitespace-nowrap font-mono text-neutral-400">
          {fmtTime(playhead)} / {fmtTime(total)}
        </span>
        {beats.length > 0 && (
          <span className="shrink-0 rounded bg-amber-400/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300">
            {bpm > 0 ? `${bpm} BPM` : "beats"}
          </span>
        )}
        {markers.length > 0 && (
          <span className="shrink-0 rounded bg-fuchsia-400/15 px-1.5 py-0.5 text-[11px] font-semibold text-fuchsia-300">
            {markers.length} scenes
          </span>
        )}
        <button
          onClick={() => addBookmark(playhead)}
          className="shrink-0 rounded bg-neutral-800 px-1.5 py-0.5 text-[11px] text-neutral-300 hover:text-pink-300"
          title="Add a coloured bookmark at the playhead"
        >
          🔖 {bookmarks.length > 0 ? bookmarks.length : ""}
        </button>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button onClick={() => setPps((p) => Math.max(5, p / 1.3))} className={btn}>
            −
          </button>
          <button onClick={fitToWindow} className={btn} title="Fit whole timeline">
            Fit
          </button>
          <button onClick={() => setPps((p) => Math.min(400, p * 1.3))} className={btn}>
            +
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-x-auto overflow-y-auto">
        {timeline.length === 0 ? (
          <p className="p-4 text-sm text-neutral-500">
            Import first
          </p>
        ) : (
          <div
            ref={contentRef}
            className="relative min-h-full cursor-pointer"
            style={{ width: span * pps + 200, minWidth: "100%" }}
            onClick={(e) => {
              const rect = contentRef.current!.getBoundingClientRect();
              const t = (e.clientX - rect.left) / pps;
              const st = useEditorStore.getState();
              st.setPlaying(false);
              st.setPlayhead(Math.max(0, Math.min(t, total)));
            }}
          >
            <div
              onPointerDown={startScrub}
              className="relative h-8 cursor-col-resize touch-none border-b border-neutral-800 text-[10px] text-neutral-500 md:h-6"
            >
              {rangeIn !== null && rangeOut !== null && (
                <div
                  className="pointer-events-none absolute inset-y-0 border-x border-cyan-300/70 bg-cyan-400/15"
                  style={{
                    left: Math.min(rangeIn, rangeOut) * pps,
                    width: Math.abs(rangeOut - rangeIn) * pps,
                  }}
                  title="Export portion"
                />
              )}
              {rangeIn !== null && (
                <span
                  onPointerDown={(e) => startRangeEdge(e, "in")}
                  onDoubleClick={() => clearRange()}
                  title="In point — drag to move, double-click to clear"
                  className="absolute inset-y-0 z-10 -ml-1 w-2 cursor-ew-resize touch-none bg-cyan-300/80"
                  style={{ left: rangeIn * pps }}
                />
              )}
              {rangeOut !== null && (
                <span
                  onPointerDown={(e) => startRangeEdge(e, "out")}
                  onDoubleClick={() => clearRange()}
                  title="Out point — drag to move, double-click to clear"
                  className="absolute inset-y-0 z-10 -ml-1 w-2 cursor-ew-resize touch-none bg-cyan-300/80"
                  style={{ left: rangeOut * pps }}
                />
              )}
              {ticks.map((t) => (
                <span
                  key={t}
                  className="absolute top-1 border-l border-neutral-700 pl-1"
                  style={{ left: t * pps }}
                >
                  {t}s
                </span>
              ))}
              {beats.map((b) => (
                <span
                  key={`b${b}`}
                  className="pointer-events-none absolute bottom-0 h-2 w-px bg-amber-400/80"
                  style={{ left: b * pps }}
                />
              ))}
              {markers.map((m) => (
                <span
                  key={`m${m}`}
                  className="pointer-events-none absolute bottom-0 h-3 w-px bg-fuchsia-400"
                  style={{ left: m * pps }}
                />
              ))}
              {bookmarks.map((b) => (
                <button
                  key={b.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.altKey) removeBookmark(b.id);
                    else useEditorStore.getState().setPlayhead(b.t);
                  }}
                  title={`${b.label || "Bookmark"} · ${b.t.toFixed(2)}s (Alt-click to remove)`}
                  className="absolute bottom-0 z-20 h-3 w-1.5 -translate-x-1/2 rounded-sm"
                  style={{ left: b.t * pps, background: b.color }}
                />
              ))}
            </div>

            {adjustments.length > 0 && (
              <div className="relative mt-2" style={{ height: ROW_H }}>
                <div
                  className="absolute inset-y-0 left-0 w-24 border-r border-neutral-800 bg-neutral-900/50 text-[10px] text-neutral-500 flex items-center pointer-events-none"
                  title="Adjustment layer track"
                >
                  Adjustment layer
                </div>
                {adjustments.map((a) => {
                  const selected = selectedAdjustmentId === a.id;
                  return (
                    <div
                      key={a.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectAdjustment(selected ? null : a.id);
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      className={`absolute top-0 h-8 cursor-pointer overflow-hidden rounded border px-2 text-xs leading-7 ${
                        selected
                          ? "border-amber-400 bg-amber-900/40"
                          : "border-neutral-700 bg-neutral-800"
                      }`}
                      style={{
                        left: a.start * pps,
                        width: Math.max(40, a.duration * pps),
                        top: 0,
                      }}
                      title={`${a.enabled ? "Enabled" : "Disabled"} · ${fmtTime(a.start)} → ${fmtTime(a.start + a.duration)}`}
                      aria-label={`Adjustment layer ${a.name}`}
                    >
                      <span className="relative block truncate pr-2">
                        <span
                          className="mr-1 rounded bg-amber-500/40 px-1 text-[10px] text-amber-300"
                        >
                          A
                        </span>
                        {a.name}
                        {!a.enabled && " (disabled)"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {overlayRows > 0 && (
              <div
                className="relative mt-2"
                style={{ height: overlayRows * ROW_H }}
              >
                {overlays.map((o) => {
                  const asset = overlayAssets.find((a) => a.id === o.assetId);
                  const name = asset?.name ?? "Overlay";
                  const badge =
                    asset?.kind === "video"
                      ? o.fit && o.fit !== "natural"
                        ? "V2"
                        : "V"
                      : "I";
                  return (
                    <div
                      key={o.id}
                      onPointerDown={(e) => startOverlayDrag(e, o, "move")}
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute h-8 cursor-grab touch-none overflow-hidden rounded border px-2 text-xs leading-7 ${
                        selectedOverlayId === o.id
                          ? "border-fuchsia-300 bg-fuchsia-900/60"
                          : "border-neutral-700 bg-neutral-800"
                      }`}
                      style={{
                        left: o.start * pps,
                        width: o.duration * pps,
                        top: o.row * ROW_H,
                      }}
                    >
                      <span className="relative block truncate pr-2">
                        <span className="mr-1 rounded bg-black/40 px-1 text-[10px]">
                          {badge}
                        </span>
                        {name}
                      </span>
                      {o.keys?.map((k, i) => (
                        <span
                          key={i}
                          className="pointer-events-none absolute top-1 -translate-x-1/2 text-[10px] leading-none text-yellow-300"
                          style={{ left: k.t * pps }}
                        >
                          {"\u25C6"}
                        </span>
                      ))}
                      <div
                        onPointerDown={(e) => startOverlayDrag(e, o, "resize")}
                        className="absolute top-0 right-0 h-full w-3 cursor-ew-resize bg-fuchsia-300/60 md:w-2"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {(() => {
              const spans: {
                key: string;
                ids: string[];
                left: number;
                width: number;
                name?: string;
              }[] = [];
              let x = 0;
              for (const seg of timeline) {
                const w = segDur(seg) * pps;
                if (seg.groupId) {
                  const last = spans[spans.length - 1];
                  if (
                    last &&
                    last.key === seg.groupId &&
                    Math.abs(last.left + last.width - x) < 1.5
                  ) {
                    last.width += w;
                    last.ids.push(seg.id);
                  } else {
                    spans.push({
                      key: seg.groupId,
                      ids: [seg.id],
                      left: x,
                      width: w,
                      name: seg.groupName,
                    });
                  }
                }
                x += w;
              }
              if (spans.length === 0) return null;
              return (
                <div className="relative mt-1 h-4">
                  {spans.map((g) => (
                    <div
                      key={g.key}
                      className="absolute top-0 flex h-4 items-center rounded-sm border border-cyan-400/50 bg-cyan-500/20 text-[10px] leading-4 text-cyan-200"
                      style={{ left: g.left, width: Math.max(24, g.width) }}
                    >
                      <button
                        onClick={() => selectSegment(g.ids[0])}
                        className="min-w-0 flex-1 truncate px-1 text-left"
                        title="Compound clip — click to select the whole group"
                      >
                        {g.name?.trim() || `${g.ids.length} clips`}
                      </button>
                      {g.ids.length > 1 && (
                        <button
                          onClick={() =>
                            setFolded((f) => {
                              const next = { ...f };
                              if (next[g.key]) delete next[g.key];
                              else next[g.key] = true;
                              return next;
                            })
                          }
                          className="shrink-0 px-1 hover:text-white"
                          title={folded[g.key] ? "Unfold" : "Fold into one bar"}
                        >
                          {folded[g.key] ? "▸" : "▾"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className={`mt-3 flex h-16 ${locks.video ? "opacity-50" : ""}`}>
              {timeline.map((seg, index) => {
                const clip = clips.find((c) => c.id === seg.clipId);
                if (seg.groupId && folded[seg.groupId]) {
                  const runStart =
                    index === 0 || timeline[index - 1].groupId !== seg.groupId;
                  if (!runStart) return null;
                  const run = timeline.filter(
                    (x, i) => i >= index && x.groupId === seg.groupId
                  );
                  const totalW = run.reduce((a, x) => a + segDur(x) * pps, 0);
                  return (
                    <button
                      key={`fold-${seg.groupId}`}
                      onClick={() => selectSegment(run[0].id)}
                      className="relative h-full shrink-0 overflow-hidden rounded border border-cyan-400/60 bg-cyan-950/60 text-left"
                      style={{ width: Math.max(24, totalW) }}
                      title="Compound clip — click to open it again"
                    >
                      <span className="block truncate px-2 py-1 text-[11px] font-semibold text-cyan-200">
                        ▸ {seg.groupName?.trim() || `${run.length} clips`}
                      </span>
                      <span className="block truncate px-2 text-[10px] text-cyan-400/70">
                        {run.length} clips · folded
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setFolded((f) => {
                            const next = { ...f };
                            delete next[seg.groupId as string];
                            return next;
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.stopPropagation();
                            setFolded((f) => {
                              const next = { ...f };
                              delete next[seg.groupId as string];
                              return next;
                            });
                          }
                        }}
                        className="absolute right-1 top-1 z-20 rounded bg-black/50 px-1 text-[10px] text-cyan-200"
                      >
                        ▾
                      </span>
                    </button>
                  );
                }
                const selected =
                  seg.id === selectedId || selectedIds.includes(seg.id);
                const w = segDur(seg) * pps;
                return (
                  <div
                    key={seg.id}
                    onClick={(e) =>
                      selectSegment(
                        seg.id,
                        e.shiftKey || e.metaKey || e.ctrlKey
                      )
                    }
                    onContextMenu={(e) => {
                      e.preventDefault();
                      selectSegment(seg.id);
                      setMenu({ x: e.clientX, y: e.clientY, segId: seg.id });
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      setDropAt(index);
                    }}
                    onDragLeave={() => setDropAt(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData("text/plain");
                      if (id) moveSegment(id, index);
                      setDropAt(null);
                    }}
                    className={`relative h-full shrink-0 overflow-hidden rounded border text-xs ${
                      selected
                        ? "border-cyan-400 bg-cyan-900/60"
                        : "border-neutral-700 bg-neutral-800"
                    } ${dropAt === index ? "ring-2 ring-inset ring-amber-400" : ""}`}
                    style={{ width: w }}
                  >
                    {seg.volumeKeys && seg.volumeKeys.length > 0 && (
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-5 w-full opacity-80"
                      >
                        <path
                          d={curvePath(seg.volumeKeys, seg.volume ?? 1)}
                          fill="none"
                          stroke="#4ade80"
                          strokeWidth="1.5"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    )}
                    {(seg.audioLead ?? 0) > 0 && (
                      <span
                        className="pointer-events-none absolute bottom-0.5 left-0.5 z-20 rounded bg-cyan-500/80 px-0.5 text-[9px] leading-3 font-bold text-black"
                        title={`J cut — sound starts ${(seg.audioLead ?? 0).toFixed(2)}s early`}
                      >
                        J
                      </span>
                    )}
                    {(seg.audioTail ?? 0) > 0 && (
                      <span
                        className="pointer-events-none absolute bottom-0.5 right-4 z-20 rounded bg-cyan-500/80 px-0.5 text-[9px] leading-3 font-bold text-black"
                        title={`L cut — sound runs ${(seg.audioTail ?? 0).toFixed(2)}s late`}
                      >
                        L
                      </span>
                    )}
                    <span
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", seg.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onClick={(e) => e.stopPropagation()}
                      title="Drag to reorder this clip"
                      className="absolute top-0.5 right-0.5 z-30 cursor-grab rounded bg-black/50 px-1 text-[10px] leading-3 text-neutral-400 hover:text-neutral-100"
                    >
                      ⠿
                    </span>
                    {clip && (
                      <Waveform
                        url={clip.url}
                        width={w}
                        height={64}
                        color="#22d3ee"
                      />
                    )}
                    <div
                      onPointerDown={(e) => startTrim(e, seg, "start")}
                      onClick={(e) => e.stopPropagation()}
                      title="Trim · hold Alt to roll the edit point"
                      className="absolute top-0 left-0 z-20 h-full w-3 cursor-ew-resize touch-none bg-cyan-400/50 hover:bg-cyan-300 md:w-2"
                    />
                    <span className="relative block truncate px-3 py-1">
                      {clip?.name}
                      {seg.speedKeys ? (
                        <span className="ml-1 rounded bg-black/60 px-1 text-[10px] text-amber-300">
                          ramp
                        </span>
                      ) : (
                        seg.speed &&
                        seg.speed !== 1 && (
                          <span className="ml-1 rounded bg-black/60 px-1 text-[10px] text-cyan-300">
                            {seg.speed.toFixed(2)}x
                          </span>
                        )
                      )}
                    </span>
                    {seg.xf?.keys &&
                      seg.xf.keys.length <= 24 &&
                      seg.xf.keys.map((k, i) => (
                        <span
                          key={i}
                          className="pointer-events-none absolute bottom-1 -translate-x-1/2 text-[10px] leading-none text-yellow-300"
                          style={{ left: k.t * pps }}
                        >
                          {"\u25C6"}
                        </span>
                      ))}
                    {seg.transition && (
                      <span className="absolute bottom-1 left-3 z-10 rounded bg-black/60 px-1 text-[10px] text-cyan-300">
                        {seg.transition.type}
                      </span>
                    )}
                    <div
                      onPointerDown={(e) => startTrim(e, seg, "end")}
                      onClick={(e) => e.stopPropagation()}
                      title="Trim · hold Alt to roll the edit point"
                      className="absolute top-0 right-0 z-20 h-full w-3 cursor-ew-resize touch-none bg-cyan-400/50 hover:bg-cyan-300 md:w-2"
                    />
                  </div>
                );
              })}
            </div>

            <div className="relative mt-2 h-8">
              {texts.map((t) => (
                <div
                  key={t.id}
                  onPointerDown={(e) => startTextDrag(e, t, "move")}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute top-0 h-full cursor-grab touch-none overflow-hidden rounded border px-2 text-xs leading-7 ${
                    selectedTextId === t.id
                      ? "border-amber-300 bg-amber-900/60"
                      : "border-neutral-700 bg-neutral-800"
                  }`}
                  style={{ left: t.start * pps, width: t.duration * pps }}
                >
                  <span className="block truncate pr-2">
                    {t.karaoke ? "\u266A " : "T "}
                    {t.text}
                  </span>
                  <div
                    onPointerDown={(e) => startTextDrag(e, t, "resize")}
                    className="absolute top-0 right-0 h-full w-3 cursor-ew-resize bg-amber-300/60 md:w-2"
                  />
                </div>
              ))}
            </div>

            <div className="relative mt-2 mb-2 h-8">
              {audio.map((a) => {
                const clip = audioClips.find((c) => c.id === a.audioId);
                return (
                  <div
                    key={a.id}
                    onPointerDown={(e) => startAudioDrag(e, a, "move")}
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute top-0 h-full cursor-grab touch-none overflow-hidden rounded border px-2 text-xs leading-7 ${
                      selectedAudioId === a.id
                        ? "border-emerald-300 bg-emerald-900/60"
                        : "border-neutral-700 bg-neutral-800"
                    }`}
                    style={{ left: a.start * pps, width: a.duration * pps }}
                  >
                    {clip && (
                      <Waveform
                        url={clip.url}
                        width={a.duration * pps}
                        height={32}
                        color="#34d399"
                      />
                    )}
                    {a.volumeKeys && a.volumeKeys.length > 0 && (
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-5 w-full opacity-80"
                      >
                        <path
                          d={curvePath(a.volumeKeys, a.volume ?? 1)}
                          fill="none"
                          stroke="#facc15"
                          strokeWidth="1.5"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    )}
                    <span className="relative block truncate pr-2">
                      {clip?.name ?? "Audio"}
                    </span>
                    <div
                      onPointerDown={(e) => startAudioDrag(e, a, "resize")}
                      className="absolute top-0 right-0 h-full w-3 cursor-ew-resize bg-emerald-300/60 md:w-2"
                    />
                  </div>
                );
              })}
            </div>

            {snapAt !== null && (
              <div
                className="pointer-events-none absolute top-0 bottom-0 z-20 w-px bg-amber-300"
                style={{ left: snapAt * pps }}
              />
            )}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-cyan-400"
              style={{ left: playhead * pps }}
            />
          </div>
        )}
      </div>

      {menu && (
        <div
          className="fixed inset-0 z-[70]"
          onClick={() => setMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setMenu(null);
          }}
          role="presentation"
        >
          <div
            className="absolute w-44 overflow-hidden rounded border border-neutral-700 bg-neutral-950 text-xs shadow-xl"
            style={{
              left: Math.min(menu.x, (globalThis.innerWidth ?? 360) - 190),
              top: Math.min(menu.y, (globalThis.innerHeight ?? 400) - 200),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {[
              {
                label: "Split at playhead",
                run: () => useEditorStore.getState().splitAtPlayhead(),
              },
              {
                label: "Duplicate",
                run: () => useEditorStore.getState().duplicateSelected(),
              },
              {
                label: "Copy",
                run: () => useEditorStore.getState().copySelected(),
              },
              {
                label: "Add bookmark here",
                run: () => addBookmark(playhead),
              },
              {
                label: "Delete",
                danger: true,
                run: () => useEditorStore.getState().deleteSelected(),
              },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => {
                  setMenu(null);
                  try {
                    item.run();
                  } catch {
                    // not every project can run every action
                  }
                }}
                className={`block w-full px-3 py-1.5 text-left hover:bg-neutral-800 ${
                  item.danger ? "text-red-400" : "text-neutral-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
