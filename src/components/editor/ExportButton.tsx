"use client";

import { useMemo, useRef, useState } from "react";
import { exportProject } from "../../engine/exporter";
import { exportAudioOnly, exportAudioStems } from "../../engine/audioExport";
import { exportGif } from "../../engine/exporter";
import { useUiStore } from "../../store/uiStore";
import { t } from "../../lib/i18n";
import { useEditorStore } from "../../store/editorStore";
import { usePlanStore } from "../../store/planStore";
import { useProjectStore } from "../../store/projectStore";
import { PLAN_LIMITS } from "../../lib/plans";
import { totalDuration } from "../../lib/timeline";

const RESOLUTIONS = [
  { value: 480, label: "480p · draft" },
  { value: 720, label: "720p · crisp" },
  { value: 1080, label: "1080p HD · free" },
  { value: 1440, label: "2K · Pro" },
  { value: 2160, label: "4K · Pro" },
];

const QUALITIES = [
  { id: "small", label: "Small file", bpp: 0.05 },
  { id: "balanced", label: "Balanced", bpp: 0.09 },
  { id: "high", label: "High", bpp: 0.14 },
  { id: "max", label: "Max", bpp: 0.2 },
] as const;

export default function ExportButton() {
  const lang = useUiStore((s) => s.lang);
  const [open, setOpen] = useState(false);
  const [shortSide, setShortSide] = useState(1080);
  const [fps, setFps] = useState(30);
  const [format, setFormat] = useState<"mp4" | "webm" | "gif">("mp4");
  const [quality, setQuality] = useState<(typeof QUALITIES)[number]["id"]>("high");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState("");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioMsg, setAudioMsg] = useState("");
  const cancelRef = useRef(false);
  const pauseRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const plan = usePlanStore((s) => s.plan);
  const openUpgrade = usePlanStore((s) => s.openUpgrade);
  const normalizeAudio = useProjectStore((s) => s.normalizeAudio);
  const targetLufs = useProjectStore((s) => s.targetLufs);
  const setNormalizeAudio = useProjectStore((s) => s.setNormalizeAudio);
  const setTargetLufs = useProjectStore((s) => s.setTargetLufs);
  const denoise = useProjectStore((s) => s.denoise);
  const setDenoise = useProjectStore((s) => s.setDenoise);
  const timeline = useEditorStore((s) => s.timeline);
  const hasTimeline = timeline.length > 0;

  const duration = totalDuration(timeline);
  const q = QUALITIES.find((x) => x.id === quality) ?? QUALITIES[2];
  const bitrate = Math.round(shortSide * shortSide * fps * q.bpp);
  const sizeMb = useMemo(
    () => (bitrate * Math.max(1, duration)) / 8 / 1_000_000,
    [bitrate, duration]
  );

  function pickResolution(v: number) {
    if (v > PLAN_LIMITS[plan].maxExportShortSide) {
      openUpgrade(
        `Exporting in ${v >= 2160 ? "4K" : "2K"} is a Premium feature. 1080p is free.`
      );
      return;
    }
    setShortSide(v);
  }

  const fileName =
    format === "gif" ? "cutroom-animation.gif" : `cutroom-${shortSide}p.${format}`;

  async function startGif() {
    setError("");
    setProgress(0);
    setPhase("Preparing GIF");
    setBusy(true);
    cancelRef.current = false;
    pauseRef.current = false;
    setPaused(false);
    useEditorStore.getState().setPlaying(false);
    try {
      const blob = await exportGif({
        width: 440,
        fps: 12,
        onProgress: (done, total, phase) => {
          setProgress(total > 0 ? done / total : 0);
          setPhase(phase);
        },
        isCancelled: () => cancelRef.current,
        isPaused: () => pauseRef.current,
      });
      if (blob) {
        const url = URL.createObjectURL(blob);
        setResultUrl(url);
        setProgress(1);
        setPhase(`Done! GIF · ${(blob.size / 1_000_000).toFixed(1)} MB`);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
      } else {
        setPhase("Cancelled");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    if (format === "gif") {
      await startGif();
      return;
    }
    if (shortSide > PLAN_LIMITS[plan].maxExportShortSide) {
      openUpgrade("That resolution is a Premium feature.");
      return;
    }
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
    setError("");
    setProgress(0);
    setPhase("");
    setBusy(true);
    cancelRef.current = false;
    pauseRef.current = false;
    setPaused(false);
    useEditorStore.getState().setPlaying(false);
    try {
      const blob = await exportProject({
        shortSide,
        fps,
        format,
        bitrate,
        onProgress: (done, total, p) => {
          setProgress(total > 0 ? done / total : 0);
          setPhase(p);
        },
        isCancelled: () => cancelRef.current,
        isPaused: () => pauseRef.current,
      });
      if (blob) {
        const url = URL.createObjectURL(blob);
        setResultUrl(url);
        setProgress(1);
        setPhase("Done!");
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
      } else {
        setPhase("Cancelled");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function exportStems() {
    setAudioBusy(true);
    setAudioMsg("");
    useEditorStore.getState().setPlaying(false);
    try {
      const stems = await exportAudioStems((phase) => setAudioMsg(phase));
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
    setAudioBusy(true);
    setAudioMsg("");
    useEditorStore.getState().setPlaying(false);
    try {
      const res = await exportAudioOnly((phase) => setAudioMsg(phase));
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
        onClick={() => setOpen(true)}
        className="rounded bg-cyan-400 px-3 py-1.5 text-sm font-semibold text-black hover:bg-cyan-300 md:px-4"
      >
        {t(lang, "export")}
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
                  <p className={label}>Resolution</p>
                  <select
                    disabled={busy}
                    value={shortSide}
                    onChange={(e) => pickResolution(Number(e.target.value))}
                    className={field}
                  >
                    {RESOLUTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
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
                            : "bg-neutral-800 hover:bg-neutral-700"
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

                {(busy || progress > 0) && (
                  <div>
                    <div className="h-2 overflow-hidden rounded bg-neutral-800">
                      <div
                        className="h-full bg-cyan-400 transition-all"
                        style={{ width: `${Math.round(progress * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-neutral-400">
                      {phase} {Math.round(progress * 100)}%
                    </p>
                  </div>
                )}

                {busy && (
                  <p className="text-xs text-neutral-500">
                    Keep this tab open until the export finishes. Rendering
                    happens on your device.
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
                <label className="flex items-center justify-between gap-2 rounded border border-neutral-800 px-2 py-1.5 text-xs text-neutral-400">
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
                    <option value={-14}>-14 LUFS (social)</option>
                    <option value={-16}>-16 LUFS (podcast)</option>
                    <option value={-19}>-19 LUFS (TV)</option>
                    <option value={-23}>-23 LUFS (broadcast)</option>
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2 rounded border border-neutral-800 px-2 py-1.5 text-xs text-neutral-400">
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
                {resultUrl && (
                  <a
                    href={resultUrl}
                    download={fileName}
                    className="block text-cyan-400 underline"
                  >
                    Download again
                  </a>
                )}
              </>
            )}

            <div className="flex justify-end gap-2">
              {busy ? (
                <>
                  <button
                    onClick={() => {
                      pauseRef.current = !pauseRef.current;
                      setPaused(pauseRef.current);
                      setPhase(pauseRef.current ? "Paused" : "Rendering frames");
                    }}
                    className="rounded bg-neutral-800 px-4 py-1.5 hover:bg-neutral-700"
                  >
                    {paused ? "Resume" : "Pause"}
                  </button>
                  <button
                    onClick={() => {
                      cancelRef.current = true;
                    }}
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
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
