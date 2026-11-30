"use client";

import { useEffect, useState } from "react";
import { initPersistence, onSaveError } from "../../engine/persist";
import { useLutStore } from "../../store/lutStore";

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
    void useLutStore.getState().load();
    initPersistence().then((restored) => {
      if (restored) show("Restored your last project.");
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!toast) return null;
  return (
    <div className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
      {toast}
    </div>
  );
}