"use client";

import { useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { resolveRatio } from "../../lib/aspect";
import { reframeFromSamples } from "../../lib/reframe";
import { trackFace, trackSubject } from "../../engine/reframe";
import { outputLocalAtSource, segDur } from "../../lib/timeline";

export type ReframeMode = "subject" | "face";

/**
 * Tracks the subject (person segmenter) or the face (FaceLandmarker) with
 * on-device models and builds the pan keyframes that keep it centred when
 * the project aspect changes.
 */
export default function AutoReframeButton({ segId }: { segId: string }) {
  const seg = useEditorStore((s) => s.timeline.find((x) => x.id === segId));
  const clip = useEditorStore((s) =>
    s.clips.find((c) => c.id === seg?.clipId)
  );
  const firstClip = useEditorStore((s) =>
    s.clips.find((c) => c.id === s.timeline[0]?.clipId)
  );
  const aspect = useProjectStore((s) => s.aspect);
  const updateSegment = useEditorStore((s) => s.updateSegment);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState("");
  const [mode, setMode] = useState<ReframeMode>("subject");
  const cancelRef = useRef(false);

  if (!seg || !clip) return null;
  const framed =
    !!seg.xf &&
    (seg.xf.scale !== 1 ||
      seg.xf.x !== 0 ||
      seg.xf.y !== 0 ||
      (seg.xf.keys?.length ?? 0) > 0);

  async function run() {
    if (!seg || !clip || busy) return;
    setBusy(true);
    setProgress(0);
    setMsg("");
    cancelRef.current = false;
    try {
      const trackOpts = {
        url: clip.url,
        start: seg.start,
        end: seg.end,
        onProgress: (done: number, total: number) =>
          setProgress(Math.round((done / total) * 100)),
        isCancelled: () => cancelRef.current,
      };
      const samples =
        mode === "face"
          ? await trackFace(trackOpts)
          : await trackSubject(trackOpts);
      const stageAR = resolveRatio(aspect, firstClip ?? null);
      const duration = segDur(seg);
      const res = reframeFromSamples(samples, {
        clipAR: clip.width / clip.height,
        stageAR,
        duration,
        localOf: (t) => outputLocalAtSource(seg, t),
      });
      beginEdit();
      updateSegment(seg.id, {
        xf: {
          scale: res.scale,
          x: res.x,
          y: res.y,
          rotation: seg.xf?.rotation ?? 0,
          keys: res.keys,
        },
      });
      if (res.keys && res.used >= Math.max(2, res.total * 0.3)) {
        setMsg(
          mode === "face"
            ? `Face centred in ${res.used}/${res.total} sampled frames.`
            : `Subject tracked in ${res.used}/${res.total} frames.`,
        );
      } else if (res.scale > 1.001) {
        setMsg(
          mode === "face"
            ? "No face found in enough frames — applied a centred cover crop instead. Try Subject mode."
            : "No clear subject found — applied a centred cover crop instead.",
        );
      } else {
        setMsg("This clip already matches the project shape.");
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err);
      setMsg(m === "cancelled" ? "Cancelled." : `Failed: ${m}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 p-2">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">Auto reframe</p>
        <span className="text-[10px] uppercase text-neutral-500">on-device</span>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {mode === "face"
          ? "Keeps the face centred when a wide clip is shown in a tall frame — best for talking-head videos. Uses the bundled on-device face model."
          : "Keeps the subject centred when a wide clip is shown in a tall frame. The first run downloads the same small model as background removal."}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-1" role="tablist" aria-label="Track what">
        {(["subject", "face"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            disabled={busy}
            onClick={() => {
              setMode(m);
              setMsg("");
            }}
            className={`min-h-[44px] rounded px-2 py-1.5 text-xs font-semibold capitalize ${
              mode === m
                ? "bg-cyan-400 text-black"
                : "bg-white/[0.06] hover:bg-white/[0.1]"
            } disabled:opacity-50`}
          >
            {m} tracking
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={run}
          disabled={busy}
          className="rounded bg-cyan-400 px-2 py-1.5 text-xs font-semibold text-black hover:bg-cyan-300 disabled:opacity-50"
        >
          {busy ? `Tracking ${progress}%` : "Auto reframe"}
        </button>
        <button
          onClick={() => {
            if (busy) {
              cancelRef.current = true;
              return;
            }
            beginEdit();
            updateSegment(segId, {
              xf: { scale: 1, x: 0, y: 0, rotation: 0 },
            });
            setMsg("");
          }}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
        >
          {busy ? "Cancel" : "Reset framing"}
        </button>
      </div>
      {busy && (
        <div className="mt-2 h-1 overflow-hidden rounded bg-neutral-800">
          <div
            className="h-full bg-cyan-400 transition-all"
            style={{ width: `${Math.max(4, progress)}%` }}
          />
        </div>
      )}
      {msg && (
        <p className="mt-2 text-[11px] leading-snug text-neutral-400">{msg}</p>
      )}
      {!busy && framed && (
        <p className="mt-1 text-[11px] text-neutral-500">
          This clip has custom framing keyframes.
        </p>
      )}
    </div>
  );
}
