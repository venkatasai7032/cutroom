"use client";

import { useEditorStore } from "../../store/editorStore";

/** Adds a CapCut-style adjustment layer at the playhead. */
export default function AddAdjustmentButton() {
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const addAdjustmentLayer = useEditorStore((s) => s.addAdjustmentLayer);
  return (
    <button
      disabled={!hasTimeline}
      title={
        hasTimeline
          ? "Adjustment layer — grades the base video underneath it"
          : "Import a video first"
      }
      onClick={addAdjustmentLayer}
      className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40"
    >
      + Adjustment
    </button>
  );
}
