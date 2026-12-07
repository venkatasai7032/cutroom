"use client";

import { useEffect } from "react";
import { useInstallPrompt } from "../../lib/useInstallPrompt";
import { useIsMobile } from "../../lib/useIsMobile";

/** Registers the service worker and offers an install button once Chrome says yes.
 *  Hidden on mobile editor — the landing + Projects pages keep their own install prompt. */
export default function PwaRegister() {
  const { prompt, installed } = useInstallPrompt();
  const isMobile = useIsMobile();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  if (isMobile || installed || !prompt) return null;

  return (
    <button
      onClick={() => {
        void prompt.prompt();
      }}
      className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-cyan-500 px-4 py-2 text-sm font-semibold text-neutral-950 shadow-lg sm:bottom-6"
    >
      Install Cutroom
    </button>
  );
}
