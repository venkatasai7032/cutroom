"use client";

import { useEffect, useRef, useState } from "react";
import { exportProject } from "../../engine/exporter";
import { useEditorStore } from "../../store/editorStore";
import { usePlanStore } from "../../store/planStore";
import { useProjectStore } from "../../store/projectStore";
import PublishPanel from "./PublishPanel";
import { buildXmeml } from "../../lib/xmeml";
import { sliceRange, sliceTotal } from "../../lib/slice";
import { contentDuration } from "../../lib/timeline";
import { PLAN_LIMITS } from "../../lib/plans";

export default function ExportButton() {
  const [open, setOpen] = useState(false);
  const [shortSide, setShortSide] = useState(720);
  const [fps, setFps] = useState(30);
  const [preset, setPreset] = useState<"reel" | "youtube" | "square" | "custom">("reel");
  const [reframe, setReframe] = useState(false);
  const aspect = useProjectStore((s) => s.aspect);
  const letterbox = useProjectStore((s) => s.letterbox);
  const timecode = useProjectStore((s) => s.timecode);
  const inPoint = useEditorStore((s) => s.inPoint);
  const outPoint = useEditorStore((s) => s.outPoint);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultName, setResultName] = useState("cutroom-export.mp4");
  const cancelRef = useRef(false);
  const plan = usePlanStore((s) => s.plan);
  const openUpgrade = usePlanStore((s) => s.openUpgrade);

  function pickResolution(v: number) {
    if (v > PLAN_LIMITS[plan].maxExportShortSide) {
      openUpgrade("Exporting in 1080p HD is a Premium feature.");
      return;
    }
    setShortSide(v);
  }
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);

  function applyPreset(p: "reel" | "youtube" | "square" | "custom") {
    setPreset(p);
    const proj = useProjectStore.getState();
    const hd = plan === "premium" ? 1080 : 720;
    if (p === "reel") {
      setShortSide(hd);
      setFps(30);
      proj.setAspect("9:16");
    } else if (p === "youtube") {
      setShortSide(hd);
      setFps(30);
      proj.setAspect("16:9");
    } else if (p === "square") {
      setShortSide(hd);
      setFps(30);
      proj.setAspect("1:1");
    }
  }

  async function start() {
    if (shortSide > PLAN_LIMITS[plan].maxExportShortSide) {
      openUpgrade("Exporting in 1080p HD is a Premium feature.");
      return;
    }
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
    setError("");
    setWarnings([]);
    setProgress(0);
    setPhase("");
    setBusy(true);
    cancelRef.current = false;
    useEditorStore.getState().setPlaying(false);
    try {
      const blob = await exportProject({
        shortSide,
        fps,
        reframe,
        range: { inT: inPoint, outT: outPoint },
        letterbox,
        timecode,
        onProgress: (done, total, p) => {
          setProgress(total > 0 ? done / total : 0);
          setPhase(p);
        },
        isCancelled: () => cancelRef.current,
        onWarning: (msg) =>
          setWarnings((prev) => (prev.includes(msg) ? prev : [...prev, msg])),
      });
      if (blob) {
        const url = URL.createObjectURL(blob);
        setResultUrl(url);
        setResultBlob(blob);
        setProgress(1);
        setPhase("Done!");
        const a = document.createElement("a");
        a.href = url;
        const stamp = new Date()
          .toISOString()
          .slice(0, 16)
          .replace(/[-:T]/g, "");
        const name = `cutroom-${stamp}.mp4`;
        setResultName(name);
        a.download = name;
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

  function downloadXmeml() {
    const s = useEditorStore.getState();
    if (s.timeline.length === 0) return;
    const fullTotal = contentDuration(s.timeline, s.audio, s.overlays, s.texts);
    const range = sliceTotal(inPoint, outPoint, fullTotal);
    const sliced = range
      ? sliceRange(s.timeline, s.texts, s.audio, s.overlays, range.inT, range.outT)
      : null;
    const timeline = sliced?.timeline ?? s.timeline;
    const audio = sliced?.audio ?? s.audio;
    const inT = range?.inT ?? 0;
    const outT = range?.outT ?? Number.POSITIVE_INFINITY;
    const markers = s.markers
      .filter((m) => m.t >= inT && m.t <= outT)
      .map((m) => ({ ...m, t: Math.max(0, m.t - inT) }));
    const first = s.clips.find((c) => c.id === timeline[0]?.clipId) ?? s.clips[0];
    const xml = buildXmeml({
      fps,
      width: first?.width ?? 1920,
      height: first?.height ?? 1080,
      timeline,
      clips: s.clips,
      audio,
      audioClips: s.audioClips,
      markers,
    });
    const url = URL.createObjectURL(new Blob([xml], { type: "text/xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "cutroom-premiere.xml";
    a.click();
    URL.revokeObjectURL(url);
  }

  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm";

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded bg-cyan-400 px-3 py-1.5 text-sm font-semibold text-black hover:bg-cyan-300 md:px-4"
      >
        Export
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => !busy && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Export video"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-lg border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100"
          >
            <h2 className="text-base font-semibold">Export video</h2>

            {!hasTimeline ? (
              <p className="text-neutral-400">
                Import a video and edit it first.
              </p>
            ) : (
              <>
                <div>
                  <p className="mb-1 text-neutral-500">Resolution</p>
                  <select
                    disabled={busy}
                    value={shortSide}
                    onChange={(e) => pickResolution(Number(e.target.value))}
                    className={field}
                  >
                    <option value={480}>480p</option>
                    <option value={720}>720p (Free)</option>
                    <option value={1080}>1080p HD (Premium)</option>
                  </select>
                </div>
                <div>
                  <p className="mb-1 text-neutral-500">Preset</p>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        ["reel", "Reel 9:16"],
                        ["youtube", "YouTube 16:9"],
                        ["square", "Square 1:1"],
                        ["custom", "Custom"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => applyPreset(id)}
                        className={`rounded px-2 py-1.5 text-xs ${
                          preset === id
                            ? "bg-cyan-400 text-black"
                            : "bg-neutral-800 hover:bg-neutral-700"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {aspect !== "original" && (
                  <label className="flex items-start gap-2 text-neutral-300">
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-cyan-400"
                      checked={reframe}
                      disabled={busy}
                      onChange={(e) => setReframe(e.target.checked)}
                    />
                    <span>
                      Auto reframe{" "}
                      <span className="text-neutral-500">
                        — face-tracked fill crop (landscape source → portrait)
                        instead of blur/bars; adds an analysis pass
                      </span>
                    </span>
                  </label>
                )}
                {(inPoint !== null || outPoint !== null) && (
                  <p className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-300">
                    Export range:{" "}
                    {inPoint !== null ? `${inPoint.toFixed(2)}s` : "start"} →{" "}
                    {outPoint !== null ? `${outPoint.toFixed(2)}s` : "end"}
                  </p>
                )}
                <div>
                  <p className="mb-1 text-neutral-500">Frame rate</p>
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
                    Keep this tab open until the export finishes.
                  </p>
                )}
                {warnings.map((w) => (
                  <p key={w} className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-amber-400">
                    {w}
                  </p>
                ))}
                {error && <p className="text-red-400">Error: {error}</p>}
                {resultUrl && resultBlob && (
                  <PublishPanel
                    blob={resultBlob}
                    defaultTitle={resultName.replace(/\.mp4$/, "")}
                  />
                )}
                <button
                  onClick={downloadXmeml}
                  disabled={!hasTimeline}
                  className="w-full rounded border border-neutral-700 py-2 text-xs text-neutral-300 hover:border-neutral-500 hover:text-white disabled:opacity-40"
                  title="Final Cut Pro 7 XML for Premiere Pro / DaVinci Resolve — full sequence with markers, media relinked by file name"
                >
                  Premiere / Resolve XML (.xml) ↓
                </button>
                {resultUrl && (
                  <a
                    href={resultUrl}
                    download={resultName}
                    className="block text-cyan-400 underline"
                  >
                    Download again
                  </a>
                )}
              </>
            )}

            <div className="flex justify-end gap-2">
              {busy ? (
                <button
                  onClick={() => {
                    cancelRef.current = true;
                  }}
                  className="rounded bg-neutral-800 px-4 py-1.5 hover:bg-neutral-700"
                >
                  Cancel
                </button>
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