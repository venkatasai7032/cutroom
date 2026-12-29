"use client";

import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { rectPen } from "../../lib/pen";
import { segDur } from "../../lib/timeline";
import { trackErasePolygon } from "../../engine/eraseTrack";

/**
 * Magic erase for one segment: draw points around an object/logo in the
 * preview and the area is filled from its surroundings, on-device, in
 * both preview and export (same engine/erase path). "Track movement"
 * follows the drawn area through the clip (template matching) so moving
 * objects can be erased without boxing their whole path.
 */
export default function MagicEraseControls({ segId }: { segId: string }) {
  const erase = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.erase,
  );
  const eraseKeys = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.eraseKeys,
  );
  const clipUrl = useEditorStore((s) => {
    const seg = s.timeline.find((x) => x.id === segId);
    return seg ? s.clips.find((c) => c.id === seg.clipId)?.url : undefined;
  });
  const editing = useEditorStore((s) => s.eraseEditId === segId);
  const setEraseEdit = useEditorStore((s) => s.setEraseEdit);
  const undoErasePoint = useEditorStore((s) => s.undoErasePoint);
  const clearErase = useEditorStore((s) => s.clearErase);
  const setEraseKeys = useEditorStore((s) => s.setEraseKeys);
  const clearEraseKeys = useEditorStore((s) => s.clearEraseKeys);
  const setErase = (points: { x: number; y: number }[]) =>
    useEditorStore.setState((s) => ({
      timeline: s.timeline.map((x) =>
        x.id === segId ? { ...x, erase: points, eraseKeys: undefined } : x,
      ),
    }));

  const [tracking, setTracking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState("");
  const cancelRef = useRef(false);
  useEffect(() => () => {
    cancelRef.current = true;
  }, []);

  async function startTrack() {
    const st = useEditorStore.getState();
    const seg = st.timeline.find((x) => x.id === segId);
    const clip = seg ? st.clips.find((c) => c.id === seg.clipId) : undefined;
    if (!seg || !clip || (seg.erase?.length ?? 0) < 3) return;
    // Anchor: playhead position inside this segment (0 if outside).
    let offset = 0;
    for (const s of st.timeline) {
      if (s.id === segId) break;
      offset += segDur(s);
    }
    const dur = segDur(seg);
    const anchor = Math.min(dur, Math.max(0, st.playhead - offset));
    cancelRef.current = false;
    setTracking(true);
    setProgress(0);
    setMsg("");
    setEraseEdit(null);
    st.setPlaying(false);
    try {
      const keys = await trackErasePolygon({
        url: clip.url,
        segStart: seg.start,
        segEnd: seg.end,
        speed: seg.speed ?? 1,
        speedKeys: seg.speedKeys ?? null,
        reverse: !!seg.reverse,
        anchorT: anchor,
        segDur: dur,
        points: seg.erase ?? [],
        onProgress: (f) => setProgress(f),
        isCancelled: () => cancelRef.current,
      });
      if (cancelRef.current) {
        setMsg("Tracking stopped.");
        return;
      }
      setEraseKeys(segId, keys);
      setMsg(
        `Movement tracked (${keys.length} keys). Scrub the preview to check — editing the area resets the tracking.`,
      );
    } catch (e) {
      if (e instanceof Error && e.message === "cancelled") {
        setMsg("Tracking stopped.");
      } else {
        setMsg(e instanceof Error ? e.message : "Tracking failed.");
      }
    } finally {
      setTracking(false);
      setProgress(0);
    }
  }

  const tracked = (eraseKeys?.length ?? 0) > 0;
  return (
    <div className="rounded-xl border border-white/10 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Magic erase</p>
        <span className="text-[10px] uppercase text-neutral-500">on-device</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={() => setEraseEdit(editing ? null : segId)}
          className={`min-h-[44px] rounded px-2 py-1.5 text-xs font-semibold ${
            editing
              ? "bg-rose-500/30 text-rose-100"
              : "bg-white/[0.06] hover:bg-white/[0.1]"
          }`}
        >
          {editing ? "Done" : erase?.length ? "Edit area" : "Draw area"}
        </button>
        <button
          onClick={() => setErase(rectPen(35, 35, 30, 30))}
          className="min-h-[44px] rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
        >
          Box preset
        </button>
        <button
          onClick={() => undoErasePoint(segId)}
          disabled={!erase?.length}
          className="min-h-[44px] rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40"
        >
          Undo point
        </button>
        <button
          onClick={() => clearErase(segId)}
          disabled={!erase?.length}
          className="min-h-[44px] rounded bg-red-500/10 px-2 py-1.5 text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-40"
        >
          Clear
        </button>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-1">
        <button
          onClick={startTrack}
          disabled={tracking || (erase?.length ?? 0) < 3 || !clipUrl}
          className="min-h-[44px] rounded bg-rose-500/20 px-2 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-40"
        >
          {tracked ? "Re-track movement" : "Track movement"}
        </button>
        {tracked ? (
          <button
            onClick={() => {
              clearEraseKeys(segId);
              setMsg("Tracking removed — area is static again.");
            }}
            disabled={tracking}
            className="min-h-[44px] rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40"
          >
            Remove tracking
          </button>
        ) : (
          <div className="flex items-center px-1 text-[11px] text-neutral-500">
            Static area
          </div>
        )}
      </div>
      {tracking && (
        <div className="mt-2">
          <div
            className="h-1.5 overflow-hidden rounded bg-neutral-800"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <div
              className="h-full bg-rose-400 transition-all"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <button
            onClick={() => {
              cancelRef.current = true;
            }}
            className="mt-1 min-h-[44px] w-full rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
          >
            Cancel tracking
          </button>
        </div>
      )}
      {tracked && !tracking && (
        <p className="mt-1 text-[11px] text-rose-300">
          Tracked · {eraseKeys!.length} keys
        </p>
      )}
      {msg && (
        <p className="mt-1 text-[11px] leading-snug text-neutral-400" aria-live="polite">
          {msg}
        </p>
      )}
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {erase?.length
          ? `${erase.length} points${erase.length >= 3 ? " · erasing" : " · add more points"}. For a moving object: put the playhead on it, then Track movement and the area follows it.`
          : "Click points around a logo, watermark or small object in the preview. The area is filled from its surroundings, frame by frame. For moving objects, Track movement follows the area automatically."}
      </p>
    </div>
  );
}
