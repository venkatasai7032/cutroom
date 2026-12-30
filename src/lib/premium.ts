/**
 * Cutroom Premium — $1/month for power features. Basic editing is
 * always free; Premium unlocks the heavy AI/workflow tools
 * (Long→Shorts wizard, batch export, Roto Brush).
 *
 * Entitlement is stored on-device (31-day pass). Checkout runs on an
 * external payment provider (Lemon Squeezy / Stripe payment link);
 * after paying, the provider redirects back to `/editor?premium=success`
 * which activates the pass. Set `NEXT_PUBLIC_PREMIUM_CHECKOUT_URL` at
 * build time to the provider's checkout URL.
 *
 * NOTE (v1 honesty): enforcement is client-side. A determined user can
 * flip the local flag. Server-verified receipts (provider webhook →
 * signed pass via a Cloudflare Pages Function) are the planned upgrade
 * once a provider account exists — editing itself stays free either way.
 */

export const PREMIUM_PRICE_LABEL = "$1";
export const PREMIUM_PERIOD_LABEL = "month";
export const PREMIUM_DAYS = 31;
const DAY_MS = 24 * 60 * 60 * 1000;

export type PremiumFeatureId =
  | "longs-shorts"
  | "batch-export"
  | "roto-brush"
  | "captions"
  | "voice"
  | "effects"
  | "caption-styles";

export const PREMIUM_FEATURES: {
  id: PremiumFeatureId;
  name: string;
  blurb: string;
}[] = [
  {
    id: "longs-shorts",
    name: "Long video → Shorts wizard",
    blurb: "Turn one long video into many vertical Shorts automatically.",
  },
  {
    id: "batch-export",
    name: "Batch export",
    blurb: "Render every project version in one go.",
  },
  {
    id: "roto-brush",
    name: "Roto Brush masks",
    blurb: "Paint-perfect subject masks for cutouts and blur backgrounds.",
  },
  {
    id: "captions",
    name: "Auto captions + Tenglish",
    blurb: "Karaoke auto-captions in 8 languages, plus Roman-Telugu (Tenglish) mode.",
  },
  {
    id: "voice",
    name: "Neural voices",
    blurb: "Kokoro + Telugu Piper + MMS narration rendered onto your timeline.",
  },
  {
    id: "effects",
    name: "Effects & VFX",
    blurb: "One-tap effect presets and all 42 procedural VFX overlays.",
  },
  {
    id: "caption-styles",
    name: "Pro caption styles",
    blurb: "Viral Pop, Hormozi, MrBeast and more trending caption packs.",
  },
];

export const PREMIUM_CHECKOUT_URL =
  process.env.NEXT_PUBLIC_PREMIUM_CHECKOUT_URL ?? "";

/** True when the stored expiry is in the future. */
export function isPremiumActive(
  expiresAt: number | null,
  now: number = Date.now(),
): boolean {
  return typeof expiresAt === "number" && expiresAt > now;
}

/** Expiry timestamp for a fresh pass starting at `now`. */
export function premiumExpiryFrom(now: number = Date.now()): number {
  return now + PREMIUM_DAYS * DAY_MS;
}

/** Days remaining (rounded up), 0 when inactive/expired. */
export function premiumDaysLeft(
  expiresAt: number | null,
  now: number = Date.now(),
): number {
  if (!isPremiumActive(expiresAt, now)) return 0;
  return Math.ceil(((expiresAt as number) - now) / DAY_MS);
}

/**
 * Parse the payment-provider return redirect. Providers are configured
 * to send users back to `/editor?premium=success` after checkout.
 */
export function premiumRedirectSucceeded(search: string): boolean {
  try {
    return new URLSearchParams(search).get("premium") === "success";
  } catch {
    return false;
  }
}
