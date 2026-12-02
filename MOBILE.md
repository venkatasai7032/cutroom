# Cutroom on Android (Capacitor)

Cutroom is a web app that also ships as a native Android app. The web build
is a static export (`output: "export"` in `next.config.ts`, written to `out/`),
and Capacitor wraps that in a WebView — the same code, the same IndexedDB
media, no server involved.

## Build an APK

You need [Android Studio](https://developer.android.com/studio) (or the Android
SDK command-line tools) and a JDK 17+. Then:

```bash
npm install
npm run build        # static export into out/
npx cap sync android # copy out/ into the android project
cd android
./gradlew assembleDebug
```

The debug APK lands in `android/app/build/outputs/apk/debug/app-debug.apk` —
copy it to a phone and install it. For the Play Store, build a signed release
(`./gradlew assembleRelease`) and sign it with your keystore.

Every time the web app changes, re-run `npm run build` and `npx cap sync
android` before building again. `npx cap run android` opens the app on a
connected phone or emulator directly.

## What is set up

- **App id** `com.cutroom.app`, name **Cutroom** (`capacitor.config.ts`).
- **Launcher icons** are the Cutroom mark at every density, plus adaptive
  icons (foreground + `#0A0A0A` background) for Android 8+.
- **Permissions**: internet, and read access to video / images / audio so the
  editor can import media from the phone. The system file picker works
  without them, but asking keeps the import flow smooth.
- **Offline**: the service worker is unused inside the WebView (assets are
  bundled), but IndexedDB storage for projects and media works as in the
  browser.

## తెలుగులో

Cutroom web app గా కూడా, Android app గా కూడా వస్తుంది. Web build static
export (`out/`), Capacitor దాన్ని WebView లో వేస్తుంది — అదే కోడ్, అదే
IndexedDB మీడియా, సర్వర్ ఏమీ లేదు.

APK కట్టడానికి Android Studio (లేదా SDK) + JDK 17+ కావాలి:

```bash
npm install
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

`android/app/build/outputs/apk/debug/app-debug.apk` ఫోన్ కి పంపి install
చేయండి. Play Store కి signed release కట్టండి (`assembleRelease`).
Web app మారినప్పుడల్లా `npm run build` + `npx cap sync android` మళ్ళీ
చేయండి.
