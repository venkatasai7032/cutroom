"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void> };

/** Registers the service worker and offers an install button once Chrome says yes. */
export default function PwaRegister() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || !prompt) return null;

  return (
    <button
      onClick={() => {
        void prompt.prompt();
        setPrompt(null);
      }}
      className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-cyan-500 px-4 py-2 text-sm font-semibold text-neutral-950 shadow-lg sm:bottom-6"
    >
      Install Cutroom
    </button>
  );
}
