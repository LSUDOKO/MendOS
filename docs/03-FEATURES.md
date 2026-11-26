# 03 — Features

Priorities: **P0** = must ship and be polished (the demo depends on it). **P1** = ship if P0 is solid. **P2** = stretch; only after P0 + P1.
"R#" points to the research basis in `04-RESEARCH-FEATURES.md`.

Scope rule: **low-risk repairs only** — Wi-Fi routers/modems, network cabling, washing-machine error codes and drain filters, dishwasher filters, monitors/PCs/peripherals (external, no opening power supplies), bike brakes and gears, loose hinges/fixtures, batteries and chargers. Everything else goes to "Call a pro".

---

## A. Core diagnosis (P0)

### F1. Snap & Diagnose (hybrid, on-device first) — P0
- Input: one photo (JPEG/PNG) + short symptom text + optional LED cadence (F2) + optional error code.
- Output: `DiagnosisCard` JSON (schema in `05-ARCHITECTURE.md`): device type, component, symptom summary, ranked hypotheses with probabilities, hazard class proposal, confidence, missing info, next checks.
- Web: `InferenceMode.ONLY_ON_DEVICE` when the photo is marked sensitive, otherwise `PREFER_ON_DEVICE`. Android (Moto G34): `PREFER_ON_DEVICE` → falls back to cloud.
- Accept: works with Wi-Fi off on Chrome desktop; card renders in < 10 s on the dev laptop; ledger shows `ON_DEVICE`.

### F2. LED Cadence Tapper — P0 (deterministic)
- A single photo can't show blinking. The user taps along with the LED for 3–5 seconds (or holds the button for "solid").
- Code classifies: `OFF | SOLID | SLOW_BLINK (~1 Hz) | FAST_BLINK (≥3 Hz) | DOUBLE_BLINK | IRREGULAR` from tap intervals, plus color picked from a palette.
- Accept: unit tests with recorded tap sequences; result is passed to F1 and to the next-best-check engine (R1).

### F3. Error-code reader — P0
- Washer / dishwasher / router display codes (e.g. "E24", "F21", "4C").
- Android: ML Kit Text Recognition (bundled model, works offline) reads the code from the camera.
- Web: user types it, or the on-device model reads it from the photo.
- Codes are matched first against the **Offline Repair Pack** (F7) for the user's exact model; the LLM only explains.

### F4. Deterministic Safety Gate — P0 (see `07-SAFETY-PRIVACY.md`)
- Hazard classes: `LOW_VOLTAGE_DC`, `BATTERY_LITHIUM`, `WATER_LOW_RISK`, `MECHANICAL`, and locked classes `MAINS_ELECTRICAL`, `GAS`, `HIGH_VOLTAGE_CAPACITOR`, `REFRIGERANT`, `MICROWAVE_INTERNAL`, `CRT`.
- The stricter of (model proposal, keyword/category rules) wins.
- Locked → hide DIY steps, show "Stop — call a licensed professional" + pro finder (F15).
- Unlocked → mandatory confirmations before step 1 (e.g. "Power adapter unplugged", "Towel under the drain cap").
- Accept: 100% of hazard test vectors are locked; tests prove no step text renders for locked classes.

### F5. Privacy Scrubber + Trust Receipt — P0
- Before any cloud call: mask Wi-Fi keys/passphrases, admin passwords, MAC addresses, serial numbers, IMEI, IP addresses, emails, phone numbers.
- Photos marked sensitive (default ON for router labels) never go to the cloud. The user can paint over regions and explicitly approve sending a redacted copy.
- Trust Receipt: two columns — "Kept on this device" vs. "Will be sent" (exact JSON). Approve / Cancel. Downloadable `audit-receipt.json`.
- Accept: 0 leaks across the scrubber test vectors; the cloud request payload is logged in dev mode and checked by tests.

### F6. Hybrid Router + Routing Ledger — P0
- Pure function `decideRoute(ctx) → { mode, reason, pipeline }` (see `05-ARCHITECTURE.md`).
- Ledger entry per AI call: time, feature, requested mode, actual `inferenceSource` (or `OFFLINE_PACK` / `DETERMINISTIC`), reason in plain words, bytes kept vs. sent, latency, schema-valid yes/no.
- UI: a slide-out "How this answer was made" drawer + badge on every card.
- Accept: badge always matches the SDK value; offline calls never show `IN_CLOUD`.

### F7. Offline Repair Packs ("cloud prepares, device performs") — P0
- When a user registers a device (F10), and is online, the cloud builds a small JSON pack for that exact model: LED meanings, error-code table, reset procedures, filter locations, common parts, tool list, with source URLs.
- Built with a cloud-only pipeline: `gemini-3.8-flash` + Google Search grounding + URL context, prompt stored as a **server prompt template** (F16). Validated against `repairPack.schema.json`.
- Stored in Firestore (offline persistence) so it is available with no internet.
- Ship 4 hand-checked **starter packs** in the repo (generic router/modem, front-load washer, LCD monitor + PSU brick, bicycle) so the app works for judges on first run.
- Accept: with network disabled, the router scenario still produces a diagnosis and steps from the pack.

### F8. Guided Fix Steps (step state machine) — P0
- Steps are a finite-state machine with guards (R5): a step can't be checked until its prerequisite is done.
- Read-aloud: Web Speech API (`speechSynthesis`) on web, `TextToSpeech` on Android — both work offline when a local voice is installed.
- Large-button "Next step" mode for hands-busy use.
- Accept: can complete the router reset flow fully offline.

