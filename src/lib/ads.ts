/**
 * Advertising (Google AdSense) configuration.
 *
 * Ads are OFF until the owner creates an AdSense account, gets the site
 * approved, creates ad units, and sets:
 *   NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX
 *   NEXT_PUBLIC_ADSENSE_SLOT_HOME=1234567890   (homepage unit 1)
 *   NEXT_PUBLIC_ADSENSE_SLOT_HOME_2=1234567890 (homepage unit 2)
 *   NEXT_PUBLIC_ADSENSE_SLOT_PROJECTS=1234567890
 * at build time (these are `NEXT_PUBLIC_*`, so changing them needs a
 * rebuild/redeploy). Premium users never see ads — ad-free is part of
 * the Premium perk, enforced in the AdSlot component.
 */

export type AdSenseEnv = {
  client?: string;
};

const CLIENT_RE = /^ca-pub-\d{8,}$/;

/** True for a plausible AdSense publisher id (`ca-pub-…`). */
export function isValidAdsenseClient(id: string | null | undefined): boolean {
  return typeof id === "string" && CLIENT_RE.test(id.trim());
}

/**
 * The configured AdSense publisher id, or "" when unset/invalid.
 * Env is read literally so Next inlines it at build time; tests can
 * inject an env record instead.
 */
export function adsenseClientId(
  env: AdSenseEnv = {
    client: process.env.NEXT_PUBLIC_ADSENSE_CLIENT,
  },
): string {
  const id = (env.client ?? "").trim();
  return isValidAdsenseClient(id) ? id : "";
}

/** Ads render only with a valid publisher id (slots checked per unit). */
export function adsEnabled(env?: AdSenseEnv): boolean {
  return adsenseClientId(env) !== "";
}

/** Script URL for the AdSense loader for a publisher id. */
export function adsenseScriptUrl(clientId: string): string {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
}
