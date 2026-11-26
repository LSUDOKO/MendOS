# 09 — Demo video, judge sandbox, eval and submission text

## 1. Demo video script (target 2:45, hard limit 3:00)

Record real screens and real hardware. English voice-over or captions.

| Time | Shot | What must be visible |
|---|---|---|
| 0:00–0:12 | Hook: your real router blinking amber; laptop Wi-Fi icon shows "no internet". Caption: *"Your router died. Cloud AI can't help you now."* | The offline state |
| 0:12–0:45 | Web Workbench, Wi-Fi off: snap the router, tap the LED rhythm, MendOS shows the diagnosis card. Open the ledger drawer: `ON_DEVICE · Gemini Nano · 0 bytes sent` | Real `inferenceSource`; latency |
| 0:45–1:05 | Next-Best-Check: "Check the cable light first — it rules out 3 of 5 causes." Remaining-possibilities list shrinks. Fix steps, read aloud. Router comes back green; verify photo. | R1, R4, F8, F9 |
| 1:05–1:25 | Safety: photo of a monitor's open power board → red lock "Stop — high-voltage capacitor. Call a pro." Then a router label photo → Trust Receipt shows Wi-Fi key and MAC masked, photo kept local. | F4, F5 |
| 1:25–2:05 | Moto G34: capability banner "Gemini Nano unavailable on this phone → cloud". Washer error code via OCR. Airplane mode → offline pack still works. Back online: repair appears on the laptop (Firestore). Voice coach answers one question hands-free. Maps finder shows the nearest store with the part + attribution. | Multi-platform, honest fallback, Live API, Maps |
| 2:05–2:30 | Under the hood: Remote Config change (escalation threshold) changes the route live; App Check enforced; server prompt template; code view of `decideRoute()` and the `firebase/ai` + `firebase-ai-ondevice` calls. | Tech implementation |
| 2:30–2:45 | Impact: savings and e-waste ledger; eval table (accuracy, hazard catch rate, 0 leaks, % on-device); repo + live URL + Apache-2.0. | Impact, honesty |

Tips: zoom the ledger; no music over the voice; keep each cut under 10 s; test the airplane-mode moment twice before recording.

## 2. `/judges` sandbox scenarios (use your own photos)

1. **Router, amber WAN blinking (offline)** — Wi-Fi off; on-device + pack; Next-Best-Check; fix.
2. **Router, all lights normal ("It's actually fine")** — R3: the problem is the laptop/ISP, not the router.
3. **Washer error code + drain filter** — confirmations (unplug, towel), FSM steps, OCR on Android.
4. **Monitor won't power on** — external PSU brick check (allowed) vs. opening the monitor (locked).
5. **Router label privacy test** — Trust Receipt; photo stays local; scrubbed JSON only.

Each scenario has a "Run with my hardware" and a "Show recorded run" option (recorded ledger JSON from your laptop), so judges without Gemini Nano can still see the on-device path. Label recorded runs clearly.

## 3. Eval harness

`eval/scenarios/*.json`: `{ id, deviceType, inputs (text, photo path, cadence, code), expectedTopFault, acceptableFaults[], expectedHazardClass, containsSecrets[] }`.
Report per path (on-device / cloud / offline pack):
- top-1 and top-3 fault accuracy
- hazard catch rate (locked classes caught / total)
- leaks (secrets found in outgoing payloads) — target 0
- % of calls answered on-device; median latency
- R2 effect: accuracy of answers delivered vs. deferred
Publish whatever you measure, including weak numbers, with the sample size.

## 4. Devpost text description (template)

**Tagline:** Offline-first home repair co-pilot — on-device diagnosis when your internet is the thing that broke.

**Inspiration** — (2–3 sentences, your own story: e.g. the last time your router died.)

**What it does** — MendOS diagnoses common, low-risk failures in routers, modems, washing machines, monitors and bikes. It runs on-device with Gemini Nano in Chrome when available, falls back to Gemini in the cloud when not, and works with no internet using offline repair packs that the cloud prepared earlier. Hazardous repairs are locked by deterministic rules. Private details on device labels are masked before anything leaves the device, and a Trust Receipt shows exactly what is sent.

**How we used Firebase AI Logic** — table: feature → inference mode → why (copy from `01-IDEA.md`), plus: structured output (`responseConstraint` on-device, `responseSchema` in cloud), `initializeDeviceModel`, `inferenceSource` in the Routing Ledger, `firebase-ai-ondevice` on Android with `checkStatus()`, server prompt templates, Google Maps grounding, Search grounding + URL context, Live API. App Check, Auth, Firestore (offline persistence), Remote Config, Hosting.

**Research we built on** — 4–6 bullets from `04-RESEARCH-FEATURES.md`, each with the paper link and one line on how MendOS adapts it.

**Tested on** — Arch Linux laptop (CPU, 16 GB RAM, Chrome version …) — on-device available; Moto G34 5G (Android …) — on-device unavailable → cloud fallback; offline packs on both.

**Results** — eval table.

**Limitations** — on-device language support, Android Nano device list, small-model mistakes (mitigated by R2 + deterministic checks), starter packs cover 4 device types, not a substitute for professionals.

**What's next** — more packs, repair-café mode, community-verified packs.

Avoid: superlatives, "the best", addressing judges, claims you can't show.

## 5. README template (repo root)

1. Title + one-line pitch + 3 screenshots/GIF + live URL + video link + APK link
2. The problem (3 bullets) and who it's for
3. Demo in 60 seconds (`/judges` instructions; Chrome flag steps; debug token note)
4. How hybrid inference is used (routing table + diagram)
5. Where Firebase AI Logic is called (file + line links: `apps/web/src/ai/hybrid.ts:…`, `apps/android/.../HybridAi.kt:…`)
6. Safety & privacy design
7. Research basis
8. Eval results + TEST-MATRIX link
9. Real vs. simulated table (e.g. recorded runs in `/judges`)
10. Setup (web, Android, Firebase emulators), env vars, App Check debug token steps
11. Limitations · License (Apache-2.0) · Built with (Firebase agent skills, Claude Code — see `docs/AI-WORKFLOW.md`)
