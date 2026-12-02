"use client";

import { create } from "zustand";
import { exportGif, exportProject } from "../engine/exporter";
import { useEditorStore } from "./editorStore";

export type ExportRequest = {
  shortSide: number;
  fps: number;
  format: "mp4" | "webm" | "gif";
  bitrate: number;
  fileName: string;
  /** Only this portion of the timeline, in seconds. */
  range?: { start: number; end: number } | null;
  /** When set, the encoded output is streamed straight to this writable
   *  (e.g. a `showSaveFilePicker` file stream) instead of being held in RAM.
   *  GIF exports ignore it and always return a Blob. */
  outputStream?: WritableStream<Uint8Array>;
};

type ExportState = {
  /** In / out marks at the playhead, in seconds (null = not set). */
  rangeIn: number | null;
  rangeOut: number | null;
  markIn: (t: number) => void;
  markOut: (t: number) => void;
  clearRange: () => void;
  running: boolean;
  progress: number;
  phase: string;
  error: string;
  url: string | null;
  fileName: string;
  paused: boolean;
  start: (req: ExportRequest) => void;
  cancel: () => void;
  togglePause: () => void;
  dismiss: () => void;
};

/** Flags live outside React so the render loop sees them instantly. */
let cancelled = false;
let paused = false;

/**
 * Export runs in this store rather than inside the dialog, so closing the
 * dialog (or scrolling the editor) never stops the render. A float monitor
 * shows progress until it finishes.
 */
export const useExportStore = create<ExportState>((set, get) => ({
  rangeIn: null,
  rangeOut: null,
  markIn: (t) => set({ rangeIn: Math.max(0, t) }),
  markOut: (t) => set({ rangeOut: Math.max(0, t) }),
  clearRange: () => set({ rangeIn: null, rangeOut: null }),
  running: false,
  progress: 0,
  phase: "",
  error: "",
  url: null,
  fileName: "",
  paused: false,

  start: (req) => {
    if (get().running) return;
    const prev = get().url;
    if (prev) URL.revokeObjectURL(prev);
    cancelled = false;
    paused = false;
    set({
      running: true,
      progress: 0,
      phase: req.format === "gif" ? "Preparing GIF" : "Preparing videos",
      error: "",
      url: null,
      fileName: req.fileName,
      paused: false,
    });
    useEditorStore.getState().setPlaying(false);

    const onProgress = (done: number, total: number, phase: string) =>
      set({ progress: total > 0 ? Math.min(1, done / total) : 0, phase });

    const run = async () => {
      try {
        const blob =
          req.format === "gif"
            ? await exportGif({
                width: 440,
                fps: 12,
                range: req.range ?? null,
                onProgress,
                isCancelled: () => cancelled,
                isPaused: () => paused,
              })
            : await exportProject({
                shortSide: req.shortSide,
                fps: req.fps,
                format: req.format,
                bitrate: req.bitrate,
                range: req.range ?? null,
                onProgress,
                isCancelled: () => cancelled,
                isPaused: () => paused,
                outputStream: req.outputStream,
              });
        if (blob) {
          const url = URL.createObjectURL(blob);
          set({ url, progress: 1, phase: "Done" });
          const a = document.createElement("a");
          a.href = url;
          a.download = req.fileName;
          a.click();
        } else {
          // `exportProject` returns `null` both when the export was cancelled
          // and when it was streamed straight to a file (no Blob). A
          // non-cancelled null result means it was saved to the picked file.
          set({
            phase: cancelled
              ? "Cancelled"
              : "Saved to file",
          });
        }
      } catch (e) {
        set({
          error: e instanceof Error ? e.message : String(e),
          phase: "Export failed",
        });
      } finally {
        set({ running: false, paused: false });
      }
    };
    void run();
  },

  cancel: () => {
    cancelled = true;
    set({ phase: "Cancelling…" });
  },

  togglePause: () => {
    paused = !paused;
    set({ paused });
  },

  dismiss: () => {
    const url = get().url;
    if (url) URL.revokeObjectURL(url);
    set({ url: null, progress: 0, phase: "", error: "" });
  },
}));

/** The marked portion, normalised, once it is long enough to be meaningful. */
export function markedRange(state: {
  rangeIn: number | null;
  rangeOut: number | null;
}): { start: number; end: number } | null {
  if (state.rangeIn === null || state.rangeOut === null) return null;
  const start = Math.min(state.rangeIn, state.rangeOut);
  const end = Math.max(state.rangeIn, state.rangeOut);
  if (end - start <= 0.3) return null;
  return { start, end };
}
