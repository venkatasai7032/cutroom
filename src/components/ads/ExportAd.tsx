"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import AdSlot from "./AdSlot";
import { admobBannerUnitId } from "../../lib/admob";

/**
 * The one ad placement: while a video renders in the export dialog.
 *
 * Native app (Capacitor Android): shows an AdMob anchored adaptive
 * banner (a native view pinned to the bottom of the screen) after the
 * consent check, and removes it when the dialog's busy state ends.
 * Web/PWA build: falls back to the AdSense slot (AdSlot).
 *
 * Ads never break or block exporting — every native call is guarded,
 * and failures simply leave the space empty.
 */
export default function ExportAd() {
  const [native] = useState(
    () => typeof window !== "undefined" && Capacitor.isNativePlatform(),
  );
  const bannerUnitId = admobBannerUnitId();

  useEffect(() => {
    if (!native || !bannerUnitId) return;
    let cancelled = false;
    void (async () => {
      try {
        const { AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize } =
          await import("@capacitor-community/admob");
        let consent = await AdMob.requestConsentInfo();
        if (
          consent.isConsentFormAvailable &&
          consent.status === AdmobConsentStatus.REQUIRED
        ) {
          consent = await AdMob.showConsentForm();
        }
        if (!consent.canRequestAds || cancelled) return;
        await AdMob.initialize();
        if (cancelled) return;
        await AdMob.showBanner({
          adId: bannerUnitId,
          adSize: BannerAdSize.ADAPTIVE_BANNER,
          position: BannerAdPosition.BOTTOM_CENTER,
          margin: 0,
        });
      } catch {
        // No banner — exporting continues unaffected.
      }
    })();
    return () => {
      cancelled = true;
      void import("@capacitor-community/admob")
        .then((m) => m.AdMob.removeBanner())
        .catch(() => {});
    };
  }, [native, bannerUnitId]);

  if (native) return null;

  return (
    <AdSlot
      slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_EXPORT}
      className="mt-3"
    />
  );
}
