# Test matrix

Every claim about on-device or offline behaviour in the README refers to a row here.
"Measured" means the value was read from the running software on that hardware, not from documentation.

## Hardware and software

| Item | Laptop (web) | Phone (Android) |
|---|---|---|
| Device | AMD Ryzen 7 5700U (8 cores / 16 threads), Radeon Graphics (Lucienne), 14 GiB RAM | Motorola moto g34 5G (board `holi`) |
| OS | Arch Linux, kernel 7.3.5 | Android 15 (API 35) |
| Browser / runtime | Google Chrome 158.0.8127.88 | MendOS debug APK, Firebase BoM 35.2.0, firebase-ai-ondevice 16.0.0-beta08 |
| Free disk at test time | 21 GB | n/a |

## On-device model availability (measured)

| Where | API | Result |
|---|---|---|
| Chrome 158, user profile with `#prompt-api-for-gemini-nano-multimodal-input` enabled | `LanguageModel.availability()` text + image | `downloadable` (model not yet downloaded) |
| Chrome 158, fresh Playwright profile, default flags | `LanguageModel.availability()` | `unavailable` |
| Chrome 158, fresh Playwright profile, Prompt API flags on | `LanguageModel.availability()` | `unavailable` |
| moto g34 5G | `FirebaseAIOnDevice.checkStatus()` | see Android section below |

Chrome needs about 22 GB of free disk to download Gemini Nano; the laptop had 21 GB free, so the
on-device path was not exercised end to end on this machine. Every model answer in the eval came from
the cloud (`inferenceSource = IN_CLOUD`) through Firebase AI Logic's `PREFER_ON_DEVICE` fallback.

## What was tested where

| Path | Laptop Chrome | moto g34 5G |
|---|---|---|
| Cloud diagnosis via Firebase AI Logic (`IN_CLOUD`) | yes (Playwright e2e + eval) | see Android section |
| On-device diagnosis (`ON_DEVICE`) | no (model not downloaded) | see Android section |
| Offline pack, no network (`OFFLINE_PACK`) | yes (e2e, network off) | see Android section |
| PWA offline reload of production build | yes (`e2e/pwa.spec.ts`) | n/a |
| Safety lock, scrubber, router (shared core) | Vitest (TypeScript) | JUnit (Kotlin port, same JSON vectors) |
| Firestore rules | emulator (`npm run test:rules`) | n/a |
| Repair log sync to Firestore | yes (e2e checks "synced") | see Android section |
