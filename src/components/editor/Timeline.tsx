"use client";

import {
  useEffect,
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
import { fmtTime, segDur, totalDuration } from "../../lib/timeline";
import { startVoiceover, stopVoiceover } from "../../engine/voiceover";

const ROW_H = 36;

export default function Timeline() {
  const [pps, setPps] = useState(60);
  const contentRef = useRef<HTMLDivElement>(null);
  const recStartRef = useRef(0);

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
  const selectedTextId = useEditorStore((s) => s.selectedTextId);
  const selectedAudioId = useEditorStore((s) => s.selectedAudioId);
  const selectedOverlayId = useEditorStore((s) => s.selectedOverlayId);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const addText = useEditorStore((s) => s.addText);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const total = totalDuration(timeline);
  const span = Math.max(
    total,
    ...audio.map((a) => a.start + a.duration),
    ...overlays.map((o) => o.start + o.duration)
  );
  const overlayRows =
    overlays.length > 0 ? Math.max(...overlays.map((o) => o.row)) + 1 : 0;
  const step = pps >= 50 ? 1 : 5;
  const ticks = Array.from(
    { length: Math.floor(span / step) + 2 },
    (_, i) => i * step
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement | null;
      const tag = el?.tagName;
      if (tag === "TEXTAREA" || tag === "SELECT") return;
      if (tag === "INPUT" && el?.type !== "range") return;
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
      } else if (e.key === "t" || e.key === "T") {
        addText();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, splitAtPlayhead, deleteSelected, addText, undo, redo]);

  async function toggleRecord() {
    const st = useEditorStore.getState();
    if (!st.isRecording) {
      try {
        await startVoiceover();
      } catch {
        alert("Microphone access was denied. Please allow the microphone in your browser.");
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

  function drag(move: (ev: PointerEvent) => void) {
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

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
      useEditorStore
        .getState()
        .trimSegment(seg.id, edge, orig + dt * (seg.speed ?? 1));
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
        update(t.id, {
          start: Math.max(0, Math.min(t.start + dt, limit - t.duration)),
        });
      } else {
        update(t.id, {
          duration: Math.max(0.2, Math.min(t.duration + dt, limit - t.start)),
        });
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
      if (mode === "move") update(item.id, { start: item.start + dt });
      else update(item.id, { duration: item.duration + dt });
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
      if (mode === "move") update(item.id, { start: item.start + dt });
      else update(item.id, { duration: item.duration + dt });
    });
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
    "shrink-0 whitespace-nowrap rounded bg-neutral-800 px-3 py-1 hover:bg-neutral-700 disabled:opacity-40";
  const recBtn =
    "shrink-0 whitespace-nowrap rounded bg-red-600 px-3 py-1 text-white hover:bg-red-500";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 overflow-x-auto border-b border-neutral-800 px-3 py-2 text-sm">
        <button onClick={togglePlay} className={btn}>
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button onClick={splitAtPlayhead} className={btn}>
          Split (S)
        </button>
        <button onClick={addText} disabled={total === 0} className={btn}>
          + Text (T)
        </button>
        <button onClick={toggleRecord} className={isRecording ? recBtn : btn}>
          {isRecording ? "Stop rec" : "Voice"}
        </button>
        <button
          onClick={deleteSelected}
          disabled={
            !selectedId &&
            !selectedTextId &&
            !selectedAudioId &&
            !selectedOverlayId
          }
          className={btn}
        >
          Delete
        </button>
        <button onClick={undo} disabled={!canUndo} className={btn}>
          Undo
        </button>
        <button onClick={redo} disabled={!canRedo} className={btn}>
          Redo
        </button>
        <span className="ml-2 shrink-0 whitespace-nowrap font-mono text-neutral-400">
          {fmtTime(playhead)} / {fmtTime(total)}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button onClick={() => setPps((p) => Math.max(20, p - 20))} className={btn}>
            -
          </button>
          <button onClick={() => setPps((p) => Math.min(200, p + 20))} className={btn}>
            +
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-auto">
        {timeline.length === 0 ? (
          <p className="p-4 text-sm text-neutral-500">
            Import a video to start editing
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

            {overlayRows > 0 && (
              <div
                className="relative mt-2"
                style={{ height: overlayRows * ROW_H }}
              >
                {overlays.map((o) => {
                  const name =
                    overlayAssets.find((a) => a.id === o.assetId)?.name ??
                    "Overlay";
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
                      <span className="block truncate pr-2">I {name}</span>
                      {o.keys?.map((k, i) => (<span key={i} className="pointer-events-none absolute top-1 -translate-x-1/2 text-[10px] leading-none text-yellow-300" style={{ left: k.t * pps }}>{"\u25C6"}</span>))}
                      <div
                        onPointerDown={(e) => startOverlayDrag(e, o, "resize")}
                        className="absolute top-0 right-0 h-full w-3 cursor-ew-resize bg-fuchsia-300/60 md:w-2"
                      />
                    </div>
                  );
                })}
              </div>
            )}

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
                      className="absolute top-0 left-0 z-10 h-full w-3 cursor-ew-resize touch-none bg-cyan-400/50 hover:bg-cyan-300 md:w-2"
                    />
                    <span className="block truncate px-3 py-1">{clip?.name}</span>
                    {seg.xf?.keys && seg.xf.keys.length <= 24 && seg.xf.keys.map((k, i) => (<span key={i} className="pointer-events-none absolute bottom-1 -translate-x-1/2 text-[10px] leading-none text-yellow-300" style={{ left: k.t * pps }}>{"\u25C6"}</span>))}
                    {seg.transition && (<span className="absolute bottom-1 left-3 rounded bg-black/60 px-1 text-[10px] text-cyan-300">{seg.transition.type}</span>)}
                    <div
                      onPointerDown={(e) => startTrim(e, seg, "end")}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-0 right-0 z-10 h-full w-3 cursor-ew-resize touch-none bg-cyan-400/50 hover:bg-cyan-300 md:w-2"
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
                  <span className="block truncate pr-2">T {t.text}</span>
                  <div
                    onPointerDown={(e) => startTextDrag(e, t, "resize")}
                    className="absolute top-0 right-0 h-full w-3 cursor-ew-resize bg-amber-300/60 md:w-2"
                  />
                </div>
              ))}
            </div>

            <div className="relative mt-2 mb-2 h-8">
              {audio.map((a) => {
                const name =
                  audioClips.find((c) => c.id === a.audioId)?.name ?? "Audio";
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
                    <span className="block truncate pr-2">A {name}</span>
                    <div
                      onPointerDown={(e) => startAudioDrag(e, a, "resize")}
                      className="absolute top-0 right-0 h-full w-3 cursor-ew-resize bg-emerald-300/60 md:w-2"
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