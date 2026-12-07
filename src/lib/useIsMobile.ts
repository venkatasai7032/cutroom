"use client";

import { useSyncExternalStore } from "react";

export function useIsMobile(query = "(max-width: 767px)") {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}
