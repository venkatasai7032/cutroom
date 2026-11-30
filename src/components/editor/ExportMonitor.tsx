"use client";

import { useExportStore } from "../../store/exportStore";

/**
 * Floating export status. The export itself lives in a store, so it keeps going
 * while you close the dialog, scrub the timeline or scroll around.
 */
export default function ExportMonitor() {
  const { running, progress, phase, error, url, fileName, paused } =
    useExportStore();
  const cancel = useExportStore((s) => s.cancel);
  const togglePause = useExportStore((s) => s.togglePause);
  const dismiss = useExportStore((s) => s.dismiss);

  if (!running && !url && !error) return null;

  return (
    <div className="fixed bottom-3 right-3 z-[60] w-60 rounded-lg border border-neutral-700 bg-neutral-950/95 p-2.5 text-xs text-neutral-100 shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-semibold">
          {running
            ? paused
              ? "Export paused"
              : "Exporting…"
            : error
              ? "Export failed"
              : "Export ready"}
        </span>
        <span className="text-[10px] text-neutral-500">
          {running ? `${Math.round(progress * 100)}%` : ""}
        </span>
      </div>
      {running && (
        <div className="mt-1.5 h-1 overflow-hidden rounded bg-neutral-800">
          <div
            className="h-full bg-cyan-400 transition-[width]"
            style={{ width: `${Math.max(2, Math.round(progress * 100))}%` }}
          />
        </div>
      )}
      <p className="mt-1 truncate text-[10px] text-neutral-500">
        {error || phase || fileName}
      </p>
      <div className="mt-2 flex gap-1">
        {running ? (
          <>
            <button
              onClick={togglePause}
              className="flex-1 rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
            >
              {paused ? "Resume" : "Pause"}
            </button>
            <button
              onClick={cancel}
              className="flex-1 rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            {url && (
              <a
                href={url}
                download={fileName}
                className="flex-1 rounded bg-cyan-500 px-2 py-1 text-center text-[11px] font-semibold text-neutral-950"
              >
                Download
              </a>
            )}
            <button
              onClick={dismiss}
              className="flex-1 rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
            >
              Dismiss
            </button>
          </>
        )}
      </div>
    </div>
  );
}
