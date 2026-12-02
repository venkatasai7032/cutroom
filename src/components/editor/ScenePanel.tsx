"use client";

import { useState } from "react";
import { useProjectStore } from "../../store/projectStore";
import { useEditorStore } from "../../store/editorStore";
import { detectTimelineScenes } from "../../engine/scenes";

export default function ScenePanel() {
  const markers = useProjectStore((s) => s.markers);
  const setMarkers = useProjectStore((s) => s.setMarkers);
  const clearMarkers = useProjectStore((s) => s.clearMarkers);
  const cutAtTimes = useEditorStore((s) => s.cutAtTimes);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState("");

  async function detect() {
    if (busy || !hasTimeline) return;
    setBusy(true);
    setProgress(0);
    setMsg("");
    useEditorStore.getState().setPlaying(false);
    try {
      const cuts = await detectTimelineScenes({
        sensitivity: 0.5,
        onProgress: (done, total) =>
          setProgress(Math.round((done / Math.max(1, total)) * 100)),
      });
      setMarkers(cuts);
      setMsg(
        cuts.length
          ? `${cuts.length} scene${cuts.length === 1 ? "" : "s"} found.`
          : "No clear scene changes — this looks like one continuous shot."
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Scene detection failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Scenes</p>
        <span className="text-[10px] uppercase text-neutral-500">on-device</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={detect}
          disabled={busy || !hasTimeline}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-40"
        >
          {busy ? `Scanning ${progress}%` : "Detect scenes"}
        </button>
        <button
          onClick={() => {
            if (!markers.length) {
              setMsg("Detect scenes first.");
              return;
            }
            cutAtTimes(markers);
            setMsg("Timeline cut at every scene marker.");
          }}
          disabled={busy || markers.length === 0}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40"
        >
          Cut at scenes
        </button>
      </div>
      {busy && (
        <div className="mt-2 h-1 overflow-hidden rounded bg-neutral-800">
          <div
            className="h-full bg-fuchsia-400 transition-all"
            style={{ width: `${Math.max(4, progress)}%` }}
          />
        </div>
      )}
      <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-500">
        <span>{markers.length} markers</span>
        {markers.length > 0 && (
          <button
            onClick={() => {
              clearMarkers();
              setMsg("Markers cleared.");
            }}
            className="hover:text-red-400"
          >
            Clear
          </button>
        )}
      </div>
      {msg && (
        <p className="mt-1 text-[11px] leading-snug text-neutral-500">{msg}</p>
      )}
    </div>
  );
}
