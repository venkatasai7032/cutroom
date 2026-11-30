"use client";

import { useEffect } from "react";
import { hydratePresets, listFxPresets, registerFxPreset } from "../../lib/plugins";

type CutroomApi = {
  version: string;
  registerLook: (preset: Parameters<typeof registerFxPreset>[0]) => void;
  looks: () => ReturnType<typeof listFxPresets>;
};

/** Exposes the small, documented plugin surface on `window.Cutroom`. */
export default function PluginBridge() {
  useEffect(() => {
    hydratePresets();
    const w = window as unknown as { Cutroom?: CutroomApi };
    if (w.Cutroom) return;
    w.Cutroom = {
      version: "1.0",
      registerLook: (preset) => {
        registerFxPreset(preset);
      },
      looks: () => listFxPresets(),
    };
    return () => {
      delete (window as unknown as { Cutroom?: CutroomApi }).Cutroom;
    };
  }, []);
  return null;
}
