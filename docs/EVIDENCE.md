# Evidence

Each row is a claim made in the README, the mechanism behind it, where it lives in the code, and how to check it.
Commands run from the repository root unless noted.

## Hybrid inference and Firebase AI Logic

| Claim | Mechanism | Code | How to verify |
|---|---|---|---|
| Firebase AI Logic is imported and called at runtime on the web | `getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE, onDeviceParams, inCloudParams })` | [`apps/web/src/ai/hybrid.ts`](../apps/web/src/ai/hybrid.ts) `hybridModel()`, [`apps/web/src/ai/run.ts`](../apps/web/src/ai/run.ts) `diagnose()` | Open https://mendos-292ab.web.app, send a diagnosis; DevTools shows the `firebasevertexai.googleapis.com` request. `npx playwright test --project dev -g "cloud path"` makes a real call and checks the ledger says `IN_CLOUD`. |
| Firebase AI Logic is called on Android with the on-device module | `Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(..., onDeviceConfig = OnDeviceConfig(mode))` | [`Ai.kt`](../apps/android/app/src/main/java/app/mendos/Ai.kt) | Install the [release APK](https://github.com/LSUDOKO/MendOS/releases), diagnose online; `adb logcat \| grep MendOS.Ledger` shows `IN_CLOUD diagnose hybrid PREFER_ON_DEVICE`. Log: [android-logcat.txt](terminal/android-logcat.txt). |
| The source badge is the SDK's `inferenceSource`, never set by the app | `sourceFromSdk(response.inferenceSource)` maps only `ON_DEVICE` / `IN_CLOUD`; `OFFLINE_PACK` and `DETERMINISTIC` are used only when no SDK call ran | [`schemas/ledgerEntry.ts`](../packages/shared-core/src/schemas/ledgerEntry.ts) `sourceFromSdk`, [`Ai.kt`](../apps/android/app/src/main/java/app/mendos/Ai.kt) line with `res.inferenceSource` | `grep -rn "ON_DEVICE" apps/web/src apps/android/app/src` shows no place that assigns it except from the SDK value. |
| On-device availability is checked and shown | Chrome's `LanguageModel.availability()` on web; `FirebaseAIOnDevice.checkStatus()` on Android | [`hybrid.ts`](../apps/web/src/ai/hybrid.ts), [`CapabilityBanner.tsx`](../apps/web/src/features/CapabilityBanner.tsx), [`MainActivity.kt`](../apps/android/app/src/main/java/app/mendos/MainActivity.kt) | The status chip in both apps; results per device in [TEST-MATRIX.md](TEST-MATRIX.md). |
| One JSON Schema per output for on-device and cloud | `diagnosisJsonSchema()` passed as `responseConstraint` (on device) and `responseJsonSchema` (cloud); zod validates every reply, one retry, then the deterministic fallback | [`hybrid.ts`](../apps/web/src/ai/hybrid.ts), [`schemas/diagnosis.ts`](../packages/shared-core/src/schemas/diagnosis.ts), [`run.ts`](../apps/web/src/ai/run.ts) | `npm test` (diagnosis schema tests); eval: 25/25 schema-valid cards ([RESULTS.md](../eval/RESULTS.md)). |
| Uncertainty escalation | On-device answers are sampled several times; `measureUncertainty()` scores disagreement; above the Remote Config threshold the request is re-routed to the cloud | [`diagnosis/uncertainty.ts`](../packages/shared-core/src/diagnosis/uncertainty.ts), [`run.ts`](../apps/web/src/ai/run.ts) | `npx vitest run packages/shared-core/tests/uncertainty.test.ts` |

## Firebase products

| Claim | Code | How to verify |
|---|---|---|
| App Check protects AI Logic (reCAPTCHA Enterprise on web, Play Integrity / debug provider on Android) | [`firebase/init.ts`](../apps/web/src/firebase/init.ts) `initializeAppCheck`, [`MendApp.kt`](../apps/android/app/src/main/java/app/mendos/MendApp.kt) | Requests from the live site carry an `X-Firebase-AppCheck` header; a debug APK without a registered token gets an App Check error on AI calls while the offline path still works. |
| The debug token never ships in production | Debug token set only inside `if (import.meta.env.DEV)` | [`firebase/init.ts`](../apps/web/src/firebase/init.ts), [`e2e/pwa.spec.ts`](../e2e/pwa.spec.ts) | `npm run build && grep -r VITE_APPCHECK_DEBUG apps/web/dist` prints nothing; `npx playwright test --project prod`. |
| Anonymous Authentication | `signInAnonymously` | [`firebase/init.ts`](../apps/web/src/firebase/init.ts), [`MainActivity.kt`](../apps/android/app/src/main/java/app/mendos/MainActivity.kt) | No sign-up screen; history is per anonymous uid. |
| Firestore history shared by web and Android, offline cache, owner-only rules | `users/{uid}/repairs`; `persistentLocalCache` on web | [`firebase/init.ts`](../apps/web/src/firebase/init.ts), [`Repairs.kt`](../apps/android/app/src/main/java/app/mendos/Repairs.kt), [`firestore.rules`](../firebase/firestore.rules) | `npm run test:rules` (10 emulator tests, [output](terminal/firestore-rules.txt)); a phone repair logged offline shows `pending sync`, then `synced`. |
| Remote Config supplies model names, thresholds and feature flags | `getRemoteConfig`, `defaultConfig = RC_DEFAULTS`, `fetchAndActivate`, read through `rcValue()` | [`firebase/config.ts`](../apps/web/src/firebase/config.ts), [`firebase/init.ts`](../apps/web/src/firebase/init.ts), [`MendApp.kt`](../apps/android/app/src/main/java/app/mendos/MendApp.kt) | Values appear in the in-app test sandbox (`/#/judges`). No server template is published, so the in-code defaults are active. |
| Hosting | `firebase.json` hosting target `apps/web/dist` | [`firebase.json`](../firebase.json) | https://mendos-292ab.web.app, deploy log [firebase-deploy.txt](terminal/firebase-deploy.txt). |

## Safety and privacy

| Claim | Mechanism | Code | How to verify |
|---|---|---|---|
| Dangerous repairs are locked by code | `evaluate()` classifies text and intent; locked classes (mains, high-voltage capacitor, gas, refrigerant, microwave, CRT, swollen battery) release no steps | [`safety/safetyGate.ts`](../packages/shared-core/src/safety/safetyGate.ts) `evaluate`, `releasableSteps` | `npx vitest run packages/shared-core/tests/safetyGate.test.ts` (52 hazard vectors); e2e "locked hazard shows no steps"; eval 5/5 locked. |
| The model can make the lock stricter, never looser | `stricter(modelClass, ruleClass)` | `safetyGate.ts` `stricter` | Same test file; Kotlin port: `./gradlew :core:test` (`SafetyGateTest`). |
| Secrets are scrubbed before any cloud call | Pattern scrubber for Wi-Fi keys, MACs, serials, emails, phones, tokens, URLs with credentials; `findLeaks()` re-checks the payload | [`privacy/scrubber.ts`](../packages/shared-core/src/privacy/scrubber.ts) | `npx vitest run packages/shared-core/tests/scrubber.test.ts` (74 vectors, zero-leak assertion); eval: 0 secrets in cloud payloads. |
| The Trust Receipt shows exactly what is sent, including photo bytes | `buildTrustReceipt({ payload, findings, localOnlyItems, attachments })` | [`scrubber.ts`](../packages/shared-core/src/privacy/scrubber.ts), [`TrustReceipt.tsx`](../apps/web/src/features/TrustReceipt.tsx) | e2e "privacy: Trust Receipt masks the Wi-Fi key and MAC"; unit test "counts a sent photo in bytes sent". |
| Private photos stay local unless redacted | Photo marked sensitive by default; canvas redactor; only the painted copy is sent | [`ImageRedactor.tsx`](../apps/web/src/features/ImageRedactor.tsx), [`run.ts`](../apps/web/src/ai/run.ts) `cloudPayload` | Attach a photo of a router label; the receipt lists it under "Kept on this device" until you redact it. |

## Diagnosis engine and on-device signals

| Claim | Mechanism | Code | How to verify |
|---|---|---|---|
| Next best check by expected information gain per second of effort | Bayesian `update()` over fault priors and check likelihoods; `expectedInfoGain()`; `rankChecks()` divides gain by effort with a risk penalty; commits at 75 % | [`diagnosis/nextBestCheck.ts`](../packages/shared-core/src/diagnosis/nextBestCheck.ts) | `npx vitest run packages/shared-core/tests/nextBestCheck.test.ts`; Kotlin `NextBestCheckTest`. |
| Network faults follow the physical order power → link → WAN → IP → DNS → Wi-Fi | `nextNetworkStep()` | [`diagnosis/networkPhases.ts`](../packages/shared-core/src/diagnosis/networkPhases.ts) | `networkPhases.test.ts`, `NetworkPhasesTest`. |
| Guided steps with waits and confirmations | Procedure state machine `start` / `transition` / `isComplete` | [`procedure/fsm.ts`](../packages/shared-core/src/procedure/fsm.ts) | `fsm.test.ts`, `FsmTest`; e2e "washer OE: checks, confirmations, guided steps". |
| LED blink rhythm classified with no AI | `classifyCadence()` on tap intervals | [`led/cadence.ts`](../packages/shared-core/src/led/cadence.ts) | `cadence.test.ts`, `CadenceTest`; e2e "LED tapper". |
| Listen Mode compares sound fingerprints on the device | 8 normalised frequency bands, cosine distance and max band shift | [`audio/spectrum.ts`](../packages/shared-core/src/audio/spectrum.ts), [`ListenMode.tsx`](../apps/web/src/features/ListenMode.tsx) | `spectrum.test.ts`. |
| Can-Do meter and repair-or-replace | Deterministic score from difficulty, time, tools and lock; cost and e-waste per option | [`impact/canDo.ts`](../packages/shared-core/src/impact/canDo.ts), [`impact/advisor.ts`](../packages/shared-core/src/impact/advisor.ts) | `canDo.test.ts`, `advisor.test.ts`. |
| Same logic on web and Android | Kotlin port tested against the same JSON vectors | [`apps/android/core`](../apps/android/core), [`tests/vectors`](../packages/shared-core/tests/vectors) | `npm test` and `cd apps/android && ./gradlew :core:test` ([output](terminal/android-core-tests.txt)). |

## Offline

| Claim | Mechanism | Code | How to verify |
|---|---|---|---|
| The web app reloads with no network | Service worker + manifest | [`apps/web`](../apps/web) | e2e `pwa.spec.ts` "reloads the app offline". |
| No network and no Nano gives an offline-pack answer with 0 bytes sent | `decideRoute()` | [`router/decideRoute.ts`](../packages/shared-core/src/router/decideRoute.ts) | e2e "router scenario offline: pack diagnosis without any AI call"; phone in airplane mode: ledger `OFFLINE_PACK · sent 0 B`. |
| Error codes read on the phone with ML Kit, photo never leaves the device | ML Kit Text Recognition v2 (bundled model) | [`Ocr.kt`](../apps/android/app/src/main/java/app/mendos/Ocr.kt) | "Scan code" in the Android app; the ledger records `DETERMINISTIC` with 0 bytes sent. |
