"use client";

import { useProjectStore } from "../../store/projectStore";

export default function PreviewQuality() {
  const fast = useProjectStore((s) => s.fastPreview);
  const setFast = useProjectStore((s) => s.setFastPreview);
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
    </div>
  );
}
