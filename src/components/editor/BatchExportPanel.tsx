"use client";

import { useState } from "react";
import type { AspectId } from "../../lib/aspect";
import { QUALITIES, type QualityId } from "../../lib/exportQuality";
import {
  BATCH_ASPECTS,
  downloadBatch,
  runBatchExport,
  type BatchProgress,
} from "../../engine/batchExport";
import { useEditorStore } from "../../store/editorStore";
import { usePremiumStore } from "../../store/premiumStore";
/** Export the same edit as Reels, square, portrait and landscape in one run. */
export default function BatchExportPanel() {
const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const [picked, setPicked] = useState<AspectId[]>(["9:16", "1:1", "16:9"]);
  const [shortSide, setShortSide] = useState(1080);
  const [fps, setFps] = useState(30);
  const [quality, setQuality] = useState<QualityId>("high");
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<BatchProgress | null>(null);
  const [msg, setMsg] = useState("");

  function toggle(aspect: AspectId) {
    setPicked((p) => (p.includes(aspect) ? p.filter((a) => a !== aspect) : [...p, aspect]));
  }

  async function run() {
    if (busy || picked.length === 0) return;
    if (!usePremiumStore.getState().requirePremium("batch-export")) return;
    setBusy(true);
    setMsg("");
    setJob(null);
    try {
      const results = await runBatchExport({
        aspects: picked,
        shortSide,
        fps,
        quality,
        onProgress: setJob,
      });
      const saved = downloadBatch(results);
      const failed = results.filter((r) => !r.blob);
      setMsg(
        failed.length === 0
          ? `${saved} file${saved === 1 ? "" : "s"} saved to your device.`
          : `${saved} saved, ${failed.length} failed: ${failed[0]?.error ?? ""}`
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Batch export failed.");
    } finally {
      setBusy(false);
      setJob(null);
    }
  }

  const label = (aspect: AspectId) =>
    BATCH_ASPECTS.find((b) => b.aspect === aspect)?.label ?? aspect;

  return (
    <details className="rounded-xl border border-white/10 p-2">
      <summary className="cursor-pointer font-semibold">
        {"📦 Batch export"}
      </summary>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {"Render the same edit for Reels, feed and YouTube in one run."}
      </p>

      <div className="mt-2 space-y-1">
        {BATCH_ASPECTS.map((b) => (
          <label key={b.aspect} className="flex items-center gap-2 text-[11px]">
            <input
              type="checkbox"
              checked={picked.includes(b.aspect)}
              onChange={() => toggle(b.aspect)}
              className="accent-cyan-400"
            />
            <span className="flex-1">{label(b.aspect)}</span>
            <span className="font-mono text-neutral-500">{b.aspect}</span>
          </label>
        ))}
        <div className="flex gap-1 pt-1">
          <select
            value={shortSide}
            onChange={(e) => setShortSide(Number(e.target.value))}
            className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[11px]"
          >
            {[480, 720, 1080, 1440, 2160].map((v) => (
              <option key={v} value={v}>
                {v}p
              </option>
            ))}
          </select>
          <select
            value={fps}
            onChange={(e) => setFps(Number(e.target.value))}
            className="rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[11px]"
          >
            {[24, 25, 30, 60].map((v) => (
              <option key={v} value={v}>
                {v} fps
              </option>
            ))}
          </select>
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as QualityId)}
            className="rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[11px]"
          >
            {QUALITIES.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => void run()}
          disabled={busy || !hasTimeline || picked.length === 0}
          className="w-full rounded bg-cyan-400 px-2 py-1.5 text-[11px] font-semibold text-black hover:bg-cyan-300 disabled:opacity-50"
        >
          {busy
            ? "Rendering…"
            : `Export all ${picked.length}`}
        </button>
        {job && (
          <div>
            <p className="flex justify-between text-[10px] text-neutral-400">
              <span>
                {job.index + 1}/{job.count} · {job.aspect}
              </span>
              <span>{Math.round(job.progress * 100)}%</span>
            </p>
            <div className="mt-0.5 h-1 overflow-hidden rounded bg-neutral-800">
              <div
                className="h-full bg-cyan-400"
                style={{ width: `${Math.max(2, job.progress * 100)}%` }}
              />
            </div>
            <p className="truncate text-[10px] text-neutral-500">{job.phase}</p>
          </div>
        )}
        {msg && <p className="text-[10px] leading-snug text-neutral-400">{msg}</p>}
      </div>
    </details>
  );
}
