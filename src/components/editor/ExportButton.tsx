"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { exportAudioOnly, exportAudioStems } from "../../engine/audioExport";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { bitrateFor, exportFileName, QUALITIES, type QualityId } from "../../lib/exportQuality";
import { EXPORT_PRESETS } from "../../lib/exportPresets";
import { useUiStore } from "../../store/uiStore";
import { totalDuration } from "../../lib/timeline";
import { markedRange, useExportStore } from "../../store/exportStore";
import { offlineAudio, offlineClips } from "../../lib/relink";
import { SIZE_CHIPS, planForSize } from "../../lib/exportSize";
import { resolveRatio } from "../../lib/aspect";
import { LOUDNESS_PRESETS } from "../../lib/loudnessPresets";
import { segmentsToEdl } from "../../lib/edl";
import AdSlot from "../ads/AdSlot";
import { Input, CanvasSink, UrlSource, ALL_FORMATS } from "mediabunny";

/** TS 5.9's lib.dom has FileSystem* types but not `window.showSaveFilePicker`. */
declare global {
  interface Window {
    showSaveFilePicker?: (
      options?: {
        suggestedName?: string;
        types?: Array<{
          accept: Record<string, string[]>;
          description?: string;
        }>;
      }
    ) => Promise<FileSystemFileHandle>;
  }
}