### F9. Fix Verification — P1
- After the fix, snap an "after" photo (e.g. green WAN LED) or re-tap the cadence. On-device model compares before/after against the expected state.
- Marks the asset healthy, closes the repair log entry.

### F10. Home Asset Vault + Repair Log — P0
- Register devices (brand, model, category, purchase year — no serial numbers stored unmasked).
- Repair log entries sync between web and Android via Firestore (offline persistence on both).
- Accept: a scan done on the phone appears on the laptop within seconds when both are online; offline writes sync later.

### F11. Savings & E-waste Ledger — P1 (deterministic)
- For each successful repair: estimated money saved (replacement price range entered by the user or from the pack) and kg of e-waste avoided (category weight table in `packages/shared-core/impact/weights.json` with sources).
- Clearly labelled "estimate".

### F12. Judge Sandbox `/judges` — P0
- One-click anonymous sign-in, no setup.
- 5 preloaded scenarios with real photos you take yourself (see `09-DEMO-AND-SUBMISSION.md`).
- Capability banner: `LanguageModel.availability()` result, Remote Config values, App Check status, online/offline.
- "Export ledger" button.

---

## B. Cloud power-ups (separate cloud-only pipelines)

### F13. Service-manual deep dive — P1
- Upload a PDF manual (web). Cloud-only (`gemini-3.8-flash`): extract the troubleshooting table for the diagnosed fault, part numbers, test sequences. Results are cached into the device's repair pack.
- Never send the photo or personal data with the manual request.

### F14. Hands-free voice coach (Gemini Live API) — P1
- Live voice Q&A grounded on the current step and the scrubbed diagnosis card (`gemini-3.1-flash-live-preview`).
- Offline fallback: read-aloud of steps + voice-free big buttons.

### F15. Parts, repair café & e-waste drop-off finder (Maps grounding) — P1
- For a diagnosed consumable (e.g. "12 V 2 A barrel power adapter", "washer drain pump filter") or an unrepairable device, find nearby hardware stores, repair cafés, authorized service centres, or certified e-waste recyclers.
- Show the Maps source attributions as required by the "Grounding with Google Maps" usage requirements.
- Location is approximate (user enters city/area or grants browser location) and only sent with consent.

### F16. Server prompt templates — P1
- Store the safety classification prompt, the repair-pack compiler prompt and the manual-extraction prompt as Firebase server prompt templates so they can be versioned and updated without app releases. (Templates are cloud-only and not usable inside a hybrid model instance.)

### F17. Remote Config control panel — P0
- Parameters listed in `05-ARCHITECTURE.md`. Changing `cloud_model_fast` or `uncertainty_escalate_threshold` changes behaviour live — show this in the video.

---

## C. Research-derived features (details in `04-RESEARCH-FEATURES.md`)

| ID | Feature | Priority |
|---|---|---|
| R1 | **Next-Best-Check engine** — picks the next check with the highest expected information gain per effort/risk, instead of letting the LLM pick | P0 |
| R2 | **Uncertainty-gated escalation** — sample the on-device model 3×, measure disagreement (entropy); high uncertainty → escalate to cloud (scrubbed) or recommend a pro | P0 |
| R3 | **"Prove the symptom first" / "It's actually fine" verdict** — verify the reported fault before diagnosing; ask for verifiable details when the report is vague | P1 |
| R4 | **Layer-by-layer network triage** for routers: Power → Cable/link → WAN/ISP → IP/DHCP → DNS → Wi-Fi radio, with a stop-and-commit rule | P0 |
| R5 | **Step state machine with selective photo verification** — only ask for a verification photo when a step is ambiguous or risky | P1 |
| R6 | **Recall-biased, intent-aware hazard detection** — prefer false alarms; same action can be safe or not depending on the goal | P0 (part of F4) |
| R7 | **Listen Mode** — record the device's healthy sound once; later compare a new recording's spectrum to the user's own baseline (fans, pumps, hard drives) | P2 |
| R8 | **Can-Do meter** — show difficulty, time, tools and expected success odds to raise repair confidence | P1 |
| R9 | **Repair-or-replace advisor** — cost/convenience comparison including a repair café or pro option | P2 |

---

## D. Platform roles

| | Web Workbench (Chrome desktop, PWA) | Android Field Lens (Kotlin + Compose) |
|---|---|---|
| Main job | On-device diagnosis showcase, manuals, ledger, asset vault, `/judges` | Camera at the device, LED tapper, error-code OCR, read-aloud, voice coach, finder |
| On-device AI | Gemini Nano via Chrome Prompt API (through Firebase AI Logic) | Gemini Nano via ML Kit (through `firebase-ai-ondevice`) — **unavailable on Moto G34**, falls back to cloud |
| Offline | Nano + packs + deterministic rules | ML Kit OCR + packs + deterministic rules |
| Sync | Firestore offline persistence | Firestore offline persistence |

## E. Explicitly out of scope

- Opening power supplies, microwaves, TVs, CRTs; anything on mains wiring, gas, refrigerant, car airbags/high-voltage EV systems.
- Medical devices.
- Any automatic action on the user's network (MendOS never logs into the router admin page on the user's behalf).
