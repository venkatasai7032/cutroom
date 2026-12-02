"use client";

import type { ModelInfo } from "../../lib/modelConsent";

export function ModelDownloadDialog({
  model,
  onConfirm,
  onCancel,
}: {
  model: ModelInfo;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-dl-title"
    >
      <div className="w-full max-w-sm rounded-xl border border-neutral-800 bg-neutral-900 p-5 text-neutral-100 shadow-2xl">
        <h3 id="model-dl-title" className="text-base font-semibold">
          Download {model.name}?
        </h3>
        <p className="mt-2 text-sm text-neutral-300">
          Size: <span className="font-medium text-white">{model.size}</span>. Download once, works
          offline afterwards. Wi-Fi recommended.
        </p>
        <p className="mt-1 text-xs text-neutral-400">
          Downloaded once from Hugging Face to your device. Your videos never leave your device.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-neutral-700 px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-cyan-400 px-3 py-1.5 text-sm font-semibold text-black hover:bg-cyan-300"
          >
            Download
          </button>
        </div>
      </div>
    </div>
  );
}
