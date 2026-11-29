"use client";

import { useAiStore } from "../../store/aiStore";
import { preloadCutout } from "../../engine/cutout";

/**
 * Toggle for on-device AI background removal, with model download progress.
 * Works for main-track clips and for image / video layers.
 */
export default function CutoutControl({
  active,
  onChange,
  note = "Removes the background on this device. First use downloads a ~25 MB model.",
}: {
  active: boolean;
  onChange: (on: boolean) => void;
  note?: string;
}) {
  const status = useAiStore((s) => s.status);
  const progress = useAiStore((s) => s.progress);
  const device = useAiStore((s) => s.device);
  const error = useAiStore((s) => s.error);

  return (
    <div className="rounded border border-neutral-800 bg-neutral-900/60 p-2">
      <button
        onClick={() => {
          const next = !active;
          onChange(next);
          if (next) preloadCutout();
        }}
        className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-xs font-semibold ${
          active
            ? "bg-fuchsia-500 text-black"
            : "bg-neutral-800 hover:bg-neutral-700"
        }`}
      >
        <span>✂ AI remove background</span>
        <span className="text-[10px] uppercase opacity-80">
          {active ? "on" : "off"}
        </span>
      </button>

      {active && status === "loading" && (
        <div className="mt-2">
          <p className="mb-1 text-[11px] text-neutral-400">
            Loading model… {progress > 0 ? `${progress}%` : ""}
          </p>
          <div className="h-1 overflow-hidden rounded bg-neutral-800">
            <div
              className="h-full bg-fuchsia-400 transition-all"
              style={{ width: `${Math.max(4, progress)}%` }}
            />
          </div>
        </div>
      )}
      {active && status === "ready" && (
        <p className="mt-2 text-[11px] text-neutral-500">
          Model ready{device ? ` (${device})` : ""} — the effect also appears in
          the exported file.
        </p>
      )}
      {active && status === "error" && (
        <p className="mt-2 text-[11px] leading-snug text-red-400">
          Could not load the model: {error || "unknown error"}. Check your
          connection and try again.
        </p>
      )}
      {!active && (
        <p className="mt-2 text-[11px] leading-snug text-neutral-500">{note}</p>
      )}
    </div>
  );
}
