# Cutroom — Google Play Store Release Guide

## 1. Signed AAB Build Steps

1. Generate a release keystore (once, keep it safe — never commit it):
   ```bash
   keytool -genkey -v -keystore release.keystore -alias cutroom -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Copy `keystore.properties.example` to `keystore.properties` and fill in your passwords.
3. Bump `versionCode` (integer, +1 each release) and `versionName` (e.g. `"1.0.1"`) in `android/app/build.gradle`.
4. Build the web bundle, sync Capacitor, and build the signed AAB:
   ```bash
   npm run build
   npx cap sync android
   cd android && ./gradlew bundleRelease
   ```
   Output: `android/app/build/outputs/bundle/release/app-release.aab`

---

## 2. Data Safety Form Answers

- **Does your app collect or share any of the required user data types?** → **No**
- **Is all of the user data collected by your app encrypted in transit?** → Not applicable (no data collected)
- **Third-party SDKs:** None (no analytics, no ads, no crash reporting SDKs)
- **Permissions justification:**
  - `CAMERA` & `RECORD_AUDIO`: Used only locally when the user records a voiceover or camera clip inside the editor. Never transmitted.
  - `READ_MEDIA_VIDEO`, `READ_MEDIA_IMAGES`, `READ_MEDIA_AUDIO` (and `READ_EXTERNAL_STORAGE` on Android ≤ 12): Used only to import media files chosen by the user.
  - `INTERNET`: Used only to download optional on-device AI models (e.g. Whisper) from Hugging Face when the user explicitly confirms the download.

---

## 3. Content Rating Notes

- **Category:** Video Players & Editors
- **Target audience:** General (Everyone / PEGI 3)
- **User-generated content:** Edited locally on device; no sharing/social feed inside the app.

---

## 4. Store Listing Text

### English
- **Title (≤ 30 chars):** `Cutroom — Free Video Editor` (27 chars)
- **Short description (≤ 80 chars):** `100% free, no watermark, offline video editor with AI captions & 4K export.` (75 chars)
- **Full description:**
  Cutroom is a 100% free, privacy-first video editor that runs completely on your device. No watermark, no signup, no cloud uploads — your videos never leave your phone.

  Features:
  • Multi-track timeline: trim, split, speed ramps, keyframes & custom bezier easing
  • AI Auto Captions & Karaoke subtitles (on-device Whisper, works offline after download)
  • Auto cut silence, beat sync, auto reframe (16:9 to 9:16 Reels/Shorts)
  • Rich text engine with Telugu & Hindi font support, outlines, shadows & presets
  • 20+ cinematic looks, blend modes, masks & chroma key
  • Export up to 4K 60fps MP4 with zero watermark

### Telugu (తెలుగు)
- **Title (≤ 30 chars):** `Cutroom — ఉచిత వీడియో ఎడిటర్` (28 chars)
- **Short description (≤ 80 chars):** `100% ఉచితం, వాటర్‌మార్క్ లేదు. మీ ఫోన్‌లోనే AI క్యాప్షన్స్ & 4K ఎక్స్‌పోర్ట్.` (76 chars)
- **Full description:**
  Cutroom 100% ఉచిత వీడియో ఎడిటర్. వాటర్‌మార్క్ లేదు, సైన్-అప్ అవసరం లేదు. మీ వీడియోలు ఎక్కడికీ అప్‌లోడ్ అవ్వవు — అన్నీ మీ ఫోన్‌లోనే ప్రాసెస్ అవుతాయి.

  ముఖ్య ఫీచర్లు:
  • మల్టీ-ట్రాక్ టైమ్‌లైన్: ట్రిమ్, స్ప్లిట్, స్పీడ్ రాంప్స్, కీఫ్రేమ్స్
  • AI ఆటో క్యాప్షన్స్ & కరాఒకే సబ్‌టైటిల్స్ (ఆఫ్‌లైన్ లో కూడా పనిచేస్తుంది)
  • ఆటో సైలెన్స్ కట్, బీట్ సింక్, ఆటో రీఫ్రేమ్ (Reels / Shorts కోసం 9:16)
  • తెలుగు & హిందీ ఫాంట్ సపోర్ట్‌తో రిచ్ టెక్స్ట్ ఎడిటర్
  • వాటర్‌మార్క్ లేకుండా 4K 60fps వరకు MP4 ఎక్స్‌పోర్ట్

---

## 5. Screenshot Checklist

- [ ] Phone (9:16): Editor timeline with video + audio + text layers
- [ ] Phone (9:16): AI Auto Captions / Karaoke preview
- [ ] Phone (9:16): Export sheet showing 4K / 1080p with "No watermark"
- [ ] Phone (9:16): Projects library screen
- [ ] Feature graphic: 1024 × 500 px banner

## 6. Before You Submit

- [ ] Build the signed AAB (`npm run build && npx cap sync android && cd android && ./gradlew bundleRelease`)
- [ ] Test the release APK on a real device (not just emulator) — import media, trim, add captions, export 4K
- [ ] Verify no watermark, no signup screen, no server calls
- [ ] Confirm the Privacy Policy page loads (`/privacy`) and matches the Data Safety answers above
- [ ] Keep `release.keystore` and `keystore.properties` backed up and **never commit them** — `keystore.properties.example` is the only committed file
- [ ] Bump `versionCode` and `versionName` in `android/app/build.gradle` for every release

**Developer contact:** list a support email in the Play Console listing (users need a way to reach you).

**Privacy policy URL:** host the `/privacy` page (it is static HTML after `npm run build`) and enter its URL in the Play Console store listing.
