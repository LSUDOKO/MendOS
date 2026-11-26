# 08 — Build plan (milestones)

Each milestone ends in a working, committed, deployable state. Build in this order; never start a later milestone while an earlier one is broken.

Deadline: **1 Dec 2026, 3:30 AM IST**. Rough time budget from Nov 26 night is in brackets. If time runs short, drop P2 → P1 items, never P0 polish.

---

## M0 — Foundation [~3 h]
- [ ] `git init`, Apache-2.0 `LICENSE`, README stub, `CLAUDE.md`, `docs/`.
- [ ] Install Firebase agent skills; Firebase CLI login.
- [ ] Create Firebase project; enable AI Logic (Gemini Developer API), App Check (reCAPTCHA Enterprise for web + debug tokens), Auth (Google + Anonymous), Firestore, Remote Config, Hosting.
- [ ] Monorepo: `packages/shared-core` (TS + Vitest), `apps/web` (Vite + React + TS), `apps/android` (Compose), `firebase/`.
- [ ] Chrome: verify `LanguageModel.availability()` returns `available` on the Arch laptop (see `11-SETUP-ARCH-LINUX.md`).
- **Done when:** `npm test` runs; web app deploys a "hello" page to Hosting; a single `generateContent` call from the web app returns text with `inferenceSource` logged.

## M1 — Shared core [~5 h]
- [ ] Schemas: diagnosis, repairPack, faultModel, ledgerEntry (+ zod types).
- [ ] `safetyGate.ts` + hazard vectors.
- [ ] `scrubber.ts` + Trust Receipt builder + leak vectors.
- [ ] `decideRoute.ts` + router tests (every rule in `05-ARCHITECTURE.md` §3).
- [ ] `cadence.ts` (F2) + tap-sequence tests.
- [ ] `nextBestCheck.ts` (R1) + `networkPhases.ts` (R4) + `uncertainty.ts` (R2) + `fsm.ts` (R5).
- [ ] 4 starter repair packs (router/modem, front-load washer, LCD monitor + PSU brick, bicycle) — check each fact against a manufacturer page and record source URLs.
- **Done when:** all tests green; coverage report in CI.

## M2 — Web Workbench P0 [~10 h]
- [ ] Firebase init (App Check first, then AI, Auth, Firestore persistent cache, Remote Config with defaults).
- [ ] Snap & Diagnose (F1) with one model instance per mode; R2 sampling; zod validation; retry once.
- [ ] LED tapper (F2), error code input (F3), safety gate UI (F4), Trust Receipt (F5).
- [ ] Routing Ledger drawer + badges (F6).
- [ ] Offline packs (F7): starter packs bundled + Firestore cache; full offline router flow.
- [ ] Fix steps FSM + read-aloud (F8).
- [ ] Asset vault + repair log (F10).
- [ ] `/judges` sandbox (F12) + capability banner.
- [ ] PWA (vite-plugin-pwa) so it reloads offline.
- **Done when:** with Wi-Fi off, the router scenario goes from photo → on-device diagnosis → next check → fix steps, and the ledger shows `ON_DEVICE` / `OFFLINE_PACK` correctly.

## M3 — Android Field Lens P0 [~10 h]
- [ ] Compose app, Firebase init (App Check debug provider), anonymous + Google auth, Firestore.
- [ ] `checkStatus()` on start; show capability banner ("Gemini Nano: unavailable on this phone → using cloud").
- [ ] CameraX capture → Bitmap → hybrid `PREFER_ON_DEVICE` diagnosis (cloud on Moto G34).
- [ ] ML Kit Text Recognition for error codes (offline).
- [ ] Kotlin ports of SafetyGate, Scrubber, Router, NextBestCheck, Cadence, Fsm — run the **same JSON test vectors** as TS.
- [ ] Offline pack reader + steps + Android `TextToSpeech`.
- [ ] Firestore sync with the web app.
- **Done when:** airplane mode on the Moto G34 → washer E-code read by OCR → pack diagnosis → steps; back online → the repair appears on the laptop.

## M4 — Cloud pipelines P1 [~8 h]
- [ ] Server prompt templates: `safety-classify-v1`, `pack-compile-v1`, `manual-extract-v1`.
- [ ] Pack compiler (F7 online part) with Search grounding + URL context, validated against schema.
- [ ] Manual PDF deep dive (F13).
- [ ] Maps finder (F15) with attribution UI.
- [ ] Live voice coach (F14) on web (and Android if time).
- [ ] Remote Config: wire every parameter; demo a live change.
- **Done when:** each pipeline shows `IN_CLOUD` with the reason in the ledger and only scrubbed payloads.

## M5 — Research extras P1/P2 [~6 h]
- [ ] R3 symptom proof + "healthy" verdict; specificity prompts.
- [ ] R5 photo verification only on flagged steps; F9 fix verification.
- [ ] R8 Can-Do meter; F11 savings/e-waste ledger.
- [ ] (P2) R7 Listen Mode; R9 repair-or-replace.

## M6 — Eval, docs, polish [~6 h]
- [ ] `eval/run_eval.mjs` over ≥ 25 scenarios; write results into README (accuracy top-1/top-3, hazard catch rate, leak count, % on-device, median latency per path).
- [ ] `docs/TEST-MATRIX.md`: exact Chrome version, flags, laptop specs, availability result; Moto G34 (Android version, `checkStatus` result).
- [ ] Accessibility pass (keyboard, labels, contrast, large text).
- [ ] Security rules audit (skill) + emulator tests.
- [ ] README final (template in `09-DEMO-AND-SUBMISSION.md`), architecture diagram, screenshots, APK release on GitHub.

## M7 — Video + submit [~4 h]
- [ ] Record per the script (≤ 2:50). English captions. Upload public to YouTube.
- [ ] Devpost: text description, platforms (Web + Android), repo URL, live URL, video URL, APK link.
- [ ] Final check against `02-HACKATHON-RULES.md`. Submit **at least 3 hours early**.
