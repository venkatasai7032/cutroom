"use client";

import { useEffect, useState } from "react";
import { initPersistence, onSaveError } from "../../engine/persist";
import { autoVersion } from "../../engine/versions";
import { useLutStore } from "../../store/lutStore";
import { useOnboardingStore } from "../../store/onboardingStore";
import { useLicenseStore } from "../../store/licenseStore";
import { useRecipeStore } from "../../store/recipeStore";
import {
  parseMarker,
  shouldRecover,
  snapshotDue,
  SESSION_KEY,
} from "../../lib/crashGuard";

export default function ProjectPersistence() {
  const [toast, setToast] = useState("");

  useEffect(() => {
    let alive = true;
    const show = (m: string) => {
      if (!alive) return;
      setToast(m);
      setTimeout(() => alive && setToast(""), 3500);
    };
    onSaveError(show);
    useOnboardingStore.getState().hydrate();
    useRecipeStore.getState().hydrate();
    void useLicenseStore.getState().hydrate();
    void useLutStore.getState().load();

    // Crash recovery: a marker survives an unclean exit. If it is recent, the
    // last session died, so say so and snapshot immediately.
    let crashed = false;
    try {
      crashed = shouldRecover(parseMarker(localStorage.getItem(SESSION_KEY)), Date.now());
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ openedAt: Date.now(), project: "default" })
      );
    } catch {
      // storage is optional
    }
    const closeMarker = () => {
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {
        // storage is optional
      }
    };
    window.addEventListener("pagehide", closeMarker);

    initPersistence().then((restored) => {
      if (crashed && restored) {
        show("Recovered your work after an unexpected close.");
        void autoVersion();
      } else if (restored) {
        show("Restored your last project.");
      }
    });

    // Version history: an automatic snapshot every minute and one when the tab
    // goes to the background, so a crash costs at most a minute of work.
    let lastSnapshot = Date.now();
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (!snapshotDue(lastSnapshot, Date.now())) return;
      lastSnapshot = Date.now();
      void autoVersion();
    }, 15_000);
    const onHide = () => {
      if (document.visibilityState === "hidden") void autoVersion();
    };
    document.addEventListener("visibilitychange", onHide);

    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", closeMarker);
    };
  }, []);

  if (!toast) return null;
  return (
    <div className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
      {toast}
    </div>
  );
}