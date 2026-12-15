# iPhone and Android apps (App Store and Google Play)

The store apps are small native shells (Capacitor) that open the live website.
Everything you deploy to the site reaches the apps right away, without a new
store review. Store review is only needed when the native shell itself changes:
icons, permissions, plugins, or the version number.

## What's already done

| Part | Where |
| --- | --- |
| App settings (ID `com.familybubble.app`, name, live address, launch screen) | `capacitor.config.ts` |
| Android project (builds: `android/`) and iPhone project (`ios/`) | `npx cap add` output, committed |
| Icons and launch screens from the brand mark | `npm run mobile:icons` → `scripts/generate-app-icons.mjs` |
| Store icons (1024 App Store, 512 Google Play) | `mobile/store/` |
| Permission messages: camera, microphone, photos, speech | `ios/App/App/Info.plist`, `android/app/src/main/AndroidManifest.xml` |
| Background audio (Sleep Sounds), push notifications | `Info.plist` (`UIBackgroundModes`), `ios/App/App/App.entitlements` |
| Links to the site open in the app | `App.entitlements` + `AndroidManifest.xml`; site files at `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` |
| In the app: Android back button, outside links open in the phone's browser, room for the iPhone status bar | `src/components/native-bridge.tsx` |
| Push notifications to the apps (Apple and Google), using the same reminders, chat and quiet hours as web push | `src/lib/native-push.ts`, table `native_push_tokens`; turned on in **Notifications** |
| Offline page when the phone has no signal | `mobile/www/index.html` |

## What you need to do

### 1. Accounts
- **Apple Developer Program** ($99/year): developer.apple.com/programs. A business needs a D-U-N-S number first.
- **Google Play Console** ($25 once): play.google.com/console. A new personal account must run a closed test with at least 12 testers for 14 days before publishing.
- **Firebase** (free): console.firebase.google.com. Used to send notifications to Android phones.

### 2. Set the live address
The apps open `APP_URL`. It's set to `https://app.familybubble.com` until you change it.
If the site lives somewhere else, replace that address in:
`capacitor.config.ts`, `ios/App/App/Info.plist` (`WKAppBoundDomains`),
`ios/App/App/App.entitlements` (`applinks:`), and `android/app/build.gradle` (`appHost`).
Then run `npm run mobile:sync`.

### 3. Site settings (Netlify → Site configuration → Environment variables)
| Name | What it is |
| --- | --- |
| `APP_ID` | `com.familybubble.app` (or your own, if you change it everywhere) |
| `APPLE_TEAM_ID` | Apple Developer → Membership → Team ID |
| `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY`, `APNS_BUNDLE_ID` | Apple Developer → Keys → **+** → tick *Apple Push Notifications service* → download the `.p8` file. `APNS_KEY` is the file's whole text; `APNS_BUNDLE_ID` = `com.familybubble.app`. Add `APNS_SANDBOX=1` only while testing builds run straight from Xcode. |
| `FIREBASE_SERVICE_ACCOUNT` | Firebase → Project settings → Service accounts → *Generate new private key*; paste the whole JSON file. |
| `ANDROID_SHA256_FINGERPRINTS` | Play Console → your app → *Test and release* → *App integrity* → *App signing key certificate* → SHA-256 (comma-separate if you add your upload key's too). |

Push stays off for each platform until its settings are filled in; nothing else breaks.

### 4. Android
1. In Firebase, add an Android app with package `com.familybubble.app`, download
   `google-services.json` and put it in `android/app/` (keep it out of public repos).
2. Make an upload key once (keep it and its password safe):
   `keytool -genkey -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
3. Build the store bundle: `npm run mobile:sync`, then in `android/`:
   `./gradlew bundleRelease` (or Android Studio → *Build → Generate Signed App Bundle*).
4. Upload `android/app/build/outputs/bundle/release/app-release.aab` in Play Console,
   starting with *Closed testing*. Bump `versionCode` in `android/app/build.gradle` for every upload.

### 5. iPhone (needs a Mac with Xcode)
1. `npm install`, then `npm run mobile:sync` and `npm run cap -- open ios`.
2. In Xcode, select the **App** target → *Signing & Capabilities*: pick your Team.
   Push Notifications and Associated Domains are already in `App.entitlements`.
3. *Product → Archive* → *Distribute App* → *App Store Connect*.
4. In App Store Connect: create the app (bundle ID `com.familybubble.app`), test with
   TestFlight, then submit for review.

### 6. Store listings
Name, subtitle, description, keywords, screenshots for each required phone and tablet
size, the icons in `mobile/store/`, privacy policy and support web addresses, the age
rating questions, Apple's privacy "nutrition label" and Google's *Data safety* form
(include the health, period, pregnancy and children's information), and **a demo
login for the reviewers** (a sample family with data in every section).

## Before submitting: known gaps
- **Payments.** Premium is sold through Stripe. Apple and Google generally require
  their own in-app purchases for digital subscriptions bought in an app (US rules
  loosened in 2025; check the current rules). Choose: add in-app purchases (for
  example with RevenueCat), or don't offer purchases inside the app.
- **Speak to add and voice check-ins** use the browser's speech recognition, which
  the app views on iPhone and Android don't provide, so those buttons are hidden in
  the apps for now. A native speech plugin can bring them back.
- **Sleep Sounds with the screen locked.** Background audio is enabled, but sound
  made in the page can still pause when the phone locks; a native audio plugin
  would make it reliable.

## Everyday commands
| Command | Does |
| --- | --- |
| `npm run mobile:sync` | Copies settings and plugins into `ios/` and `android/` (run after changing `capacitor.config.ts` or adding a plugin) |
| `npm run mobile:icons` | Redraws app icons and launch screens |
| `npm run cap -- open ios` / `npm run cap -- open android` | Opens Xcode / Android Studio |

The Capacitor command line needs Node.js 24 or newer; `npm run cap` fetches it
automatically if your computer has an older one.
