# 11 — Android app (auto-detects payments from SMS and notifications)

`android-app/` is a thin Expo (SDK 54) shell: **the same tested web UI inside a WebView**, plus the native part the web cannot do — reading payment notifications in the background.

```
bank SMS / GPay / PhonePe notification
   └► HBNotificationListenerService (Java)   defaults to an allow-list; user can opt in to every app, reads text only (no icons/images)
        └► HBHeadlessTaskService → JS task "HBNotification" (runs even when the app is closed)
             └► src/ingest.ts: parsePayment() ON THE PHONE → only {amount, payee, ref, last4, time} are POSTed to /captures/ingest
                  └► server says "prompt" → local notification "₹450 paid to ZOMATO — What was it for?"
                       └► tap → app opens straight on the Capture screen → hold phone near mouth, tap, speak → draft → Save
```
**Notification and SMS access are opt-in:** by default, payment processing accepts notifications from a supported-app allow-list. The Notification history screen can opt in to all app notifications, including message previews; this requires the user to grant Android Notification access. The same screen can scan received inbox messages in batches of 200 or enable monitoring of new incoming SMS; both require Android SMS permissions. Payment extraction runs on-device; only structured payment details are sent to the server. When their respective storage switches are enabled, original notification previews or SMS text are kept locally in the shared 100-entry history. Non-payment messages are included in history when their text-storage option is on. Users can delete individual entries, clear history, or switch off a text-storage option to erase that source's saved text.

**Privacy:** raw SMS/notification text is never included in the API request (covered by unit tests). Optional SMS import queries received inbox messages only; sent messages are not read. Notification previews and SMS text remain on-device, are bounded to 100 history entries, and can be individually deleted or cleared. `READ_SMS` / `RECEIVE_SMS` are sensitive Android permissions and may require a Google Play declaration/review; direct APK sideloading avoids Play review but not the user's runtime permission prompt.

**Unanswered payments:** when the app opens after onboarding, it opens the oldest pending payment directly. The Home and Activity screens also list every unanswered payment. A daily reminder at the time chosen in Settings opens Activity so the user can answer or skip the pending payments. Tapping a payment notification opens that exact capture. Tapped notification routes are queued until the WebView has registered its message handler, avoiding a startup race.

**Also in the app:** working hardware Back button and a daily check-in using `expo-notifications` and WebView messages.

## Build & install
```bash
cd android-app
npm install
npm run typecheck && npm test            # 12 tests
# Option A — cloud build (needs a free Expo account):
npm i -g eas-cli && eas login
EXPO_PUBLIC_SERVER_URL=https://YOUR-SERVER eas build -p android --profile preview     # → installable .apk link
# Option B — local (needs Android Studio + a phone with USB debugging):
EXPO_PUBLIC_SERVER_URL=https://YOUR-SERVER npx expo run:android --device
# Option C — build an installable APK locally on Windows (Android SDK + Java 17):
npx expo prebuild --platform android
cd android
.\gradlew.bat assembleRelease
# APK: app\build\outputs\apk\release\app-release.apk
```
The server must be **https** (the WebView only allows the microphone on secure origins). If no server URL is baked into the build, enter the HTTPS backend address on first launch. If the backend requires `REGISTRATION_KEY`, enter it on that same screen; it is stored with Android SecureStore and sent only during device registration. The backend must be deployed separately and have its Gnani key configured; API keys must never be embedded in the APK. Edit `src/config.ts` to change the allow-listed apps.

The Render Blueprint is configured for the free plan for hackathon demos. Free instances can sleep while idle, may take time to wake, and have ephemeral storage: SQLite data can be lost after a restart or redeploy. Do not use this deployment as the only copy of important financial data.

## First run on the phone
1. Open the app → it asks for the server address (pre-filled if you built with `EXPO_PUBLIC_SERVER_URL`) → onboarding → on the last step tap **Turn on notification access** → switch HisaabBol on in Android settings → come back. If skipped, the Home and More screens keep a notification-access shortcut until enabled.
2. Allow microphone and notifications when asked. If voice still does not start, open Android **Settings → Apps → HisaabBol → Permissions → Microphone** and allow it. The connected server must use HTTPS. On Xiaomi/Oppo/Vivo/Samsung also allow **autostart / unrestricted battery** or the OS will kill the background service.
3. Payment alerts are accepted only from the Android package allow-list in `android-app/src/config.ts` by default. To read previews from all apps, enable **Read notifications from all apps** in Notification history and grant HisaabBol Android Notification access.
4. On **More → Notification history**, opt in to store all-app notification text locally. Separately, choose whether to keep original SMS text; scan the inbox in batches or enable new-SMS monitoring and grant SMS permissions. Turn off the corresponding text-storage switch to erase saved text; remove individual history entries with the delete button.

## Device test checklist (I could not run these — please do, in this order)
| # | Test | Expected |
|---|---|---|
| 1 | Install APK, open, connect server | onboarding appears; no crash |
| 2 | Enable notification access | Settings shows HisaabBol enabled; app shows "Notification access is on" |
| 3 | Send yourself a real payment (₹1 to a friend, or have a friend pay you) with the app **closed** | within seconds: "₹1 paid to … — What was it for?" notification (payments < your minimum are auto-saved silently — set minimum to ₹0 for this test) |
| 4 | Tap it | app opens on the Capture screen with that payment |
| 5 | Tap mic, say "chai", tap again | transcript + category draft; Save → success + Home updated |
| 6 | Airplane mode, pay, re-enable network, open app | payment appears (queued then synced) |
| 7 | Same payment via bank SMS + GPay notification | only ONE prompt (server dedupes) |
| 8 | OTP / promo SMS | nothing happens |
| 9 | Reboot phone, pay again | still detected (Android re-binds the listener automatically) |
| 10 | Scan SMS inbox with original-text storage on | messages appear in local history; only payment details are sent |
| 11 | Opt in to monitor new SMS and receive a payment SMS | one local question is shown when a completed payment is recognized |
| 12 | Turn off original SMS storage / delete a history entry | saved original text is erased locally; other entries remain |
| 13 | Opt in to all notifications, receive a non-payment alert, then turn the option off | preview appears only in local history while enabled and is erased when disabled |
If 3 fails: `adb logcat -s HBNotificationListener ReactNativeJS` — the first thing to check is that the package id of your UPI app is in `ALLOWED_PACKAGES` (Settings → Apps → app info, or `adb shell pm list packages | grep -i pay`).

## Honest status
✅ TypeScript compiles; tests cover notification/SMS parsing, upload privacy, local history controls, and the opt-in all-app notification setting; the native bridge adds inbox querying and an opt-in incoming-SMS receiver.
⚠️ SMS features need an Android rebuild and explicit runtime permissions. Test inbox scanning, incoming SMS, background behavior, and permission denial on a physical device before relying on them.
⚠️ Package ids in the allow-list are from memory — verify on your phone. Bank apps' own notifications are not allow-listed by default (add them if you want them).
⚠️ Android only. iOS does not allow reading other apps' notifications.
