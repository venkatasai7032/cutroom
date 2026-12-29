"use client";

import { useExportStore, markedRange } from "../../store/exportStore";

/**
 * Toggles preview looping. With a marked in/out range the loop stays
 * inside it; otherwise the whole timeline loops.
 */
export default function LoopToggleButton({ className }: { className?: string }) {
  const loopEnabled = useExportStore((s) => s.loopEnabled);
  const setLoopEnabled = useExportStore((s) => s.setLoopEnabled);
  const rangeIn = useExportStore((s) => s.rangeIn);
  const rangeOut = useExportStore((s) => s.rangeOut);
  const hasRange = markedRange({ rangeIn, rangeOut }) !== null;
  return (
    <button
      onClick={() => setLoopEnabled(!loopEnabled)}
      className={
        className ??
        "shrink-0 whitespace-nowrap rounded bg-neutral-800 px-2.5 py-1.5 text-xs text-neutral-200 hover:bg-neutral-700"
      }
      aria-pressed={loopEnabled}
      title={
        loopEnabled
          ? hasRange
            ? "Looping the marked range — click to stop looping"
            : "Looping the whole timeline — click to stop looping"
          : hasRange
            ? "Loop the marked range during playback"
            : "Loop the whole timeline during playback (mark I/O to loop a section)"
      }
    >
      {hasRange ? "Loop range" : "Loop"}
      {loopEnabled ? " • on" : ""}
    </button>
  );
}
