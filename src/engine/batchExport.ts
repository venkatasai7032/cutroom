"use client";

/**
 * Batch export: render the same project in several aspect ratios one after the
 * other (Reels + feed + YouTube), so a creator gets every version in one go.
 */
import { exportProject } from "./exporter";
import { bitrateFor, exportFileName, type QualityId } from "../lib/exportQuality";
import type { AspectId } from "../lib/aspect";
import { useProjectStore } from "../store/projectStore";
import { useEditorStore } from "../store/editorStore";

export type BatchJob = { aspect: AspectId; label: string };

export const BATCH_ASPECTS: BatchJob[] = [
  { aspect: "9:16", label: "Reels / Shorts" },
  { aspect: "1:1", label: "Feed square" },
  { aspect: "4:5", label: "Instagram portrait" },
  { aspect: "16:9", label: "YouTube / Landscape" },
];

export type BatchProgress = {
  index: number;
  count: number;
  aspect: AspectId;
  phase: string;
  progress: number;
};

export type BatchOutput = {
  aspect: AspectId;
  fileName: string;
  blob: Blob | null;
  error?: string;
};

export async function runBatchExport(opts: {
  aspects: AspectId[];
  shortSide: number;
  fps: number;
  quality: QualityId;
  onProgress?: (p: BatchProgress) => void;
  isCancelled?: () => boolean;
}): Promise<BatchOutput[]> {
  const { aspects, shortSide, fps, quality, onProgress, isCancelled } = opts;
  const project = useProjectStore.getState();
  const originalAspect = project.aspect;
  const bitrate = bitrateFor(shortSide, fps, quality);
  const out: BatchOutput[] = [];
  useEditorStore.getState().setPlaying(false);

  for (let i = 0; i < aspects.length; i++) {
    const aspect = aspects[i]!;
    if (isCancelled?.()) break;
    const fileName = exportFileName(shortSide, "mp4", aspect);
    useProjectStore.getState().setAspect(aspect);
    try {
      const { blob } = await exportProject({
        shortSide,
        fps,
        format: "mp4",
        bitrate,
        onProgress: (_done, total, phase) =>
          onProgress?.({
            index: i,
            count: aspects.length,
            aspect,
            phase,
            progress: total > 0 ? Math.min(1, _done / total) : 0,
          }),
        isCancelled: () => isCancelled?.() ?? false,
      });
      out.push({ aspect, fileName, blob });
    } catch (e) {
      out.push({
        aspect,
        fileName,
        blob: null,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  useProjectStore.getState().setAspect(originalAspect);
  return out;
}

/** Hands each rendered file to the browser's downloader. */
export function downloadBatch(results: BatchOutput[]): number {
  let n = 0;
  for (const r of results) {
    if (!r.blob) continue;
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    n++;
  }
  return n;
}
