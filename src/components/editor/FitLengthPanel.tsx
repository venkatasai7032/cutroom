"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { fmtTime, totalDuration } from "../../lib/timeline";

const TARGETS = [15, 30, 60, 90];

/**
 * One-tap length fitting: retime the edit (or just the picked clips) so it lands
 * on a target length — the usual way to turn a take into a 30 s reel.
 */
export default function FitLengthPanel() {
  const total = useEditorStore((s) => totalDuration(s.timeline));
  const pickedCount = useEditorStore(
    (s) => s.selectedSegmentIds.length || (s.selectedSegmentId ? 1 : 0)
  );
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState("");

  const run = (target: number) => {
    setBusy(true);
    const res = useEditorStore.getState().fitToLength(target);
    setBusy(false);
    if (!res.ok) {
      setMsg("That length is not reachable — trim some clips first.");
      return;
    }
    setMsg(`Now ${fmtTime(res.duration ?? target)} at ${res.speed}×.`);
  };

  return (
    <details className="rounded border border-neutral-800 px-2 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold">
        Fit to a length
        <span className="ml-1 font-mono text-[10px] text-neutral-500">
          {fmtTime(total)}
        </span>
      </summary>
      <div className="mt-1.5 space-y-1">
        <div className="flex flex-wrap gap-1">
          {TARGETS.map((t) => (
            <button
              key={t}
              disabled={busy || total <= 0}
              onClick={() => run(t)}
              className="rounded bg-neutral-800 px-2 py-1 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
            >
              {t}s
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/[^0-9.]/g, ""))}
            inputMode="decimal"
            placeholder="seconds"
            className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-[11px]"
          />
          <button
            disabled={busy || !(Number(custom) > 0.5)}
            onClick={() => run(Number(custom))}
            className="shrink-0 rounded bg-cyan-500/20 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-40"
          >
            Fit
          </button>
        </div>
        <p className="text-[10px] leading-snug text-neutral-500">
          {pickedCount > 0
            ? `Only the ${pickedCount} picked clip${pickedCount === 1 ? "" : "s"} get retimed (0.25× – 4×).`
            : "The whole edit is retimed (0.25× – 4×) — no content is cut."}
        </p>
        {msg && <p className="text-[11px] text-cyan-300">{msg}</p>}
      </div>
    </details>
  );
}