/** "45s" / "2m 05s" for the export elapsed/remaining labels. */
function fmtDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, "0")}s`;
}

const RESOLUTIONS = [
  { value: 480, label: "480p · draft" },
  { value: 720, label: "720p · crisp" },
  { value: 1080, label: "1080p HD" },
  { value: 1440, label: "2K" },
  { value: 2160, label: "4K" },
];

/** H.264 level that covers each short side, for the encoder support check. */
const AVC_CODEC: Record<number, string> = {
  480: "avc1.640028",
  720: "avc1.640028",
  1080: "avc1.640028",
  1440: "avc1.640032",
  2160: "avc1.640034",
};

/** Output size for a short side at a given aspect ratio (mirrors the exporter). */
function dimsFor(shortSide: number, ratio: number) {
  let W: number;
  let H: number;
  if (ratio >= 1) {
    H = shortSide;
    W = H * ratio;
  } else {
    W = shortSide;
    H = W / ratio;
  }
  return {
    W: Math.max(2, Math.round(W / 2) * 2),
    H: Math.max(2, Math.round(H / 2) * 2),
  };
}

export default function ExportButton() {
  const notify = useUiStore((s) => s.notify);
  const [open, setOpen] = useState(false);
  const [shortSide, setShortSide] = useState(1080);
  const [fps, setFps] = useState(30);
  const [format, setFormat] = useState<"mp4" | "webm" | "gif">("mp4");
  const [quality, setQuality] = useState<QualityId>("high");
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioMsg, setAudioMsg] = useState("");
  const startExport = useExportStore((s) => s.start);
  const cancelExport = useExportStore((s) => s.cancel);
  const togglePause = useExportStore((s) => s.togglePause);
  const busy = useExportStore((s) => s.running);
  const progress = useExportStore((s) => s.progress);
  const phase = useExportStore((s) => s.phase);
  const [elapsedSec, setElapsedSec] = useState(0);
  useEffect(() => {
    if (!busy) return;
    const startedAt = Date.now();
    const iv = setInterval(
      () => setElapsedSec(Math.floor((Date.now() - startedAt) / 1000)),
      500,
    );
    return () => clearInterval(iv);
  }, [busy]);
  const progressPct = Math.round(progress * 100);
  const etaSec =
    busy && progress > 0.03 && progress < 1 && elapsedSec >= 2
      ? Math.round((elapsedSec * (1 - progress)) / progress)
      : null;
  const error = useExportStore((s) => s.error);
  const warning = useExportStore((s) => s.warning);
  const paused = useExportStore((s) => s.paused);
  const resultUrl = useExportStore((s) => s.url);
  const fastPathUsed = useExportStore((s) => s.fastPathUsed);
  const fastPathTotal = useExportStore((s) => s.fastPathTotal);
  const fastPathFellBack = useExportStore((s) => s.fastPathFellBack);

  /** Experimental fast-path toggle, persisted in localStorage (default off). */
  const [useFastPath, setUseFastPath] = useState(() => {
    try {
      return localStorage.getItem("cutroom.fastPathExport") === "true";
    } catch {
      return false;
    }
  });

  // Persist the toggle whenever it changes (never throws).
  useEffect(() => {
    try {
      localStorage.setItem("cutroom.fastPathExport", String(useFastPath));
    } catch {}
  }, [useFastPath]);

  /** Dev compare button is only shown with ?dev=1 in the URL. */
  const isDev = typeof window !== "undefined" && window.location.search.includes("dev=1");

  const [compareResult, setCompareResult] = useState<string | null>(null);
  const setAspect = useProjectStore((s) => s.setAspect);
  const aspect = useProjectStore((s) => s.aspect);
  const normalizeAudio = useProjectStore((s) => s.normalizeAudio);
  const targetLufs = useProjectStore((s) => s.targetLufs);
  const setNormalizeAudio = useProjectStore((s) => s.setNormalizeAudio);
  const setTargetLufs = useProjectStore((s) => s.setTargetLufs);
  const denoise = useProjectStore((s) => s.denoise);
  const setDenoise = useProjectStore((s) => s.setDenoise);
  const timeline = useEditorStore((s) => s.timeline);
  const hasTimeline = timeline.length > 0;
  const playhead = useEditorStore((s) => s.playhead);
  const rangeIn = useExportStore((s) => s.rangeIn);
  const rangeOut = useExportStore((s) => s.rangeOut);
  const markIn = useExportStore((s) => s.markIn);
  const markOut = useExportStore((s) => s.markOut);
  const clearRange = useExportStore((s) => s.clearRange);
  const [sizeCap, setSizeCap] = useState<number | null>(null);
  // Holds the writable-stream writer while a file-streamed export runs so
  // Cancel can abort it (and any partial file) immediately.
  const writerRef = useRef<WritableStreamDefaultWriter<Uint8Array> | null>(null);
  const firstClip = useEditorStore((s) => s.clips[0] ?? null);
  const ratio = resolveRatio(aspect, firstClip);

  // Which resolutions this device's encoder can actually produce. Anything
  // unsupported is disabled in the picker instead of failing at export time.
  const [supported, setSupported] = useState<Record<number, boolean>>({});
  useEffect(() => {
    let alive = true;
    if (typeof VideoEncoder === "undefined") return;
    (async () => {
      const next: Record<number, boolean> = {};
      for (const r of RESOLUTIONS) {
        const { W, H } = dimsFor(r.value, ratio);
        try {
          const res = await VideoEncoder.isConfigSupported({
            codec: AVC_CODEC[r.value] ?? "avc1.640028",
            width: W,
            height: H,
            bitrate: 12_000_000,
            framerate: 30,
          });
          next[r.value] = res.supported === true;
        } catch {
          next[r.value] = true;
        }
      }
      if (alive) setSupported(next);
    })();
    return () => {
      alive = false;
    };
  }, [ratio]);

  const duration = totalDuration(timeline);
  // A size cap works the bitrate back from the length; otherwise quality rules.
  const capPlan = useMemo(
    () =>
      sizeCap === null
        ? null
        : planForSize({ sizeMb: sizeCap, duration, fps, shortSide, ratio }),
    [sizeCap, duration, fps, shortSide, ratio]
  );
  const bitrate = capPlan ? capPlan.videoBitrate : bitrateFor(shortSide, fps, quality);
  const sizeMb = useMemo(
    () => (bitrate * Math.max(1, duration)) / 8 / 1_000_000,
    [bitrate, duration]
  );

  function pickResolution(v: number) {
    setShortSide(v);
  }

  const fileName = exportFileName(shortSide, format);

  /** Lost media cannot be rendered: ask for the relink instead of black frames. */
  function lostMedia(): string[] {
    const st = useEditorStore.getState();
    return [...offlineClips(st.timeline, st.clips), ...offlineAudio(st.audio, st.audioClips)];
  }

  function warnLost(lost: string[]) {
    notify(`${lost.length} file${lost.length === 1 ? " is" : "s are"} offline — relink with 🔗 in Project check (${lost[0]}).`);
  }

  async function start() {
    const lost = lostMedia();
    if (lost.length) {
      warnLost(lost);
      return;
    }
    if (capPlan && !capPlan.ok) {
      notify(`${sizeCap} MB cannot hold this length at this size — try ${capPlan.suggestShortSide ?? 480}p or a shorter range.`);
      return;
    }

    // Stream long exports straight to a user-picked file so they never fill RAM.
    // GIF export does not support streaming, so it keeps the Blob path.
    let outputStream: WritableStream<Uint8Array> | undefined;
    const longExport = duration > 15 * 60; // more than 15 minutes
    if (format !== "gif" && typeof window.showSaveFilePicker !== "undefined") {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: fileName,
          types: [
            {
              accept: {
                "video/mp4": [".mp4"],
                "video/webm": [".webm"],
              },
            },
          ],
        });
        const writable = await handle.createWritable();
        writerRef.current = writable.getWriter();
        outputStream = writable;
        notify("Streaming the export to your file…");
      } catch {
        // User cancelled the picker or the API is unavailable: fall back to a Blob download.
        writerRef.current = null;
      }
    }

    if (longExport && !outputStream) {
      notify("Exports over 15 minutes are held in memory — save straight to a file instead.");
    }

    startExport({
      shortSide,
      fps,
      format,
      bitrate,
      fileName,
      range: markedRange(useExportStore.getState()),
      outputStream,
      useSequentialDecode: useFastPath,
    });
  }

  /** Dev-only: render 4 frames via sequential decode and via the seek path,
   *  then show the max pixel difference on screen. */
  async function runDevCompare() {
    if (!isDev) return;
    const firstClip = useEditorStore.getState().clips[0];
    if (!firstClip) {
      setCompareResult("No clip to compare.");
      return;
    }
    setCompareResult("Comparing…");
    try {
      const mbInput = new Input({
        formats: ALL_FORMATS,
        source: new UrlSource(firstClip.url),
      });
      const track = await mbInput.getPrimaryVideoTrack();
      if (!track) {
        mbInput.dispose();
        setCompareResult("No video track.");
        return;
      }
      const sink = new CanvasSink(track);
      const iter = sink.canvases(0);
      const duration = Math.min(5, totalDuration(useEditorStore.getState().timeline));
      const timestamps = [0, duration / 3, (2 * duration) / 3, Math.max(0, duration - 0.01)];
      let maxDiff = 0;
      let peek: Awaited<ReturnType<typeof iter.next>>["value"] | null = null;
      async function frameAtOrBefore(t: number): Promise<HTMLCanvasElement | OffscreenCanvas | null> {
        while (peek === null && iter) {
          const r = await iter.next();
          if (r.done) { iter.return?.(); break; }
          peek = r.value;
        }
        let latest: typeof peek = null;
        while (peek && peek.timestamp <= t + 1e-4) {
          latest = peek;
          peek = null;
          if (iter) {
            const r = await iter.next();
            if (!r.done) peek = r.value;
          }
        }
        return latest?.canvas ?? null;
      }
      for (const t of timestamps) {
        const seq = await frameAtOrBefore(t);
        const wrapped = await sink.getCanvas(t);
        if (!seq || !wrapped) continue;
        const W = Math.max(seq.width, wrapped.canvas.width);
        const H = Math.max(seq.height, wrapped.canvas.height);
        const da = document.createElement("canvas");
        da.width = W; da.height = H;
        const db = document.createElement("canvas");
        db.width = W; db.height = H;
        da.getContext("2d")!.drawImage(seq, 0, 0, W, H);
        db.getContext("2d")!.drawImage(wrapped.canvas, 0, 0, W, H);
        const daData = da.getContext("2d")!.getImageData(0, 0, W, H)!;
        const dbData = db.getContext("2d")!.getImageData(0, 0, W, H)!;
        let frameMax = 0;
        const len = daData.data.length;
        for (let i = 0; i < len; i += 4) {
          const d = Math.abs(daData.data[i] - dbData.data[i]) +
            Math.abs(daData.data[i + 1] - dbData.data[i + 1]) +
            Math.abs(daData.data[i + 2] - dbData.data[i + 2]);
          if (d > frameMax) frameMax = d;
        }
        if (frameMax > maxDiff) maxDiff = frameMax;
      }
      iter.return?.();
      mbInput.dispose();
      setCompareResult(`Max pixel difference across 4 frames: ${maxDiff.toFixed(1)}`);
    } catch (e) {
      setCompareResult(`Compare failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  function handleCancel() {
    // Abort the file stream so a cancelled export leaves no partial file.
    if (writerRef.current) {
      writerRef.current.abort().catch(() => undefined);
      writerRef.current = null;
    }
    cancelExport();
  }

  async function exportStems() {
    const lost = lostMedia();
    if (lost.length) {
      warnLost(lost);
      return;
    }
    setAudioBusy(true);
    setAudioMsg("");
    useEditorStore.getState().setPlaying(false);
    try {
      const stems = await exportAudioStems(
        (phase) => setAudioMsg(phase),
        markedRange(useExportStore.getState())
      );
      if (!stems.length) throw new Error("There is nothing to split into stems yet.");
      for (const stem of stems) {
        const url = URL.createObjectURL(stem.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `cutroom-${stem.name}.${stem.ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
      setAudioMsg(
        `Saved ${stems.map((s) => `${s.name}.${s.ext}`).join(" + ")} on this device.`
      );
    } catch (e) {
      setAudioMsg(e instanceof Error ? e.message : "Stem export failed.");
    } finally {
      setAudioBusy(false);
    }
  }

  async function exportAudio() {
    const lost = lostMedia();
    if (lost.length) {
      warnLost(lost);
      return;
    }
    setAudioBusy(true);
    setAudioMsg("");
    useEditorStore.getState().setPlaying(false);
    try {
      const res = await exportAudioOnly(
        (phase) => setAudioMsg(phase),
        markedRange(useExportStore.getState())
      );
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cutroom-audio.${res.ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setAudioMsg(`Saved as .${res.ext} (${(res.blob.size / 1_000_000).toFixed(1)} MB)`);
    } catch (e) {
      setAudioMsg(e instanceof Error ? e.message : "Audio export failed.");
    } finally {
      setAudioBusy(false);
    }
  }

  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm";
  const label = "mb-1 text-neutral-500";

  return (
    <>
      <button
        data-tour="export"
        onClick={() => setOpen(true)}
        className="rounded bg-cyan-400 px-3 py-1.5 text-sm font-semibold text-black hover:bg-cyan-300 md:px-4"
      >
        Export
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[92dvh] w-full max-w-sm space-y-4 overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100">
            <h2 className="text-base font-semibold">Export video</h2>

            {!hasTimeline ? (
              <p className="text-neutral-400">
                Import a video and edit it first.
              </p>
            ) : (
              <>
                <div>
                  <p className={label}>Platform preset</p>
                  <div className="flex flex-wrap gap-1">
                    {EXPORT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        disabled={busy}
                        onClick={() => {
                          setAspect(p.aspect);
                          setFps(p.fps);
                          pickResolution(p.shortSide);
                        }}
                        className={`rounded px-2 py-1 text-[11px] disabled:opacity-50 ${
                          aspect === p.aspect && shortSide === p.shortSide
                            ? "bg-cyan-400 font-semibold text-black"
                            : "bg-white/[0.06] hover:bg-white/[0.1]"
                        }`}
                        title={`${p.aspect} · ${p.shortSide}px · ${p.fps} fps`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <p className="mb-2 mt-1 text-[10px] leading-snug text-neutral-500">
                    Frame shape, size and frame rate in one click.
                  </p>
                </div>
                <div>
                  <p className={label}>Resolution</p>
                  <select
                    disabled={busy}
                    value={shortSide}
                    onChange={(e) => pickResolution(Number(e.target.value))}
                    className={field}
                  >
                    {RESOLUTIONS.map((r) => {
                      const ok = supported[r.value] !== false;
                      return (
                        <option
                          key={r.value}
                          value={r.value}
                          disabled={!ok}
                          title={
                            ok
                              ? undefined
                              : "This device's encoder cannot do this size — try a smaller one."
                          }
                        >
                          {r.label}
                          {ok ? "" : " (not supported)"}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className={label}>Frame rate</p>
                    <select
                      disabled={busy}
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                      className={field}
                    >
                      <option value={24}>24 fps</option>
                      <option value={30}>30 fps</option>
                      <option value={60}>60 fps</option>
                    </select>
                  </div>
                  <div>
                    <p className={label}>Format</p>
                    <select
                      disabled={busy}
                      value={format}
                      onChange={(e) =>
                        setFormat(e.target.value as "mp4" | "webm")
                      }
                      className={field}
                    >
                      <option value="mp4">MP4 · H.264</option>
                      <option value="webm">WebM · VP9</option>
                      <option value="gif">GIF · animated (no audio)</option>
                    </select>
                    <button
                      disabled={busy}
                      onClick={() => {
                        const st = useEditorStore.getState();
                        const byId = new Map(st.clips.map((c) => [c.id, c]));
                        const text = segmentsToEdl(st.timeline, byId, fps, "Cutroom export");
                        const url = URL.createObjectURL(
                          new Blob([text], { type: "text/plain" }),
                        );
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "cutroom-edl.edl";
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(url), 10000);
                      }}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg bg-white/[0.06] px-2 py-1.5 text-xs hover:bg-white/[0.1] disabled:opacity-50"
                      title="Edit decision list — rebuild this cut in Premiere, DaVinci Resolve or Final Cut"
                    >
                      Download EDL
                    </button>
                  </div>
                </div>
                <div>
                  <p className={label}>Quality</p>
                  <div className="grid grid-cols-4 gap-1">
                    {QUALITIES.map((x) => (
                      <button
                        key={x.id}
                        disabled={busy}
                        onClick={() => setQuality(x.id)}
                        className={`rounded px-1 py-1.5 text-xs ${
                          quality === x.id
                            ? "bg-cyan-400 font-semibold text-black"
                            : "bg-white/[0.06] hover:bg-white/[0.1]"
                        }`}
                      >
                        {x.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    ~{(bitrate / 1_000_000).toFixed(1)} Mbps · about{" "}
                    {sizeMb < 1 ? "<1" : Math.round(sizeMb)} MB for{" "}
                    {duration.toFixed(0)}s. No watermark, no signup.
                  </p>
                </div>

                <div>
                  <p className={label}>Target size</p>
                  <div className="flex flex-wrap gap-1">
                    <button
                      disabled={busy}
                      onClick={() => setSizeCap(null)}
                      className={`rounded px-2 py-1 text-[11px] disabled:opacity-50 ${
                        sizeCap === null
                          ? "bg-cyan-400 font-semibold text-black"
                          : "bg-white/[0.06] hover:bg-white/[0.1]"
                      }`}
                    >
                      no cap
                    </button>
                    {SIZE_CHIPS.map((mb) => (
                      <button
                        key={mb}
                        disabled={busy}
                        onClick={() => setSizeCap(sizeCap === mb ? null : mb)}
                        className={`rounded px-2 py-1 text-[11px] disabled:opacity-50 ${
                          sizeCap === mb
                            ? "bg-cyan-400 font-semibold text-black"
                            : "bg-white/[0.06] hover:bg-white/[0.1]"
                        }`}
                      >
                        {mb} MB
                      </button>
                    ))}
                  </div>
                  {capPlan && (
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        capPlan.ok ? "text-neutral-400" : "text-amber-300"
                      }`}
                    >
                      {capPlan.ok
                        ? `${(capPlan.videoBitrate / 1_000_000).toFixed(1)} Mbps video, audio included in ${sizeCap} MB.`
                        : `${sizeCap} MB is too small for this length.`}
                      {capPlan.note === "tight" && (
                        <span className="text-amber-300">
                          The picture will be soft.
                        </span>
                      )}
                      {capPlan.suggestShortSide && (
                        <button
                          disabled={busy}
                          onClick={() => pickResolution(capPlan.suggestShortSide!)}
                          className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
                        >
                          `use ${capPlan.suggestShortSide}p`
                        </button>
                      )}
                    </p>
                  )}
                </div>

                <div>
                  <p className={label}>Advanced</p>
                  <label className="flex items-center gap-2 rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-neutral-400">
                    <input
                      type="checkbox"
                      checked={useFastPath}
                      onChange={(e) => setUseFastPath(e.target.checked)}
                      disabled={busy}
                    />
                    <span>Faster export (experimental)</span>
                  </label>
                  <p className="mt-1 text-[10px] leading-snug text-neutral-500">
                    Applies to forward-playing single-use clips only. Skips reversed, frozen and repeated clips.
                  </p>
                </div>

                <div>
                  <p className={label}>
                    <span>Export portion</span>
                    <span className="text-[10px] text-neutral-500">
                      {rangeIn !== null && rangeOut !== null
                        ? `${Math.min(rangeIn, rangeOut).toFixed(1)}s → ${Math.max(rangeIn, rangeOut).toFixed(1)}s`
                        : "whole timeline"}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <button
                      disabled={busy}
                      onClick={() => markIn(playhead)}
                      className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700 disabled:opacity-50"
                    >
                      ⟦ in at {playhead.toFixed(1)}s
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => markOut(playhead)}
                      className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700 disabled:opacity-50"
                    >
                      out at {playhead.toFixed(1)}s ⟧
                    </button>
                    {(rangeIn !== null || rangeOut !== null) && (
                      <button
                        disabled={busy}
                        onClick={clearRange}
                        className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700 disabled:opacity-50"
                      >
                        ✕ whole
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-neutral-500">
                    Export only the part you picked — music, captions and overlays
                    move with it, and the edit itself is untouched.
                  </p>
                </div>

                {(busy || progress > 0) && (
                  <div className="rounded-xl border border-cyan-400/25 bg-cyan-400/5 px-3 py-3">
                    <div className="flex items-end justify-between gap-3">
                      <p className="text-sm font-semibold text-neutral-100">
                        {phase || "Exporting"}
                      </p>
                      <p className="text-3xl leading-none font-bold text-cyan-300">
                        {progressPct}%
                      </p>
                    </div>
                    <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-neutral-800">
                      <div
                        className="h-full bg-cyan-400 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {busy ? (
                      <p className="mt-1.5 text-[11px] text-neutral-400">
                        {fmtDuration(elapsedSec)} elapsed
                        {etaSec !== null
                          ? ` · about ${fmtDuration(etaSec)} left`
                          : ""}
                      </p>
                    ) : null}
                    {busy && (
                      <AdSlot
                        slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_EXPORT}
                        className="mt-3"
                      />
                    )}
                  </div>
                )}

                {!busy && progress > 0 && useFastPath && fastPathTotal > 0 && (
                  <p className="mt-1 text-cyan-300 text-xs">
                      `Used fast path for ${fastPathUsed} / ${fastPathTotal} clips`
                  </p>
                )}

                {!busy && fastPathFellBack && (
                  <p className="mt-1 text-amber-300 text-xs">
                    Fast path fell back for some clips — normal path was used
                  </p>
                )}

                {busy && (
                  <p className="text-xs text-neutral-500">
                    Rendering happens on your device. You can close this window
                    and keep editing — a small monitor at the bottom right shows
                    the progress.
                  </p>
                )}
                <button
                  onClick={exportAudio}
                  disabled={audioBusy || busy}
                  className="w-full rounded border border-neutral-700 px-3 py-1.5 text-xs hover:bg-neutral-800 disabled:opacity-50"
                >
                  {audioBusy ? audioMsg || "Exporting audio…" : "Export audio only (MP3 / M4A / WAV)"}
                </button>
                <button
                  onClick={exportStems}
                  disabled={audioBusy || busy}
                  className="w-full rounded border border-neutral-700 px-3 py-1.5 text-xs hover:bg-neutral-800 disabled:opacity-50"
                >
                  Export stems (dialogue + music)
                </button>
                <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 px-2 py-1.5 text-xs text-neutral-400">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={normalizeAudio}
                      onChange={(e) => setNormalizeAudio(e.target.checked)}
                    />
                    Normalise loudness
                  </span>
                  <select
                    value={targetLufs}
                    disabled={!normalizeAudio}
                    onChange={(e) => setTargetLufs(Number(e.target.value))}
                    className="rounded border border-neutral-700 bg-neutral-900 px-1 py-0.5 disabled:opacity-40"
                  >
                    {LOUDNESS_PRESETS.map((p) => (
                      <option key={p.id} value={p.lufs}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 px-2 py-1.5 text-xs text-neutral-400">
                  <span>Noise reduction</span>
                  <select
                    value={denoise}
                    onChange={(e) =>
                      setDenoise(e.target.value as "off" | "mild" | "strong")
                    }
                    className="rounded border border-neutral-700 bg-neutral-900 px-1 py-0.5"
                  >
                    <option value="off">Off</option>
                    <option value="mild">Mild</option>
                    <option value="strong">Strong</option>
                  </select>
                </label>
                {!audioBusy && audioMsg && (
                  <p className="text-xs text-neutral-500">{audioMsg}</p>
                )}
                {error && <p className="text-red-400">Error: {error}</p>}
                {warning && (
                  <p className="text-amber-400">
                    ⚠️ {warning}
                  </p>
                )}
                {resultUrl && (
                  <a
                    href={resultUrl}
                    download={fileName}
                    className="block text-cyan-400 underline"
                  >
                    Download again
                  </a>
                )}
                {isDev && compareResult && (
                  <p className="mt-2 text-[10px] text-neutral-400 break-all">
                    {compareResult}
                  </p>
                )}
              </>
            )}

            <div className="flex justify-end gap-2">
              {busy ? (
                <>
                  <button
                    onClick={togglePause}
                    className="rounded bg-neutral-800 px-4 py-1.5 hover:bg-neutral-700"
                  >
                    {paused ? "Resume" : "Pause"}
                  </button>
                  <button
                    onClick={handleCancel}
                    className="rounded bg-neutral-800 px-4 py-1.5 hover:bg-neutral-700"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setOpen(false)}
                    className="rounded bg-neutral-800 px-4 py-1.5 hover:bg-neutral-700"
                  >
                    Close
                  </button>
                  {hasTimeline && (
                    <button
                      onClick={start}
                      className="rounded bg-cyan-400 px-4 py-1.5 font-semibold text-black hover:bg-cyan-300"
                    >
                      Start export
                    </button>
                  )}
                  {isDev && (
                    <button
                      onClick={runDevCompare}
                      className="ml-2 rounded bg-neutral-700 px-3 py-1.5 text-xs text-neutral-100 hover:bg-neutral-600 disabled:opacity-50"
                      disabled={busy}
                    >
                      Dev: compare fast path
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
