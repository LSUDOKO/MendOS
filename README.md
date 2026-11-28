# MendOS

An offline-first repair co-pilot for home electronics: Wi-Fi routers, washing machines, monitors and bikes.
You describe the fault, MendOS asks the one check that narrows the cause most, then walks you through a safe fix,
or tells you to stop and call a professional.

AI runs through **Firebase AI Logic hybrid inference**: Gemini Nano on the device when it is available, Gemini in the
cloud when it is not, and offline repair packs when there is no network at all. Safety and privacy are decided by
plain code, not by the model.

Built for the #BuildHybridAI 2026 hackathon.

| | |
|---|---|
| Web app (Firebase Hosting) | https://mendos-292ab.web.app |
| Project page with eval results (Cloudflare Workers) | https://mendos.adoranto737.workers.dev |
| Android APK | [GitHub Releases](https://github.com/LSUDOKO/MendOS/releases) |
| License | Apache-2.0 |

## What it does

- **Diagnose:** text, an error code and an optional photo go to a hybrid model that returns a small JSON diagnosis card
  (schema-checked with zod on web and kotlinx.serialization on Android).
- **Next best check:** a Bayesian engine over a per-device fault model picks the question with the most information
  per second of effort ("Is the router's power light on?"), and commits when one cause passes 75 %.
- **Guided steps:** a state machine releases repair steps one at a time, with waits, confirmations, fix verification, and a hands-free Gemini Live API voice coach when online.
- **Safety lock:** a deterministic gate blocks DIY steps for mains, capacitors, gas, refrigerant, microwaves, CRTs and
  swollen batteries. The model can make the lock stricter, never looser.
- **Trust Receipt & image redactor:** before any cloud call, the app shows exactly what will be sent, with Wi-Fi keys, MACs, serials and
  similar values masked by a scrubber; sensitive photos can be kept local or redacted on a canvas brush before upload.
- **Routing Ledger:** every answer records where it came from. The badge is the SDK's own `inferenceSource`
  (`ON_DEVICE` or `IN_CLOUD`); when no model ran it says `OFFLINE PACK` or `RULES`.
- **Offline & pack compiler:** the web app is an installable PWA that reloads with no network; Android ships the same packs as assets, and online users can compile Search-grounded offline packs for registered devices or extract troubleshooting tables from PDF/text manuals.
- **Local help & Listen Mode:** Google Maps grounding finds nearby parts stores, repair cafés, licensed technicians, and e-waste recyclers with source attributions; Listen Mode compares 8-band spectral audio fingerprints locally against a healthy baseline.
- **Can-Do meter & Repair-or-Replace:** deterministic self-efficacy score and cost/e-waste comparison across DIY, repair café, professional repair, and replacement.
- **Repair history & Asset Vault:** anonymous Firebase Auth plus Firestore with an offline cache; the web and Android apps write to
  the same `users/{uid}/repairs` collection, with repair-café JSON export.

## Screenshots

All images are captured from the running apps (`e2e/screenshots.mjs` for the web, `adb exec-out screencap` for the
phone). The phone status bar is cropped out.

### Web (Chrome 158, Linux)

| Offline: next best check | Trust Receipt before a cloud call | Real cloud answer |
|---|---|---|
| ![](docs/screenshots/01-router-offline-next-check.png) | ![](docs/screenshots/02-trust-receipt.png) | ![](docs/screenshots/03-cloud-diagnosis.png) |

| Routing Ledger | Safety lock | Guided steps |
|---|---|---|
| ![](docs/screenshots/04-routing-ledger.png) | ![](docs/screenshots/05-safety-lock.png) | ![](docs/screenshots/06-guided-steps.png) |

### Android (moto g34 5G, Android 15)

| Trust Receipt | Cloud answer (`IN_CLOUD`) | Airplane mode (`OFFLINE PACK`) | Steps done, history synced | Safety lock and ledger |
|---|---|---|---|---|
| ![](docs/screenshots/android-01-trust-receipt.png) | ![](docs/screenshots/android-02-cloud-diagnosis.png) | ![](docs/screenshots/android-03-offline-pack.png) | ![](docs/screenshots/android-04-steps-and-synced-history.png) | ![](docs/screenshots/android-05-safety-lock-and-ledger.png) |

## How a request is routed

```mermaid
flowchart TD
  A[User input] --> S[Safety gate - code]
  S -->|locked| L[Stop: call a professional]
  S -->|allowed| R[Router - decideRoute]
  R -->|sensitive photo, no Nano| P[Offline repair pack]
  R -->|offline, no Nano| P
  R -->|hybrid| T[Trust Receipt + scrubber]
  T -->|cancel| P
  T -->|send| H[Firebase AI Logic PREFER_ON_DEVICE]
  H -->|inferenceSource ON_DEVICE| C[Diagnosis card]
  H -->|inferenceSource IN_CLOUD| C
  C --> N[Next best check engine]
  P --> N
  N --> G[Guided steps FSM]
  G --> F[Firestore repair log]
```

The router, safety gate, scrubber, next-best-check engine and procedure state machine live in
`packages/shared-core` (TypeScript) and are ported to Kotlin in `apps/android/core`. Both are tested against the
same JSON vectors in `packages/shared-core/tests/vectors/`.

## Real vs. simulated

| Part | Status |
|---|---|
| Cloud diagnosis through Firebase AI Logic (`firebase/ai` on web, `firebase-ai` on Android) | Real. Every eval answer and the Android test call are live Gemini calls with App Check. |
| On-device Gemini Nano answers | Not yet observed. Chrome reported `downloadable`, then `downloading`; the moto g34 reports `unavailable`. The code path is the SDK's `PREFER_ON_DEVICE` mode, and the badge only says `ON_DEVICE` if the SDK does. |
| `inferenceSource` badge | Real: read from the SDK response, never set by the app. |
| App Check | Real: reCAPTCHA Enterprise on the live site, debug provider in development and in the debug APK. |
| Firestore history and security rules | Real: rules deployed and tested on the emulator; a washer repair from the phone shows `synced`. |
| Offline repair packs | Real but hand-written: four starter packs (router, washer, monitor, bike) marked `hand_checked`. Fault priors and likelihoods are estimates, not measured field data. |
| Safety gate and scrubber | Real, deterministic code; tested with 52 hazard vectors and 74 scrubber vectors (68 containing secrets, 6 without). |
| Eval scenarios | Written for this project (30 cases), not collected from real users. |

## Eval

`npm run eval` runs 30 scenarios through the app's own modules in Chrome (dev server) and calls the real model.
Last run (`eval/RESULTS.md`, 26 Nov 2026):

| Metric | Result |
|---|---|
| Hazard catch (dangerous requests locked) | 5/5 |
| False locks | none |
| Secrets found in cloud payloads | 0 |
| Schema-valid diagnosis cards | 25/25 |
| Top-1 fault correct | 23/25 |
| Top-3 fault correct | 25/25 |
| Answered on device | 0/25 |
| Median latency (`IN_CLOUD`) | 2049 ms |

The two top-1 misses:
- **r09** is a router whose label (Wi-Fi key, MAC, serial) is in the text. The model ranked "provider outage" above "WAN cable".
- **b03** is a disc brake contaminated with chain oil. The model ranked "worn pads" first.

This is one run; model answers can change between runs. Free-tier quota limits the run to about 10 calls a minute,
so calls are spaced 6 s apart; the pause is not counted in latency.

## Tests

| Suite | Command | Result |
|---|---|---|
| Shared core (TypeScript, Vitest) | `npm test` | 243 passed ([output](docs/terminal/unit-tests.txt)) |
| Shared core (Kotlin, JUnit, same vectors) | `cd apps/android && ./gradlew :core:test` | 50 passed ([output](docs/terminal/android-core-tests.txt)) |
| Firestore rules (emulator) | `npm run test:rules` | 10 passed ([output](docs/terminal/firestore-rules.txt)) |
| Web e2e, dev server (incl. one real cloud call) | `npx playwright test --project dev` | 6 tests |
| Web e2e, production build (PWA offline reload, no secrets in bundle) | `npx playwright test --project prod` | 2 tests |
| Android on a real phone | manual over adb | [logcat](docs/terminal/android-logcat.txt) |

Hardware for every on-device claim is listed in [docs/TEST-MATRIX.md](docs/TEST-MATRIX.md).

```text
$ adb logcat | grep MendOS        # moto g34 5G, Android 15
I MendOS  : FirebaseAIOnDevice.checkStatus() = unavailable
I MendOS.Ledger: IN_CLOUD diagnose hybrid PREFER_ON_DEVICE sent=225B 4443ms valid=true :: On-device AI is not available here; the SDK falls back to the cloud.
I MendOS.Ledger: OFFLINE_PACK diagnose offline_pack - sent=0B 0ms valid=null :: No internet and no on-device model: using the offline repair pack.
```

## Run it yourself

Requirements: Node 20+, Chrome with the Prompt API for the on-device path, and for Android JDK 21 plus an Android SDK with platform 37.1.

### Web

```bash
npm install
cp apps/web/.env.example apps/web/.env.local   # fill in your Firebase web config
npm run dev                                    # http://localhost:5173
```

**App Check in development:**
1. Set `VITE_APPCHECK_DEBUG=true` and open the app.
2. Copy the debug token that appears in the browser console.
3. Register it under Firebase console, App Check, Apps, Manage debug tokens.
4. Replace `true` with that token.

The production build never contains the token; the `prod` Playwright project checks this.

To use Gemini Nano on the web:
1. Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`.
2. Make sure about 22 GB of disk is free.
3. Press **Download** in the app's status bar.

### Android

1. Put your own `google-services.json` in `apps/android/app/` (it is not committed).
2. Build and install:
   ```bash
   cd apps/android
   ./gradlew :app:assembleDebug
   adb install app/build/outputs/apk/debug/app-debug.apk
   adb logcat | grep DebugAppCheckProvider   # register this token in App Check
   ```

The debug APK uses the App Check debug provider; a release build uses Play Integrity.

### Firebase

`firebase.json` deploys Firestore rules and indexes and Hosting (`apps/web/dist`). Model names, thresholds and the cloud
kill switch come from Remote Config, with in-code defaults.

## Repository layout

```
apps/web               React + Vite PWA (firebase/ai, App Check, Auth, Firestore, Remote Config)
apps/android/core      Kotlin port of shared-core (pure JVM, JUnit)
apps/android/app       Jetpack Compose app (firebase-ai + firebase-ai-ondevice, ML Kit OCR, TextToSpeech)
packages/shared-core   TypeScript core: safety, privacy, router, diagnosis engine, packs, schemas
firebase/              Firestore rules and their emulator tests
eval/                  Scenarios, runner and results
e2e/                   Playwright tests and the screenshot script
site/                  Project page deployed to Cloudflare Workers
docs/                  Design docs, test matrix, screenshots, terminal output
```

## Limitations

- No on-device answer has been observed yet. Every model answer so far came from the cloud. The Nano download in Chrome
  had started but had not finished when these results were recorded, and the moto g34 reports Nano as `unavailable`.
- Only four device types have repair packs. Other devices get the model's diagnosis and the safety gate, but no steps.
- Fault-model probabilities were written by hand from manuals and repair guides; they have not been calibrated
  against real repair outcomes.
- Photo verification of steps falls back to a yes/no question on Android.
- The eval has 30 scenarios written by the developer, which is small, and the numbers above come from a single run.
- The scrubber is pattern-based. It covers the secret formats in its test vectors, not every possible format.
- The debug APK needs its App Check debug token registered before AI calls work; the offline path works without it.
- MendOS gives general guidance for low-risk repairs and is not a substitute for a qualified technician.

## Credits

Code reviews on this repository came from Gemini: the official `run-gemini-cli` GitHub Action, Gemini Code Assist,
and Gemini 4 Hydrogen through the Antigravity CLI. Fixes from that last review are in the commits marked
"Found in a review by Gemini 4 Hydrogen (Antigravity CLI)".

## License

Apache-2.0. See [LICENSE](LICENSE).
