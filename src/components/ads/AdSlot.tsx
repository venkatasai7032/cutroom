"use client";

import { useEffect } from "react";
import { adsenseClientId, adsenseScriptUrl } from "../../lib/ads";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

let scriptPromise: Promise<void> | null = null;

function loadAdSenseScript(clientId: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.adsbygoogle) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve) => {
      const script = document.createElement("script");
      script.src = adsenseScriptUrl(clientId);
      script.async = true;
      script.crossOrigin = "anonymous";
      script.onload = () => resolve();
      script.onerror = () => resolve();
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * One ad unit. Currently used only inside the export dialog while a
 * video renders — shown to free and Premium users alike, and gone the
 * moment rendering finishes. Renders nothing until AdSense env vars
 * are configured (see src/lib/ads.ts).
 */
export default function AdSlot({
  slotId,
  className,
}: {
  /** AdSense ad-unit slot id; the unit renders nothing without one. */
  slotId?: string;
  className?: string;
}) {
  const clientId = adsenseClientId();
  const enabled = Boolean(clientId && slotId);

  useEffect(() => {
    if (!enabled || !clientId || !slotId) return;
    let alive = true;
    loadAdSenseScript(clientId).then(() => {
      if (!alive || !window.adsbygoogle) return;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // AdSense not ready (blocked/consent pending) — leave slot empty.
      }
    });
    return () => {
      alive = false;
    };
  }, [enabled, clientId, slotId]);

  if (!enabled) return null;

  return (
    <div className={className ?? ""} aria-label="Advertisement">
      <p className="mb-1 text-center text-[9px] tracking-widest text-neutral-600 uppercase">
        Ad
      </p>
      <ins
        className="adsbygoogle block min-h-[90px]"
        style={{ display: "block" }}
        data-ad-client={clientId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
