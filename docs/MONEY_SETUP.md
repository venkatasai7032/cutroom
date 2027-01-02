# Money setup — ads & Premium payments (owner checklist)

Two revenue rails for Cutroom, both ready in code and waiting only on
external accounts. **Never share bank details, PAN, passwords or OTPs
with anyone (including chat/AI)** — they go only into the provider's own
website over HTTPS.

## 1. Ads — AdMob in the app (AdSense fallback on web)

Cutroom ships as an app only, and Google does not allow web AdSense
tags inside a packaged app's WebView. So:

- **Android app (Capacitor):** AdMob banner during export, via
  `@capacitor-community/admob` (`src/components/ads/ExportAd.tsx`).
  Consent is requested first; the banner appears only when ads may be
  requested, and is removed when rendering finishes.
- **Web/PWA build:** the AdSense slot in the same export dialog
  (`src/lib/ads.ts`), unchanged.
- Free and Premium users see ads equally, only while rendering.
  Exporting is never slowed to extend ad time.

### Owner process in AdMob (account already exists)

1. Open <https://admob.google.com> → **Apps** → **Add app**.
2. Platform **Android**, app linked to Play Store? Choose **No** for
   now (switch after the Play listing exists).
3. App name `Cutroom`, **package name `com.cutroom.app`** (must match
   `android/app/build.gradle` `applicationId`), category video/photo.
4. AdMob shows your **App ID** (`ca-app-pub-…~…`) — copy it.
   It must match `admob_app_id` in
   `android/app/src/main/res/values/strings.xml` (a Google TEST id is
   committed there for dev builds — replace before release).
5. **Monetize → Ad units → + Create ad unit → Banner**, name it
   `Export banner`, format **Anchored adaptive**, create. Copy the
   **Ad Unit ID** (`ca-app-pub-…/…`).
6. Send both IDs to the developer (they are not secrets — they appear
   in every ad request) to set:
   - `NEXT_PUBLIC_ADMOB_APP_ID_ANDROID` (hosting env, for app-side checks)
   - `NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID` (hosting env)
   - `admob_app_id` in `strings.xml` (native side), then `npx cap sync android`
     and a release build.
7. **Payments:** in AdMob → Payments, complete the payments profile
   (tax info, then bank account) when prompted. Payouts have a
   **$100 threshold** and arrive monthly after verification — bank
   details go only into AdMob's own pages.
8. Before the Play Store release, host an **app-ads.txt** file on your
   developer domain listing your AdMob publisher id (AdMob → Apps →
   app-ads.txt shows the exact line).

Test builds keep working with no ids at all: no banner unit id means
no native ads, and exporting is unaffected either way.

## 2. Premium payments

App-side ready: `$1/month`, `$5/6 months`, `$9/year` plans in
`src/lib/premium.ts`; the upgrade sheet opens the checkout URL for the
selected plan, and the provider must return the buyer to:

```
https://YOUR-DOMAIN/editor?premium=success&plan=monthly
https://YOUR-DOMAIN/editor?premium=success&plan=halfyear
https://YOUR-DOMAIN/editor?premium=success&plan=yearly
```

Provider choice (checked Dec 2026):

- **Lemon Squeezy — skip for now.** It stopped accepting new sign-ups
  and announces a shutdown on 31 Mar 2027; Indian bank payout also
  depends on a pre-approved Stripe account.
- **Gumroad — start here.** Signup is instant, India is a supported
  **bank payout country in INR** (weekly/monthly/quarterly, Tuesdays),
  sales held ≥7 days, minimum payout **$100**. Needs a government
  photo ID + proof of Indian residence. Fee ≈10% + $0.50 per sale plus
  card processing (~2.9% + $0.30).
- **Paddle — graduate later.** Merchant-of-record for SaaS
  subscriptions at 5% + $0.50, supports UPI (incl. Autopay) for Indian
  buyers, monthly payouts by the 15th, minimum $100, wire/Payoneer;
  requires store approval. Lower fee once volume grows.

Steps for the owner (once, ~30 minutes):

1. Create the provider account (email + email verification). Keep the
   password unique; enable 2FA.
2. Identity/KYC on the provider site: legal name exactly as on
   PAN/bank, date of birth, address, and a government photo ID
   (PAN/Aadhaar) upload — **on the provider site only**.
3. Payout method: add your Indian bank account — account holder name,
   account number and **IFSC** (from your passbook/bank app) — again
   only on the provider site. For Gumroad, INR bank payout needs no
   Payoneer/Wise.
4. Create 3 subscription products: **$1/month**, **$5/6 months**,
   **$9/year**. For each product set the success/redirect URL above
   with its `plan=` value.
5. Copy each product's checkout link into hosting env vars
   (`NEXT_PUBLIC_PREMIUM_CHECKOUT_URL_MONTHLY` / `_HALF_YEAR` /
   `_YEARLY`), redeploy, and do one real test purchase end-to-end:
   Premium sheet → checkout → back on `/editor?premium=success&plan=…`
   → Premium active with the right duration.
6. Know the thresholds before launch: first money arrives after the
   holding period + $100 minimum payout — early revenue accumulates
   in the provider balance, which is normal.

Note: the current entitlement is a client-side v1 (expiry stored on
the buyer's device). When volume grows, move to provider webhooks +
signed passes; the checkout URLs/env contract stays the same.
