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
import { contentDuration, fmtTime, segDur, totalDuration } from "../../lib/timeline";
import { snapPoints, applySnap, type SnapRef } from "../../lib/snap";
import { startVoiceover, stopVoiceover } from "../../engine/voiceover";
import { analyzeBeatsFromUrl } from "../../lib/beats";
import { isVoiceName } from "../../lib/audio";
import AiVoiceButton from "./AiVoiceButton";
import Waveform from "./Waveform";
import { sampleGainCurve } from "../../lib/gain";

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
  const magnet = useEditorStore((s) => s.magnet);
  const duck = useEditorStore((s) => s.duck);
  const master = useEditorStore((s) => s.master);
  const beatPoints = useEditorStore((s) => s.beatPoints);
  const beatSnap = useEditorStore((s) => s.beatSnap);
  const setBeatPoints = useEditorStore((s) => s.setBeatPoints);
  const setBeatSnap = useEditorStore((s) => s.setBeatSnap);
  const setMagnet = useEditorStore((s) => s.setMagnet);
  const setDuck = useEditorStore((s) => s.setDuck);
  const denoise = useEditorStore((s) => s.denoise);
  const setDenoise = useEditorStore((s) => s.setDenoise);
  const setMaster = useEditorStore((s) => s.setMaster);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const markers = useEditorStore((s) => s.markers);
  const addMarker = useEditorStore((s) => s.addMarker);
  const removeMarker = useEditorStore((s) => s.removeMarker);
  const inPoint = useEditorStore((s) => s.inPoint);
  const outPoint = useEditorStore((s) => s.outPoint);
  const setInPoint = useEditorStore((s) => s.setInPoint);
  const setOutPoint = useEditorStore((s) => s.setOutPoint);
  const clearInOut = useEditorStore((s) => s.clearInOut);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const addText = useEditorStore((s) => s.addText);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  // Project length = longest track (video, audio, overlays, captions).
  const total = contentDuration(timeline, audio, overlays, texts);
  const span = Math.max(total, 1);
  const overlayRows =
    overlays.length > 0 ? Math.max(...overlays.map((o) => o.row)) + 1 : 0;
  const [beatBusy, setBeatBusy] = useState(false);
  const [toast, setToast] = useState("");
  const flashToast = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(""), 3200);
  };
  const snapThresh = 10 / pps;
  const snapNow = (t: number, exclude?: SnapRef) =>
    magnet
      ? applySnap(
          t,
          snapPoints(
            { timeline, texts, audio, overlays, playhead, beats: beatSnap ? beatPoints : undefined },
            exclude
          ),
          snapThresh
        )
      : t;

  function zoomToFit() {
    const scroller = contentRef.current?.parentElement;
    const vw = scroller?.clientWidth ?? 800;
    const target = Math.floor((vw - 48) / Math.max(0.1, span));
    setPps(Math.min(200, Math.max(20, target)));
  }

  async function toggleBeats() {
    if (beatBusy) return;
    if (beatSnap) {
      setBeatSnap(false);
      return;
    }
    setBeatBusy(true);
    try {
      const st = useEditorStore.getState();
      const musicItem =
        st.audio.find((a) => {
          const name = st.audioClips.find((c) => c.id === a.audioId)?.name;
          return !isVoiceName(name);
        }) ?? st.audio[0];
      const src = musicItem
        ? st.audioClips.find((c) => c.id === musicItem.audioId)?.url
        : st.clips[0]?.url;
      if (!src) {
        flashToast("No audio to detect beats from");
        return;
      }
      const offset = musicItem ? musicItem.start : 0;
      const beats = (await analyzeBeatsFromUrl(src)).map((b) => b + offset);
      const totalDur = totalDuration(st.timeline);
      const filtered = beats.filter((b) => b > 0 && b < totalDur);
      if (filtered.length === 0) {
        flashToast("No strong beats found (try music with a steady kick)");
        return;
      }
      setBeatPoints(filtered);
      setBeatSnap(true);
      flashToast(`${filtered.length} beats detected — beat snap on`);
    } finally {
      setBeatBusy(false);
    }
  }

  function cutBeats() {
    const st = useEditorStore.getState();
    const totalDur = totalDuration(st.timeline);
    let times = st.beatPoints.filter((b) => b > 0 && b < totalDur);
    const selId = st.selectedSegmentId;
    if (selId) {
      // Smart scope: only beats inside the selected clip.
      let acc = 0;
      let scoped: number[] = [];
      for (const seg of st.timeline) {
        const d = segDur(seg);
        if (seg.id === selId) {
          scoped = times.filter((t) => t > acc + 0.05 && t < acc + d - 0.05);
          break;
        }
        acc += d;
      }
      times = scoped;
      if (times.length === 0) {
        flashToast("No beats inside the selected clip");
        return;
      }
      st.splitAtTimes(times);
      flashToast(`Split selected clip at ${times.length} beat(s)`);
      return;
    }
    st.splitAtTimes(times);
    flashToast(`Split timeline at ${times.length} beat positions`);
  }

  const step = pps >= 50 ? 1 : 5;
  const ticks = Array.from(
    { length: Math.floor(span / step) + 2 },
    (_, i) => i * step
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Never fire global shortcuts while a dialog is open.
      if (
        typeof document !== "undefined" &&
        document.querySelector('[role="dialog"]')
      )
        return;
      const el = e.target as HTMLInputElement | null;
      const tag = el?.tagName;
      if (tag === "TEXTAREA" || tag === "SELECT") return;
      // Let range/slider inputs handle arrow keys natively.
      if (tag === "INPUT") return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key === "z" || e.key === "Z")) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && (e.key === "y" || e.key === "Y")) {
        e.preventDefault();
        redo();
      } else if (mod && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        duplicateSelected();
      } else if (mod) {
        return;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const stepSize = e.shiftKey ? 1 : 1 / 30;
        const st = useEditorStore.getState();
        st.setPlaying(false);
        st.setPlayhead(
          Math.max(0, Math.min(total, st.playhead + dir * stepSize))
        );
      } else if (e.key === "Home") {
        const st = useEditorStore.getState();
        st.setPlaying(false);
        st.setPlayhead(0);
      } else if (e.key === "End") {
        const st = useEditorStore.getState();
        st.setPlaying(false);
        st.setPlayhead(total);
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
      } else if (e.key === "m" || e.key === "M") {
        addMarker();
      } else if (e.key === "i" || e.key === "I") {
        setInPoint();
      } else if (e.key === "o" || e.key === "O") {
        setOutPoint();
      } else if (e.key === "j" || e.key === "J") {
        const st = useEditorStore.getState();
        const cur = st.isPlaying ? st.playRate : 0;
        const next = cur >= 0 ? -1 : Math.max(-8, cur * 2);
        st.setPlayRate(next);
        st.setPlaying(true);
      } else if (e.key === "l" || e.key === "L") {
        const st = useEditorStore.getState();
        const cur = st.isPlaying ? st.playRate : 0;
        const next = cur <= 0 ? 1 : Math.min(8, cur * 2);
        st.setPlayRate(next);
        st.setPlaying(true);
      } else if (e.key === "k" || e.key === "K") {
        useEditorStore.getState().setPlaying(false);
      } else if (e.key === "f" || e.key === "F") {
        const el = document.getElementById("preview-stage");
        if (el) {
          if (document.fullscreenElement) void document.exitFullscreen();
          else void el.requestFullscreen?.().catch(() => {});
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, splitAtPlayhead, deleteSelected, addText, undo, redo, duplicateSelected, total, addMarker, setInPoint, setOutPoint]);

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
      const raw = orig + dt * (seg.speed ?? 1);
      const value = snapNow(raw, { kind: "segment", id: seg.id });
      useEditorStore.getState().trimSegment(seg.id, edge, value);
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
    const stl = useEditorStore.getState();
    const limit = contentDuration(stl.timeline, stl.audio, stl.overlays, stl.texts);
    drag((ev) => {
      const dt = (ev.clientX - startX) / pps;
      const update = useEditorStore.getState().updateText;
      if (mode === "move") {
        const start = snapNow(Math.max(0, t.start + dt), {
          kind: "text",
          id: t.id,
        });
        update(t.id, { start: Math.max(0, Math.min(start, limit - t.duration)) });
      } else {
        const end = snapNow(t.start + t.duration + dt, {
          kind: "text",
          id: t.id,
        });
        update(t.id, {
          duration: Math.max(0.2, Math.min(end - t.start, limit - t.start)),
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
      if (mode === "move") {
        const start = snapNow(Math.max(0, item.start + dt), {
          kind: "audio",
          id: item.id,
        });
        update(item.id, { start: Math.max(0, start) });
      } else {
        const end = snapNow(item.start + item.duration + dt, {
          kind: "audio",
          id: item.id,
        });
        update(item.id, { duration: Math.max(0.2, end - item.start) });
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
        const start = snapNow(Math.max(0, item.start + dt), {
          kind: "overlay",
          id: item.id,
        });
        update(item.id, { start: Math.max(0, start) });
      } else {
        const end = snapNow(item.start + item.duration + dt, {
          kind: "overlay",
          id: item.id,
        });
        update(item.id, { duration: Math.max(0.2, end - item.start) });
      }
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
      const raw = (clientX - rect.left) / pps;
      const t = snapNow(raw, { kind: "playhead", id: "" });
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
    <div className="relative flex h-full flex-col">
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
        <div className="relative">
          <AiVoiceButton />
        </div>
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
        <button
          onClick={duplicateSelected}
          className={btn}
          title="Duplicate selected clip (Ctrl/Cmd+D)"
        >
          Duplicate
        </button>
        <button
          onClick={() => setMagnet(!magnet)}
          className={`${btn} ${magnet ? "bg-emerald-700 text-white" : ""}`}
          title={magnet ? "Snapping on — click to turn off" : "Snapping off — click to turn on"}
          aria-pressed={magnet}
        >
          Magnet
        </button>
        <button
          onClick={() => setDuck(!duck)}
          className={`${btn} ${duck ? "bg-emerald-700 text-white" : ""}`}
          title="Auto-duck: lower background music under voiceover"
          aria-pressed={duck}
        >
          Duck
        </button>
        <button
          onClick={() => setDenoise(!denoise)}
          className={`${btn} ${denoise ? "bg-emerald-700 text-white" : ""}`}
          title="Denoise voiceovers at export time (spectral subtraction, on-device)"
          aria-pressed={denoise}
        >
          Denoise
        </button>
        <button
          onClick={toggleBeats}
          disabled={beatBusy}
          className={`${btn} ${beatSnap ? "bg-emerald-700 text-white" : ""} disabled:opacity-60`}
          title="Detect beats in your music — snap cuts to the rhythm"
          aria-pressed={beatSnap}
        >
          {beatBusy ? "Beats…" : "Beats"}
        </button>
        {beatPoints.length > 0 && (
          <button
            onClick={cutBeats}
            className={btn}
            title="Split at the detected beats — if a clip is selected, only it is cut (single undo step)"
          >
            Cut on beat
          </button>
        )}
        <button onClick={() => addMarker()} className={btn} title="Add marker at playhead (M)">
          + Marker{markers.length > 0 ? ` (${markers.length})` : ""}
        </button>
        <button
          onClick={setInPoint}
          className={`${btn} ${inPoint !== null ? "bg-cyan-700 text-white" : ""}`}
          title="Set export in-point (I)"
        >
          [ In
        </button>
        <button
          onClick={setOutPoint}
          className={`${btn} ${outPoint !== null ? "bg-cyan-700 text-white" : ""}`}
          title="Set export out-point (O)"
        >
          Out ]
        </button>
        {(inPoint !== null || outPoint !== null) && (
          <button onClick={clearInOut} className={btn} title="Clear export range">
            Clear IO
          </button>
        )}
        <label
          className="flex shrink-0 items-center gap-1 text-xs text-neutral-400"
          title="Master volume"
        >
          Vol
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(master * 100)}
            onChange={(e) => setMaster(Number(e.target.value) / 100)}
            className="h-1.5 w-16 accent-emerald-500"
            aria-label="Master volume"
          />
        </label>
        <span className="ml-2 shrink-0 whitespace-nowrap font-mono text-neutral-400">
          {fmtTime(playhead)} / {fmtTime(total)}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button onClick={() => setPps((p) => Math.max(20, p - 20))} className={btn}>
            -
          </button>
          <button
            onClick={zoomToFit}
            className={btn}
            title="Zoom to fit the whole timeline"
          >
            Fit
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
              const raw = (e.clientX - rect.left) / pps;
              const t = snapNow(raw, { kind: "playhead", id: "" });
              const st = useEditorStore.getState();
              st.setPlaying(false);
              st.setPlayhead(Math.max(0, Math.min(t, total)));
            }}
          >
            <div
              onPointerDown={startScrub}
              className="relative h-8 cursor-col-resize touch-none border-b border-neutral-800 text-[10px] text-neutral-500 md:h-6"
            >
              <div className="pointer-events-none sticky left-0 z-20 flex h-full w-12 items-center border-r border-neutral-800 bg-neutral-950/95 pl-2 font-mono text-[9px] uppercase text-neutral-500">
                Trk
              </div>
              {inPoint !== null && (
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 bg-black/60"
                  style={{ width: inPoint * pps }}
                />
              )}
              {outPoint !== null && (
                <div
                  className="pointer-events-none absolute inset-y-0 bg-black/60"
                  style={{ left: outPoint * pps, right: 0 }}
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
              {beatPoints.map((b, i) => (
                <span
                  key={`beat-${i}`}
                  className="pointer-events-none absolute bottom-0.5 h-2 w-1.5 -translate-x-1/2 rounded-full bg-emerald-400"
                  style={{ left: b * pps }}
                  title={`beat ${b.toFixed(2)}s`}
                />
              ))}
              {markers.map((m) => (
                <button
                  key={m.id}
                  className="absolute bottom-0 z-10 h-3 w-3 -translate-x-1/2 rotate-45 cursor-pointer rounded-[2px] bg-amber-400 ring-1 ring-amber-200 hover:bg-amber-300"
                  style={{ left: m.t * pps }}
                  title={`${m.label} @ ${fmtTime(m.t)} — click to jump · Alt+click to delete`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.altKey) {
                      removeMarker(m.id);
                      return;
                    }
                    const st = useEditorStore.getState();
                    st.setPlaying(false);
                    st.setPlayhead(Math.max(0, Math.min(m.t, total)));
                  }}
                  aria-label={`Marker ${m.label}`}
                />
              ))}
            </div>

            {overlayRows > 0 && (
              <div
                className="relative mt-2"
                style={{ height: overlayRows * ROW_H }}
              >
                <div className="pointer-events-none sticky left-0 z-20 h-full w-12 border-r border-neutral-800 bg-neutral-950/95">
                  {Array.from({ length: overlayRows }, (_, r) => (
                    <span
                      key={r}
                      className="absolute left-2 font-mono text-[10px] font-semibold text-violet-300"
                      style={{ top: r * ROW_H + ROW_H / 2 - 7 }}
                    >
                      V{r + 2}
                    </span>
                  ))}
                </div>
                {overlays.map((o) => {
                  const isAdj = !!o.fx;
                  const name = isAdj
                    ? "Adjustment layer"
                    : overlayAssets.find((a) => a.id === o.assetId)?.name ??
                      "Overlay";
                  return (
                    <div
                      key={o.id}
                      onPointerDown={(e) => startOverlayDrag(e, o, "move")}
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute h-8 cursor-grab touch-none overflow-hidden rounded border px-2 text-xs leading-7 ${
                        selectedOverlayId === o.id
                          ? isAdj
                            ? "border-violet-300 bg-violet-900/60"
                            : "border-fuchsia-300 bg-fuchsia-900/60"
                          : isAdj
                            ? "border-violet-800 bg-violet-950/60"
                            : "border-neutral-700 bg-neutral-800"
                      }`}
                      style={{
                        left: o.start * pps,
                        width: o.duration * pps,
                        top: o.row * ROW_H,
                      }}
                    >
                      <span className="block truncate pr-2">
                        {isAdj ? "◈ " : "I "}
                        {name}
                      </span>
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
              <div className="sticky left-0 z-20 flex h-full w-12 shrink-0 items-center border-r border-neutral-800 bg-neutral-950/95 pl-2 font-mono text-[10px] font-semibold text-cyan-300">
                V1
              </div>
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
              <div className="pointer-events-none sticky left-0 z-20 h-full w-12 border-r border-neutral-800 bg-neutral-950/95 pl-2 font-mono text-[10px] font-semibold leading-8 text-amber-300">
                TX
              </div>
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

            <div className="relative mt-2 mb-2 h-10">
              <div className="pointer-events-none sticky left-0 z-20 h-full w-12 border-r border-neutral-800 bg-neutral-950/95 pl-2 font-mono text-[10px] font-semibold leading-10 text-emerald-300">
                A1
              </div>
              {audio.map((a) => {
                const clip = audioClips.find((c) => c.id === a.audioId);
                const name = clip?.name ?? "Audio";
                const clipDur =
                  clip?.duration && clip.duration > 0
                    ? clip.duration
                    : Math.max(a.offset + a.duration, a.duration);
                return (
                  <div
                    key={a.id}
                    onPointerDown={(e) => startAudioDrag(e, a, "move")}
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute top-0 h-full cursor-grab touch-none overflow-hidden rounded border px-2 text-xs ${
                      selectedAudioId === a.id
                        ? "border-emerald-300 bg-emerald-900/60"
                        : "border-neutral-700 bg-neutral-800"
                    }`}
                    style={{ left: a.start * pps, width: a.duration * pps }}
                  >
                    {clip && (
                      <Waveform
                        url={clip.url}
                        offset={a.offset}
                        duration={a.duration}
                        clipDuration={clipDur}
                        pps={pps}
                      />
                    )}
                    {a.volumeKeys && a.volumeKeys.length > 0 && (
                      <svg
                        className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <polyline
                          points={sampleGainCurve(a.volumeKeys, a.duration, 48)
                            .map(
                              (pt) =>
                                `${((pt.t / Math.max(0.001, a.duration)) * 100).toFixed(2)},${(
                                  100 -
                                  (Math.min(1.5, pt.gain) / 1.5) * 100
                                ).toFixed(2)}`
                            )
                            .join(" ")}
                          fill="none"
                          stroke="#34d399"
                          strokeWidth={1.6}
                          strokeOpacity={0.95}
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    )}
                    <span className="pointer-events-none relative z-[1] block truncate pr-2 leading-9 text-emerald-100/80">
                      A {name}
                    </span>
                    <div
                      onPointerDown={(e) => startAudioDrag(e, a, "resize")}
                      className="absolute top-0 right-0 z-[2] h-full w-3 cursor-ew-resize bg-emerald-300/60 md:w-2"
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
          {toast && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 z-30 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}