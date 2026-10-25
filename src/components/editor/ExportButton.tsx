"use client";

import { useRef, useState } from "react";
import { exportProject } from "../../engine/exporter";
import { useEditorStore } from "../../store/editorStore";
import { usePlanStore } from "../../store/planStore";
import { PLAN_LIMITS } from "../../lib/plans";

export default function ExportButton() {
  const [open, setOpen] = useState(false);
  const [shortSide, setShortSide] = useState(720);
  const [fps, setFps] = useState(30);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState("");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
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

  async function start() {
    if (shortSide > PLAN_LIMITS[plan].maxExportShortSide) {
      openUpgrade("Exporting in 1080p HD is a Premium feature.");
      return;
    }
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
    setError("");
    setProgress(0);
    setPhase("");
    setBusy(true);
    cancelRef.current = false;
    useEditorStore.getState().setPlaying(false);
    try {
      const blob = await exportProject({
        shortSide,
        fps,
        onProgress: (done, total, p) => {
          setProgress(total > 0 ? done / total : 0);
          setPhase(p);
        },
        isCancelled: () => cancelRef.current,
      });
      if (blob) {
        const url = URL.createObjectURL(blob);
        setResultUrl(url);
        setProgress(1);
        setPhase("Done!");
        const a = document.createElement("a");
        a.href = url;
        a.download = "cutroom-export.mp4";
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-lg border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100">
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
                {error && <p className="text-red-400">Error: {error}</p>}
                {resultUrl && (
                  <a
                    href={resultUrl}
                    download="cutroom-export.mp4"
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