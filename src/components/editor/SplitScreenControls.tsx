"use client";

import { useEditorStore } from "../../store/editorStore";
import { SPLIT_PRESETS, describeSplit } from "../../lib/split";

export default function SplitScreenControls({ segId }: { segId: string }) {
  const applySplit = useEditorStore((s) => s.applySplit);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const overlays = useEditorStore((s) => s.overlays);
  const selected = useEditorStore((s) => s.selectedSegmentId === segId);

  return (
    <div className="rounded border border-neutral-800 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Split screen</p>
        <span className="text-[10px] uppercase text-neutral-500">2-up</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1">
        {SPLIT_PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              if (!selected) selectSegment(segId);
              applySplit(p.id);
            }}
            disabled={overlays.length === 0}
            title={describeSplit(p.id)}
            className="rounded bg-neutral-800 px-1 py-1.5 text-[10px] leading-tight hover:bg-neutral-700 disabled:opacity-40"
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {overlays.length === 0
          ? "Add a video or image layer first — the split puts that layer beside this clip."
          : "Moves this clip and the top visible layer into a two-up layout."}
      </p>
    </div>
  );
}
