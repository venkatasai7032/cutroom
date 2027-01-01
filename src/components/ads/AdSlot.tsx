"use client";

import { useEffect } from "react";
import { adsenseClientId, adsenseScriptUrl } from "../../lib/ads";
import { usePremiumStore } from "../../store/premiumStore";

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

export default function AdSlot({
  slotId,
  className,
}: {
  /** AdSense ad-unit slot id; the unit renders nothing without one. */
  slotId?: string;
  className?: string;
}) {
  const premiumActive = usePremiumStore((s) => s.isActive());
  const clientId = adsenseClientId();
  const enabled = Boolean(clientId && slotId) && !premiumActive;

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
