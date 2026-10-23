"use client";

import { useEditorStore } from "../../store/editorStore";
import { fmtTime, segDur } from "../../lib/timeline";

export default function PropertiesPanel() {
  const seg = useEditorStore((s) =>
    s.timeline.find((x) => x.id === s.selectedSegmentId)
  );
  const clips = useEditorStore((s) => s.clips);
  const setVolume = useEditorStore((s) => s.setVolume);
  const clip = clips.find((c) => c.id === seg?.clipId);

  return (
    <div className="space-y-4 text-sm">
      <h2 className="font-semibold">Properties</h2>
      {!seg ? (
        <p className="text-neutral-500">Select a clip on the timeline</p>
      ) : (
        <>
          <div>
            <p className="text-neutral-500">Clip</p>
            <p className="truncate">{clip?.name}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-xs">
            <div>
              <p className="text-neutral-500">In</p>
              <p>{fmtTime(seg.start)}</p>
            </div>
            <div>
              <p className="text-neutral-500">Out</p>
              <p>{fmtTime(seg.end)}</p>
            </div>
            <div>
              <p className="text-neutral-500">Length</p>
              <p>{fmtTime(segDur(seg))}</p>
            </div>
          </div>
          <div>
            <p className="mb-1 flex justify-between text-neutral-500">
              <span>Volume</span>
              <span>{Math.round(seg.volume * 100)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={seg.volume}
              onChange={(e) => setVolume(seg.id, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        </>
      )}
    </div>
  );
}