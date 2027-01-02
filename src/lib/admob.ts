/**
 * AdMob (in-app ads) configuration for the native Android app.
 *
 * Google does not allow web AdSense tags inside a packaged app's
 * WebView, so the Capacitor Android build shows an AdMob banner
 * during export instead. The owner creates the app + banner ad unit
 * in admob.google.com and sets:
 *   NEXT_PUBLIC_ADMOB_APP_ID_ANDROID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
 *   NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID=ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ
 * The App ID must ALSO be in android/app/src/main/res/values/strings.xml
 * as `admob_app_id` (native side, cannot read env). Until a real banner
 * unit id is set the native side shows nothing; the web build keeps the
 * AdSense slot from src/lib/ads.ts.
 */
export type AdMobEnv = {
  appId?: string;
  bannerUnitId?: string;
};

/** Google's official demo ids — safe for testing, never for revenue. */
export const ADMOB_TEST_APP_ID_ANDROID =
  "ca-app-pub-3940256099942544~3347511713";
export const ADMOB_TEST_BANNER_ANDROID =
  "ca-app-pub-3940256099942544/6300978111";

const APP_ID_RE = /^ca-app-pub-\d{10,}~\d+$/;
const BANNER_RE = /^ca-app-pub-\d{10,}\/\d+$/;

export function isValidAdMobAppId(id: string | null | undefined): boolean {
  return typeof id === "string" && APP_ID_RE.test(id.trim());
}

export function isValidAdMobBannerUnitId(
  id: string | null | undefined,
): boolean {
  return typeof id === "string" && BANNER_RE.test(id.trim());
}

/** Configured AdMob *application* id, or "" when unset/invalid. */
export function admobAppId(
  env: AdMobEnv = {
    appId: process.env.NEXT_PUBLIC_ADMOB_APP_ID_ANDROID,
  },
): string {
  const id = (env.appId ?? "").trim();
  return isValidAdMobAppId(id) ? id : "";
}

/** Configured AdMob banner ad-unit id, or "" when unset/invalid. */
export function admobBannerUnitId(
  env: AdMobEnv = {
    bannerUnitId: process.env.NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID,
  },
): string {
  const id = (env.bannerUnitId ?? "").trim();
  return isValidAdMobBannerUnitId(id) ? id : "";
}

/** Native ads can show only with a valid banner ad-unit id. */
export function adMobConfigured(env?: AdMobEnv): boolean {
  return admobBannerUnitId(env) !== "";
}
