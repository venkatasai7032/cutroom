"use client";

import { useAiStore } from "../../store/aiStore";
import { preloadCutout } from "../../engine/cutout";
import { useModelConsent } from "../../lib/useModelConsent";
import { ModelDownloadDialog } from "./ModelDownloadDialog";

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
  const { model, ready, dialogOpen, request, onConfirm, onCancel } =
    useModelConsent("modnet");

  async function handleToggle() {
    const next = !active;
    if (next) {
      const consented = await request();
      if (!consented) return; // user cancelled — abort cleanly
      onChange(true);
      preloadCutout();
    } else {
      onChange(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-2">
      <button
        onClick={handleToggle}
        className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-xs font-semibold ${
          active
            ? "bg-fuchsia-500 text-black"
            : "bg-white/[0.06] hover:bg-white/[0.1]"
        }`}
      >
        <span>✂ AI remove background</span>
        <span className="text-[10px] uppercase opacity-80">
          {active ? "on" : "off"}
        </span>
        {ready && !active && (
          <span className="ml-2 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
            • Ready offline
          </span>
        )}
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

      {dialogOpen && (
        <ModelDownloadDialog
          model={model}
          onConfirm={async () => {
            onConfirm();
            handleToggle();
          }}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}
