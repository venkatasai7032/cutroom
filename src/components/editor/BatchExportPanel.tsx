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
import { usePlanStore } from "../../store/planStore";
import { PLAN_LIMITS } from "../../lib/plans";
import { useUiStore } from "../../store/uiStore";

/** Export the same edit as Reels, square, portrait and landscape in one run. */
export default function BatchExportPanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const plan = usePlanStore((s) => s.plan);
  const openUpgrade = usePlanStore((s) => s.openUpgrade);
  const [picked, setPicked] = useState<AspectId[]>(["9:16", "1:1", "16:9"]);
  const [shortSide, setShortSide] = useState(1080);
  const [fps, setFps] = useState(30);
  const [quality, setQuality] = useState<QualityId>("high");
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<BatchProgress | null>(null);
  const [msg, setMsg] = useState("");

  const maxSide = PLAN_LIMITS[plan].maxExportShortSide;

  function toggle(aspect: AspectId) {
    setPicked((p) => (p.includes(aspect) ? p.filter((a) => a !== aspect) : [...p, aspect]));
  }

  async function run() {
    if (busy || picked.length === 0) return;
    if (shortSide > maxSide) {
      openUpgrade(`Exporting at ${shortSide}px is a Premium feature. 1080p is free.`);
      return;
    }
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
          ? te
            ? `${saved} ఫైల్‌లు సేవ్ అయ్యాయి.`
            : `${saved} file${saved === 1 ? "" : "s"} saved to your device.`
          : te
            ? `${saved} సేవ్ అయ్యాయి, ${failed.length} విఫలమయ్యాయి: ${failed[0]?.error ?? ""}`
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
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "📦 బ్యాచ్ ఎక్స్‌పోర్ట్" : "📦 Batch export"}
      </summary>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {te
          ? "ఒకే ఎడిట్‌ను రీల్స్, స్క్వేర్, యూట్యూబ్ — అన్ని ఫార్మాట్లలో ఒకేసారి."
          : "Render the same edit for Reels, feed and YouTube in one run."}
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
                {v}p{v > 1080 ? " · Pro" : ""}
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
            ? te
              ? "రెండర్ అవుతోంది…"
              : "Rendering…"
            : te
              ? `అన్నీ ఎక్స్‌పోర్ట్ చేయండి (${picked.length})`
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
