"use client";

import { useProjectStore } from "../../store/projectStore";
import ProxyPanel from "./ProxyPanel";
import PreviewGuides from "./PreviewGuides";

export default function PreviewQuality() {
  const fast = useProjectStore((s) => s.fastPreview);
  const setFast = useProjectStore((s) => s.setFastPreview);
  const softness = useProjectStore((s) => s.previewSoftness);
  const setSoftness = useProjectStore((s) => s.setPreviewSoftness);
  return (
    <div className="rounded border border-neutral-800 p-2">
      <label className="flex items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={fast}
          onChange={(e) => setFast(e.target.checked)}
          className="mt-0.5 accent-cyan-400"
        />
        <span>
          <span className="font-semibold">Fast proxy preview</span>
          <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500">
            Plays at up to 854px wide and skips LUT, cutout and mask rendering
            while you edit. Exports always use the full resolution.
          </span>
        </span>
      </label>
      <div className="mt-2 flex items-center justify-between border-t border-neutral-800 pt-2">
        <PreviewGuides />
        <span className="text-[10px] text-neutral-600">Grid &amp; title safe</span>
      </div>
      <div className="mt-2 border-t border-neutral-800 pt-2">
        <ProxyPanel />
      </div>
      <label className="mt-2 block border-t border-neutral-800 pt-2 text-xs">
        <span className="flex justify-between text-neutral-500">
          <span>Preview softness</span>
          <span>{softness.toFixed(1)}</span>
        </span>
        <input
          type="range"
          min={0}
          max={3}
          step={0.5}
          value={softness}
          onChange={(e) => setSoftness(Number(e.target.value))}
          className="w-full accent-cyan-400"
        />
        <span className="block text-[10px] leading-snug text-neutral-600">
          Blurs only the preview to keep playback light. The export renders at
          full sharpness.
        </span>
      </label>
    </div>
  );
}
