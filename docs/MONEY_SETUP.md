# Money setup — ads & Premium payments (owner checklist)

Two revenue rails for Cutroom, both ready in code and waiting only on
external accounts. **Never share bank details, PAN, passwords or OTPs
with anyone (including chat/AI)** — they go only into the provider's own
website over HTTPS.

## 1. Ads (Google AdSense)

App-side ready: `src/lib/ads.ts` + `src/components/ads/AdSlot.tsx`.
Ads render **only** when env vars are set, and only in one place: the
export dialog, while a video is rendering next to the progress
percentage. Free and Premium users see them equally; the ad disappears
when rendering finishes, and exporting is never slowed to extend it.
Cutroom ships as an app only — there is no marketing website, so there
are no homepage/page ads. (For a Play Store native build, Google
requires AdMob in-app ads instead of web AdSense tags in a WebView —
swap the network then, keeping the same export-dialog placement.)

Steps for the owner:

1. Deploy the site on your own domain first (AdSense rejects
   `vercel.app` preview domains in most cases) and confirm the
   `/privacy` page loads.
2. Create an account at <https://adsense.google.com> with a Google
   account; add your domain and request review (approval can take
   days to ~2 weeks).
3. After approval, copy your publisher id (`ca-pub-…`) and create one
   **responsive/display** ad unit for the export dialog.
4. Set in the hosting dashboard (Vercel → Settings → Environment
   Variables) and redeploy:
   - `NEXT_PUBLIC_ADSENSE_CLIENT`
   - `NEXT_PUBLIC_ADSENSE_SLOT_EXPORT`
5. AdSense payouts: add your bank account + tax info inside AdSense
   when earnings cross its threshold, and verify your identity/address
   (PIN by post) before the payment threshold.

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
