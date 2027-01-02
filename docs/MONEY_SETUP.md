# Money setup — ads only (owner checklist)

Cutroom is fully free — there is no Premium plan and no in-app
payments. Revenue comes only from ads shown during export (AdMob in
the app, AdSense fallback on web), ready in code and waiting only on
external accounts. **Never share bank details, PAN, passwords or OTPs
with anyone (including chat/AI)** — payout details go only into
AdMob's/AdSense's own payments pages over HTTPS.

## 1. Ads — AdMob in the app (AdSense fallback on web)

Cutroom ships as an app only, and Google does not allow web AdSense
tags inside a packaged app's WebView. So:

- **Android app (Capacitor):** AdMob banner during export, via
  `@capacitor-community/admob` (`src/components/ads/ExportAd.tsx`).
  Consent is requested first; the banner appears only when ads may be
  requested, and is removed when rendering finishes.
- **Web/PWA build:** the AdSense slot in the same export dialog
  (`src/lib/ads.ts`), unchanged.
- Every user sees ads equally, only while rendering.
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
