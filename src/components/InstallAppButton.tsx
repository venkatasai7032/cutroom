"use client";

import { useInstallPrompt } from "../lib/useInstallPrompt";

/** "Install app" button shown on the landing page only when Chrome offers a PWA install. */
export function InstallAppButton() {
  const { prompt, installed } = useInstallPrompt();
  if (installed || !prompt) return null;

  return (
    <button
      onClick={() => {
        void prompt.prompt();
      }}
      className="rounded-lg border border-neutral-700 px-6 py-3 font-semibold text-neutral-200 transition hover:border-neutral-500"
    >
      Install app • యాప్ ఇన్స్టాల్ చేయండి
    </button>
  );
}
