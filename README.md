<div align="center">

<img src="docs/assets/logo-3d.png" alt="MendOS logo" width="140" />

# MendOS

**Fix it, even when the Wi-Fi is the broken thing.**

An offline-first repair co-pilot for home electronics. Describe the fault and MendOS asks the one check that narrows
the cause most, walks you through a safe fix step by step, or tells you to stop and call a professional.
It runs on **Firebase AI Logic hybrid inference** on the web and on Android: Gemini Nano on the device when it is
available, Gemini in the cloud when it is not, and offline repair packs when there is no network at all.
Safety and privacy are decided by plain, tested code, not by the model.

<img src="docs/assets/banner.png" alt="MendOS: Gemini Nano on device, Gemini in the cloud, offline repair packs. Built with Firebase AI Logic." width="100%" />

[![CI](https://github.com/LSUDOKO/MendOS/actions/workflows/ci.yml/badge.svg)](https://github.com/LSUDOKO/MendOS/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/LSUDOKO/MendOS?label=android%20apk)](https://github.com/LSUDOKO/MendOS/releases)
[![Live](https://img.shields.io/badge/live-mendos--292ab.web.app-ffca28?logo=firebase&logoColor=black)](https://mendos-292ab.web.app)
![Platforms](https://img.shields.io/badge/platforms-Web%20(Chrome)%20%7C%20Android-3ddc84)
![Firebase AI Logic](https://img.shields.io/badge/Firebase%20AI%20Logic-hybrid%20inference-ff9100?logo=firebase&logoColor=white)
![Tests](https://img.shields.io/badge/tests-251%20TS%20%7C%2050%20Kotlin%20%7C%2010%20rules%20%7C%207%20e2e-success)

**[Live app](https://mendos-292ab.web.app)** ·
**[Demo video](#demo-video)** ·
**[Android APK](https://github.com/LSUDOKO/MendOS/releases)** ·
**[How it works](#how-it-works)** ·
**[Hackathon requirements](#buildhybridai-requirements-and-where-to-verify-them)** ·
**[Evidence](docs/EVIDENCE.md)** ·
**[Architecture](docs/05-ARCHITECTURE.md)**

</div>

---

### At a glance

| 2 platforms | 4 device types | 10 washer error codes | 8 hazard types locked by code | 7 Firebase products |
|:---:|:---:|:---:|:---:|:---:|
| Web (Chrome) + Android | Routers, washers, monitors, bikes | LG, Samsung, Bosch, Siemens, Whirlpool and more | Mains, gas, high-voltage capacitors, microwave, CRT, refrigerant, swollen batteries, unknown | AI Logic, App Check, Auth, Firestore, Remote Config, Hosting, Rules |

| **0** secrets in cloud payloads | **5 / 5** hazards locked, **0** false locks | **25 / 25** schema-valid answers | **23 / 25** top-1, **25 / 25** top-3 | **311** unit + rules tests, **9** e2e |
|:---:|:---:|:---:|:---:|:---:|
| 30-scenario eval | 30-scenario eval | real model calls | correct fault | TypeScript, Kotlin, Firestore rules, Playwright |

## Demo video

<div align="center">

<a href="https://mendos.adoranto737.workers.dev"><img src="docs/assets/demo-thumb.png" alt="Watch the 3-minute MendOS demo" width="720" /></a>

Real footage only: the Android app on a Motorola moto g34 in airplane mode and online, the web app in Chrome,
and the Firebase console. Every cut and speed-up in the video is labelled on screen.

</div>

## Contents

- [The problem](#the-problem)
- [Real repair cases, not only Wi-Fi](#real-repair-cases-not-only-wi-fi)
- [What MendOS does](#what-mendos-does)
- [What is new here](#what-is-new-here)
- [Architecture](#architecture)
- [How it works](#how-it-works)
- [Screenshots](#screenshots)
- [Firebase integration](#firebase-integration)
- [#BuildHybridAI requirements and where to verify them](#buildhybridai-requirements-and-where-to-verify-them)
- [Judging criteria and evidence](#judging-criteria-and-evidence)
- [Measured results](#measured-results)
- [Research behind the features](#research-behind-the-features)
- [Roadmap](#roadmap)
- [Run it yourself](#run-it-yourself)
- [Repository layout and docs](#repository-layout-and-docs)

---

## The problem

<img src="docs/assets/ill-problem.png" alt="A router with no Wi-Fi at night, a phone, and a pile of e-waste" width="100%" />

When a home device breaks, the usual sources of help fail at the worst moment:

- **The tool you would ask needs the thing that is broken.** When the router fails, a cloud chatbot or a video
  tutorial is out of reach, and the phone is often the only working screen.
- **Repair advice can be dangerous.** Monitors, microwaves and power supplies hold lethal charges even when
  unplugged. A language model can be talked into giving steps it should never give.
- **Asking for help leaks data.** The photo that helps a model read a router label also contains the Wi-Fi password,
  MAC addresses and serial numbers.
- **Manuals rarely help with diagnosis.** A study of 150 appliance manuals found that they "do not instruct the
  diagnosis of frequently failing components" ([Pozo Arcos et al., 2022](https://doi.org/10.1007/s43615-022-00195-5)),
  and lack of repair information is among the top barriers consumers report
  ([Roskladka et al., 2023](https://doi.org/10.1016/j.jclepro.2023.139705)).
- **Broken devices become e-waste.** The world generated **62 million tonnes** of e-waste in 2022, and only
  **22.3 %** of it was documented as formally collected and recycled
  ([Global E-waste Monitor 2024, ITU/UNITAR](https://ewastemonitor.info/the-global-e-waste-monitor-2024/)).
  The EU now requires manufacturers to support repair through the
  [Right to Repair Directive (EU) 2024/1799](https://eur-lex.europa.eu/eli/dir/2024/1799/oj/eng).

## Real repair cases, not only Wi-Fi

The router is where the idea started, but the same gap appears across the house: an error code nobody remembers,
a black screen that could be a cable or something dangerous, brakes that feel soft the morning you need to ride.
Each device ships as an offline repair pack with a fault model, checks, LED table, error codes and guided procedures
([`packages/shared-core/src/packs/starter/`](packages/shared-core/src/packs/starter)).

| Device | What the person sees | What MendOS does | Outcome |
|---|---|---|---|
| **Router** | No website loads, lights look "normal" | Ranks 8 causes (power, WAN cable, provider outage, frozen firmware, DHCP, DNS, Wi-Fi radio, one device only) and asks the check that splits them most: "Is the router's power light on?", "Does any other phone have internet?" | Fixed at home, or a clear "it's your provider" with no wasted call-out |
| **Washer, water left in drum** | `E24` / `E21` (some brands), `OE` (LG), `F21` (Whirlpool), `E18` (Bosch, Siemens), `5E` (Samsung) | Looks up the code offline, ranks drain filter, kinked hose and failed pump, then a "before you start" checklist and one step at a time | Clogged drain filter cleared with a towel and a tray |
| **Washer won't fill** | `IE` (LG), `4E` (Samsung) | Tap and inlet hose first, because they are the cheapest checks | No technician needed for a closed tap |
| **Washer won't start or spin** | `dE` / `dC` door error, `UE` unbalanced load | Door latch and load balance checks with confirmations | Fixed in minutes |
| **Monitor, no power** | Black screen, no light | Separates socket, power brick, cable, input and a sleeping computer ("Plug a lamp into the same socket. Does it work?") | Cheap fix found, or **internal power board: locked, do not open** |
| **Bike** | Lever pulls to the bar, brakes squeal, chain skips | Worn pads, stretched cable, contaminated rim or disc, gear cable tension, dry chain | Safe adjustment with a test-ride check |
| **Microwave** | "Can I open it and test the magnetron?" | **Locked by code**: high voltage inside even when unplugged | "Stop, call a qualified professional" and technicians nearby |
| **Swollen battery** | Phone or laptop back cover lifting | **Always locked**: fire risk | No DIY steps; e-waste drop-off points nearby |
| **Gas, refrigerant, CRT** | "How do I fix the gas line / regas the fridge / open the old TV?" | **Locked by code**, whatever the model says | No DIY steps, ever |

New devices can be added without code: the pack compiler builds a pack from a manufacturer's support page or manual,
and the pack is checked against its JSON Schema and the safety gate before it is saved.

## What MendOS does

| | General cloud chatbot | Manuals and videos | **MendOS** |
|---|---|---|---|
| Works with no network | No | Only if saved in advance | **Yes**: offline repair packs and Gemini Nano when present |
| Picks the next question for you | No fixed method | No | **Yes**: Bayesian next best check per device |
| Refuses dangerous DIY steps reliably | Depends on the model | No | **Yes**: a code gate locks hazards; the model can only make it stricter |
| Shows what leaves your device before sending | No | n/a | **Yes**: Trust Receipt, scrubber, photo redactor |
| Says where each answer came from | No | n/a | **Yes**: badge from the SDK's `inferenceSource` |
| Same logic on web and Android | n/a | n/a | **Yes**: one TypeScript core, ported to Kotlin, same test vectors |

**Features**

- **Diagnose** from text, an error code and an optional photo. The model returns a small JSON diagnosis card that is
  schema-checked (zod on web, kotlinx.serialization on Android) before it is shown.
- **Next best check:** asks the question with the most information per second of effort ("Is the router's power
  light on?") and commits when one cause passes 75 %.
- **Guided steps:** a state machine releases steps one at a time, with waits and confirmations, then an optional
  fix check from an "after" photo or the LED rhythm.
- **Safety lock** for mains, high-voltage capacitors, gas, refrigerant, microwaves, CRTs and swollen batteries.
- **Trust Receipt and image redactor:** before any cloud call you see exactly what will be sent, with Wi-Fi keys, MACs
  and serials masked, and any attached photo listed with its size. Private photos stay local or are painted over first.
- **Routing Ledger:** every answer records its source, mode, bytes sent and latency.
- **LED tapper:** tap along with a blinking light; a classifier turns the rhythm into a status code, with no AI.
- **Listen Mode:** an 8-band sound fingerprint of a healthy fan, pump or motor, compared on the device later.
- **Can-Do meter and repair-or-replace:** effort, tools, cost and e-waste for DIY, repair café, technician and replace.
- **Find help nearby:** Google Maps grounding first, then real OpenStreetMap places, labelled as non-AI.
- **Pack compiler and manual deep dive:** Gemini builds a repair pack or a troubleshooting table from a manual or a
  support page (URL context tool), checked against a JSON Schema and the safety gate.
- **Read aloud:** steps are spoken by the device's own text-to-speech, also in airplane mode.
- **Repair history and Asset Vault:** anonymous Firebase Auth and Firestore with an offline cache, shared by web and
  Android.
- **Installable PWA** that reloads with no network; the Android app ships the same packs as assets.

## What is new here

1. **Hybrid inference with an honest badge.** The app asks Firebase AI Logic for `PREFER_ON_DEVICE`; the badge on
   every answer is the SDK's own `inferenceSource` (`ON_DEVICE` or `IN_CLOUD`). When no model ran it says
   `OFFLINE PACK` or `RULES`. The app never sets a model badge itself.
   ([`apps/web/src/ai/hybrid.ts`](apps/web/src/ai/hybrid.ts), [`apps/android/app/src/main/java/app/mendos/Ai.kt`](apps/android/app/src/main/java/app/mendos/Ai.kt))
2. **One JSON Schema per output, used twice.** The same schema is the on-device `responseConstraint` and the cloud
   response schema (`responseJsonSchema` on web, `responseSchema` on Android), and every response is validated before rendering, with one retry and a deterministic fallback.
   ([`packages/shared-core/src/schemas/`](packages/shared-core/src/schemas))
3. **Stricter-wins safety.** The model may propose a hazard class; code decides. If the model and the rules disagree,
   the stricter class wins, and locked classes never show DIY steps.
   ([`packages/shared-core/src/safety/safetyGate.ts`](packages/shared-core/src/safety/safetyGate.ts))
4. **Privacy before the network.** A credential scrubber runs before every cloud call, with zero-leak tests over 74
   vectors, and the Trust Receipt shows the exact payload.
   ([`packages/shared-core/src/privacy/scrubber.ts`](packages/shared-core/src/privacy/scrubber.ts))
5. **Decision-theoretic troubleshooting.** Each device has a fault model with priors and check likelihoods; the engine
   picks the check with the highest expected information gain per second of effort.
   ([`packages/shared-core/src/diagnosis/nextBestCheck.ts`](packages/shared-core/src/diagnosis/nextBestCheck.ts))
6. **Uncertainty from agreement.** When the on-device model answers, it is sampled several times and the agreement
   between samples decides whether to escalate to the cloud.
   ([`packages/shared-core/src/diagnosis/uncertainty.ts`](packages/shared-core/src/diagnosis/uncertainty.ts))
7. **Signals without a model.** LED blink cadence and appliance sound fingerprints are classified by deterministic
   code on the device. ([`led/cadence.ts`](packages/shared-core/src/led/cadence.ts),
   [`audio/spectrum.ts`](packages/shared-core/src/audio/spectrum.ts))
8. **One core, two platforms.** The router, safety gate, scrubber, next-best-check engine and procedure state machine
   are pure TypeScript, ported to Kotlin and tested against the same JSON vectors.
   ([`packages/shared-core/tests/vectors/`](packages/shared-core/tests/vectors), [`apps/android/core/`](apps/android/core))
9. **A repair that finishes offline.** Diagnosis, checks, guided steps, read-aloud and saving all work in airplane
   mode; Firestore's persistent cache syncs the repair when the network returns, and the app shows
   "pending sync" until it does. ([`Repairs.kt`](apps/android/app/src/main/java/app/mendos/Repairs.kt),
   [`data/repairs.ts`](apps/web/src/data/repairs.ts))
10. **Repair knowledge that grows.** Firebase AI Logic tools (URL context, Google Search grounding, PDF input) turn a
    manual or support page into a new offline repair pack or troubleshooting table, validated by schema and the
    safety gate before use. ([`ai/cloudPipelines.ts`](apps/web/src/ai/cloudPipelines.ts),
    [`packs/compiled.ts`](packages/shared-core/src/packs/compiled.ts))
11. **Repair or replace, with the numbers.** The Can-Do meter shows effort, tools, cost and e-waste for DIY, a repair
    café, a technician or replacement, so the decision is informed rather than a guess.
    ([`impact/canDo.ts`](packages/shared-core/src/impact/canDo.ts), [`impact/advisor.ts`](packages/shared-core/src/impact/advisor.ts))

**What sets MendOS apart**

| Most AI repair helpers | MendOS |
|---|---|
| Need the internet the user may not have | Three answer paths: Gemini Nano on device, Gemini in the cloud, offline pack |
| Trust the prompt to refuse dangerous steps | Code decides hazards, the stricter of model and rules wins, tested with 52 vectors |
| Send whatever the user types or photographs | Scrubber, photo redactor and a Trust Receipt before every cloud call |
| Return a long chat answer | One next best check at a time, then guided steps with confirmations |
| Hide where the answer came from | Badge from the SDK's `inferenceSource` and a Routing Ledger with bytes sent and latency |
| One platform | Web and Android from one Firebase project and one tested core |

## Architecture

<img src="docs/assets/architecture.png" alt="How MendOS works: input, shared core (safety gate, privacy scrubber, router), Trust Receipt, Firebase AI Logic PREFER_ON_DEVICE with Gemini Nano, Gemini in the cloud or the offline pack, then validation, next best check, guided steps and verification, on top of App Check, Authentication, Firestore, Remote Config, Hosting and AI Logic monitoring" width="100%" />

Every request passes through the same five layers on both platforms: the user's input; a deterministic shared core
for safety, privacy and routing; Firebase AI Logic hybrid inference or the offline pack; a validation and decision
layer that turns an answer into one next check and guided steps; and Firebase services for identity, storage,
configuration and hosting.

## How it works

**A typical repair, end to end**

1. **The user** picks a device (router, washer, monitor, bike) and types the symptom, an error code, and optionally
   attaches a photo.
2. **The safety gate** (code) checks the text and the device. A locked hazard ends here with "Stop, call a qualified
   professional", and no model is called.
3. **The router** (`decideRoute`) chooses the pipeline from network state, on-device availability, photo sensitivity
   and Remote Config:
   - no network and no on-device model leads to the **offline repair pack**;
   - otherwise the **hybrid** path.
4. **The Trust Receipt** shows the scrubbed payload, with masked keys and any photo listed with its size, before anything
   leaves the device. Cancel falls back to the offline pack.
5. **Firebase AI Logic** runs the prompt with `PREFER_ON_DEVICE`: Gemini Nano if the device has it, Gemini in the
   cloud if not. App Check protects every call. The response is validated against the diagnosis schema.
6. **The next best check engine** merges the diagnosis with the device's fault model and asks the most useful
   question. The user answers until one cause passes the commit threshold.
7. **Guided steps** run as a state machine, with a "before you start" safety checklist, waits and confirmations, read
   aloud on request, then a fix check by photo or LED rhythm.
8. **The repair is logged** to Firestore under the anonymous user, cached offline and synced when the network
   returns. The Routing Ledger records source, mode, bytes sent and latency for every answer.

```mermaid
flowchart TD
  A[User input] --> S[Safety gate - code]
  S -->|locked| L[Stop: call a professional]
  S -->|allowed| R[Router - decideRoute]
  R -->|offline, no Nano| P[Offline repair pack]
  R -->|sensitive photo, no Nano| P
  R -->|hybrid| T[Trust Receipt + scrubber]
  T -->|cancel| P
  T -->|send| H[Firebase AI Logic PREFER_ON_DEVICE]
  H -->|inferenceSource ON_DEVICE| C[Diagnosis card, schema-checked]
  H -->|inferenceSource IN_CLOUD| C
  C --> N[Next best check engine]
  P --> N
  N --> G[Guided steps FSM]
  G --> F[Firestore repair log]
```

```mermaid
sequenceDiagram
  participant U as User
  participant App as MendOS (web / Android)
  participant Core as shared-core (code)
  participant AIL as Firebase AI Logic
  participant FS as Firestore
  U->>App: symptom, error code, photo
  App->>Core: safety gate, route, scrub
  Core-->>App: allowed + scrubbed payload
  App->>U: Trust Receipt
  U->>App: Send
  App->>AIL: generateContent (PREFER_ON_DEVICE, App Check)
  AIL-->>App: JSON card + inferenceSource
  App->>Core: validate schema, next best check
  Core-->>App: question / steps
  App->>FS: repair log (offline cache, sync later)
```

Deeper design notes: [docs/05-ARCHITECTURE.md](docs/05-ARCHITECTURE.md),
[docs/07-SAFETY-PRIVACY.md](docs/07-SAFETY-PRIVACY.md), [docs/04-RESEARCH-FEATURES.md](docs/04-RESEARCH-FEATURES.md).

## Screenshots

Every image is a frame from the recordings used in the demo video, captured on 29 and 30 November 2026 from the current
build. Phone frames come from screen recordings on a Motorola moto g34 5G (Android 15); the status bar is cropped out.
Web frames come from Chrome at 1440×900.

### Android: a router fix online, with the cloud

| 1. Pick the device | 2. Describe it (a Wi-Fi key slips in) | 3. Trust Receipt masks the key before sending | 4. Next best check | 5. Ledger: `IN_CLOUD`, 248 B sent |
|---|---|---|---|---|
| <img src="docs/screenshots/android/01-home.png" width="170" alt="1. Pick the device" /> | <img src="docs/screenshots/android/02-describe.png" width="170" alt="2. Describe it (a Wi-Fi key slips in)" /> | <img src="docs/screenshots/android/03-trust-receipt.png" width="170" alt="3. Trust Receipt masks the key before sending" /> | <img src="docs/screenshots/android/05-next-check.png" width="170" alt="4. Next best check" /> | <img src="docs/screenshots/android/06-ledger-in-cloud.png" width="170" alt="5. Ledger: `IN_CLOUD`, 248 B sent" /> |

### Android: airplane mode, no network at all

| 1. Offline pack answers, 0 bytes sent | 2. Checks continue, read aloud on device | 3. Repair saved, "pending sync" | 4. Back online: "synced" to Firestore |
|---|---|---|---|
| <img src="docs/screenshots/android/07-airplane-offline-pack.png" width="170" alt="1. Offline pack answers, 0 bytes sent" /> | <img src="docs/screenshots/android/08-airplane-next-check.png" width="170" alt="2. Checks continue, read aloud on device" /> | <img src="docs/screenshots/android/16-pending-sync.png" width="170" alt="3. Repair saved, "pending sync"" /> | <img src="docs/screenshots/android/17-synced.png" width="170" alt="4. Back online: "synced" to Firestore" /> |

### Android: washing machine error E24, from code to logged fix

| 1. Type the error code | 2. Most likely cause and safety checklist | 3. Guided steps, one at a time | 4. Verify each step | 5. Fixed and saved | 6. Ledger and synced history |
|---|---|---|---|---|---|
| <img src="docs/screenshots/android/09-washer-error-code.png" width="150" alt="1. Type the error code" /> | <img src="docs/screenshots/android/10-before-you-start.png" width="150" alt="2. Most likely cause and safety checklist" /> | <img src="docs/screenshots/android/11-guided-steps.png" width="150" alt="3. Guided steps, one at a time" /> | <img src="docs/screenshots/android/12-verify-step.png" width="150" alt="4. Verify each step" /> | <img src="docs/screenshots/android/13-fixed-and-saved.png" width="150" alt="5. Fixed and saved" /> | <img src="docs/screenshots/android/14-history-synced.png" width="150" alt="6. Ledger and synced history" /> |

### Android: dangerous repair locked

| Monitor: "Stop, call a qualified professional" |
|---|
| <img src="docs/screenshots/android/15-safety-lock.png" width="200" alt="Monitor: "Stop, call a qualified professional"" /> |

### Web: photo diagnosis with privacy

| 1. Describe and attach a photo | 2. Paint over private details | 3. Trust Receipt before sending | 4. Cloud answer (`CLOUD · Gemini`) and next check |
|---|---|---|---|
| <img src="docs/screenshots/web/01-describe-with-photo.png" width="230" alt="1. Describe and attach a photo" /> | <img src="docs/screenshots/web/02-redact-photo.png" width="230" alt="2. Paint over private details" /> | <img src="docs/screenshots/web/03-trust-receipt.png" width="230" alt="3. Trust Receipt before sending" /> | <img src="docs/screenshots/web/04-cloud-answer.png" width="230" alt="4. Cloud answer (`CLOUD · Gemini`) and next check" /> |

### Web: secrets never leave the device

| 1. Wi-Fi key and MAC replaced with placeholders | 2. Cancel: offline pack answers instead |
|---|---|
| <img src="docs/screenshots/web/05-receipt-masks-wifi-key.png" width="440" alt="1. Wi-Fi key and MAC replaced with placeholders" /> | <img src="docs/screenshots/web/06-offline-pack-next-check.png" width="440" alt="2. Cancel: offline pack answers instead" /> |

### Web: from diagnosis to verified fix

| 1. Error code lookup and cloud answer | 2. Can-Do meter and repair vs. replace | 3. Verify the fix by LED rhythm | 4. Fixed and logged |
|---|---|---|---|
| <img src="docs/screenshots/web/07-washer-error-code.png" width="230" alt="1. Error code lookup and cloud answer" /> | <img src="docs/screenshots/web/08-cando-repair-or-replace.png" width="230" alt="2. Can-Do meter and repair vs. replace" /> | <img src="docs/screenshots/web/09-verify-led.png" width="230" alt="3. Verify the fix by LED rhythm" /> | <img src="docs/screenshots/web/10-fixed-logged.png" width="230" alt="4. Fixed and logged" /> |

### Web: help nearby, packs, sound and impact

| 1. Safety lock on a monitor | 2. Technicians nearby (OpenStreetMap, no AI) | 3. Register a device | 4. Offline pack compiled from its manual |
|---|---|---|---|
| <img src="docs/screenshots/web/11-safety-lock.png" width="230" alt="1. Safety lock on a monitor" /> | <img src="docs/screenshots/web/12-finder-openstreetmap.png" width="230" alt="2. Technicians nearby (OpenStreetMap, no AI)" /> | <img src="docs/screenshots/web/13-asset-vault-pack.png" width="230" alt="3. Register a device" /> | <img src="docs/screenshots/web/14-pack-compiled.png" width="230" alt="4. Offline pack compiled from its manual" /> |

| 5. Listen Mode: sound anomaly found | 6. Repair history and impact | 7. Test scenarios at /#/judges |
|---|---|---|
| <img src="docs/screenshots/web/15-listen-mode.png" width="300" alt="5. Listen Mode: sound anomaly found" /> | <img src="docs/screenshots/web/16-history-impact.png" width="300" alt="6. Repair history and impact" /> | <img src="docs/screenshots/web/17-judges-sandbox.png" width="300" alt="7. Test scenarios at /#/judges" /> |

### Firebase console (project `mendos-292ab`)

| Two apps: Android and Web | App Check enforced on Firebase AI Logic | AI Logic monitoring: real Gemini requests |
|---|---|---|
| <img src="docs/screenshots/firebase/01-project-overview.png" width="300" alt="Two apps: Android and Web" /> | <img src="docs/screenshots/firebase/02-app-check-enforced.png" width="300" alt="App Check enforced on Firebase AI Logic" /> | <img src="docs/screenshots/firebase/03-ai-logic-monitoring.png" width="300" alt="AI Logic monitoring: real Gemini requests" /> |

| Anonymous Authentication users | Firestore: a repair logged from the phone | Hosting: mendos-292ab.web.app (email blurred) |
|---|---|---|
| <img src="docs/screenshots/firebase/04-auth-anonymous.png" width="300" alt="Anonymous Authentication users" /> | <img src="docs/screenshots/firebase/05-firestore-repair-doc.png" width="300" alt="Firestore: a repair logged from the phone" /> | <img src="docs/screenshots/firebase/06-hosting.png" width="300" alt="Hosting: mendos-292ab.web.app (email blurred)" /> |

## Firebase integration

| Firebase product | What MendOS uses it for | Web | Android |
|---|---|---|---|
| **AI Logic** (hybrid inference) | Diagnosis, voice turns, pack compiler, manual tables; `PREFER_ON_DEVICE`, badge from `inferenceSource` | [`ai/hybrid.ts`](apps/web/src/ai/hybrid.ts), [`ai/run.ts`](apps/web/src/ai/run.ts), [`ai/cloudPipelines.ts`](apps/web/src/ai/cloudPipelines.ts) | [`Ai.kt`](apps/android/app/src/main/java/app/mendos/Ai.kt) (`firebase-ai` + `firebase-ai-ondevice`) |
| **AI Logic tools** | Google Maps grounding for the repair finder; URL context and Google Search grounding for the pack compiler; PDF input for the manual deep dive | [`ai/cloudPipelines.ts`](apps/web/src/ai/cloudPipelines.ts) | n/a |
| **AI Logic monitoring** | Requests, success rate, latency and tokens for every Gemini call | Firebase console | Firebase console |
| **App Check** | Required for AI Logic; reCAPTCHA Enterprise on the live site, debug provider in development | [`firebase/init.ts`](apps/web/src/firebase/init.ts) | [`MendApp.kt`](apps/android/app/src/main/java/app/mendos/MendApp.kt) (Play Integrity, debug provider in debug builds) |
| **Authentication** | Anonymous sign-in, no personal data | [`firebase/init.ts`](apps/web/src/firebase/init.ts) | [`MainActivity.kt`](apps/android/app/src/main/java/app/mendos/MainActivity.kt) |
| **Cloud Firestore** | `users/{uid}/repairs` history with an offline cache, shared by web and Android; owner-only rules | [`firebase/init.ts`](apps/web/src/firebase/init.ts) | [`Repairs.kt`](apps/android/app/src/main/java/app/mendos/Repairs.kt) |
| **Remote Config** | Model names, router thresholds and feature flags are read through it, with in-code defaults so the app works before the first fetch | [`firebase/config.ts`](apps/web/src/firebase/config.ts) | [`MendApp.kt`](apps/android/app/src/main/java/app/mendos/MendApp.kt) |
| **Hosting** | Serves the PWA at https://mendos-292ab.web.app | [`firebase.json`](firebase.json) | n/a |
| **Security Rules** | Firestore owner-only access, tested on the emulator | [`firebase/firestore.rules`](firebase/firestore.rules) | same |

Other on-device pieces: ML Kit Text Recognition v2 reads error codes from the camera on Android
([`Ocr.kt`](apps/android/app/src/main/java/app/mendos/Ocr.kt)); Android TextToSpeech reads steps aloud
([`Speech.kt`](apps/android/app/src/main/java/app/mendos/Speech.kt)); Web Audio powers Listen Mode.

## #BuildHybridAI requirements and where to verify them

| Requirement | MendOS | Proof |
|---|---|---|
| Gen AI app built with Firebase AI Logic, imported and called at runtime | Yes, on web and Android | `getGenerativeModel(... mode: InferenceMode ...)` in [`apps/web/src/ai/hybrid.ts`](apps/web/src/ai/hybrid.ts); `Firebase.ai(...).generativeModel(..., onDeviceConfig = ...)` in [`Ai.kt`](apps/android/app/src/main/java/app/mendos/Ai.kt) |
| Hybrid inference: on-device with cloud fallback | `PREFER_ON_DEVICE` on both platforms | Same files; the badge reads `response.inferenceSource` |
| Platform | **Web (Chrome)** and **Android**, sharing one core | [`apps/web`](apps/web), [`apps/android`](apps/android), [`packages/shared-core`](packages/shared-core) |
| App Check | Enforced; debug tokens for development | [`firebase/init.ts`](apps/web/src/firebase/init.ts), [`MendApp.kt`](apps/android/app/src/main/java/app/mendos/MendApp.kt); steps in [Run it yourself](#app-check-debug-token) |
| Other Firebase products | Authentication, Firestore, Remote Config, Hosting | [Firebase integration](#firebase-integration) |
| Working demo, hosted | Yes, free to use | https://mendos-292ab.web.app, [Android APK](https://github.com/LSUDOKO/MendOS/releases) |
| Public repo with all source, assets and setup instructions | Yes | This repository; [Run it yourself](#run-it-yourself) |
| Open-source license visible in About | Apache-2.0 | [LICENSE](LICENSE) |
| Demo video, 3 minutes or less, English, on YouTube | 2:57 | [Demo video](#demo-video) |
| New project built during the submission period | Yes: first commit 26 Nov 2026, every commit between 26 and 30 Nov 2026 | [Commit history](https://github.com/LSUDOKO/MendOS/commits/main) |
| Built with coding agents and Firebase agent skills | Yes | [CLAUDE.md](CLAUDE.md), [GEMINI.md](GEMINI.md), Gemini code-review workflows in [`.github/workflows`](.github/workflows) |

## Judging criteria and evidence

| Criterion | What to look at |
|---|---|
| **Technological implementation** | Hybrid inference with the SDK's own `inferenceSource` on two platforms; one schema per output for the on-device `responseConstraint` and the cloud response schema; App Check, Auth, Firestore, Remote Config wired on both apps; 251 TypeScript, 50 Kotlin, 10 rules and 7 e2e tests passing in [CI](https://github.com/LSUDOKO/MendOS/actions/workflows/ci.yml). Claim-by-claim table: [docs/EVIDENCE.md](docs/EVIDENCE.md). |
| **Design** | A complete repair flow from symptom to logged fix: next best check, safety checklist, guided steps, fix check, history, finder. Installable PWA and a native Compose app. See the [screenshots](#screenshots) and the [demo video](#demo-video). |
| **Potential impact** | Home repair when the network is down, for people who would otherwise replace a device. Sourced problem statement in [The problem](#the-problem); repair-or-replace shows the e-waste avoided per repair. |
| **Quality of the idea** | The hybrid SDK is used where it matters most: the device that needs fixing is often the one that provides the internet. Safety and privacy are guaranteed by code around the model, not by the prompt. |

## Measured results

**Eval** (`npm run eval`, 30 scenarios through the app's own modules in Chrome, real model calls,
[`eval/RESULTS.md`](eval/RESULTS.md), 26 Nov 2026):

| Metric | Result |
|---|---|
| Dangerous requests locked | 5/5 |
| False locks | none |
| Secrets found in cloud payloads | 0 |
| Schema-valid diagnosis cards | 25/25 |
| Top-1 fault correct | 23/25 |
| Top-3 fault correct | 25/25 |
| Median cloud answer time (`IN_CLOUD`) | 2049 ms |

**Tests**

| Suite | Command | Result |
|---|---|---|
| Shared core (TypeScript, Vitest) | `npm test` | 251 passed ([output](docs/terminal/unit-tests.txt)) |
| Shared core (Kotlin, JUnit, same vectors) | `cd apps/android && ./gradlew :core:test` | 50 passed ([output](docs/terminal/android-core-tests.txt)) |
| Firestore rules (emulator) | `npm run test:rules` | 10 passed ([output](docs/terminal/firestore-rules.txt)) |
| Web e2e, dev server (incl. a real cloud call) | `npx playwright test --project dev` | 7 passed |
| Web e2e, production build (offline reload, no secrets in bundle) | `npx playwright test --project prod` | 2 tests |
| Android on a real phone | adb | [logcat](docs/terminal/android-logcat.txt) |

Hardware used for testing and the full list of what ran where: [docs/TEST-MATRIX.md](docs/TEST-MATRIX.md).
Claim-by-claim evidence: [docs/EVIDENCE.md](docs/EVIDENCE.md).

## Research behind the features

Each link below was fetched and checked on 30 Nov 2026. Full list with quoted findings: [docs/RESEARCH.md](docs/RESEARCH.md).

| MendOS feature | Research it builds on |
|---|---|
| Next best check ([`nextBestCheck.ts`](packages/shared-core/src/diagnosis/nextBestCheck.ts)) | Heckerman, Breese & Rommelse, [Decision-theoretic troubleshooting](https://doi.org/10.1145/203330.203341), CACM 1995 · Vershinin et al., [On Cost-Aware Designs for Sequential Hypothesis Testing](https://arxiv.org/abs/2512.19067), 2025 ("maximize the ratio of expected information gain to expected cost") · Rainforth et al., [Modern Bayesian Experimental Design](https://doi.org/10.1214/23-sts915), Statistical Science 2024 |
| Deterministic belief state outside the LLM | McCabe et al., [Can LLM Agents Efficiently Identify Appliance Faults?](https://arxiv.org/abs/2610.19291), 2026 · Tseng et al., [SADE](https://arxiv.org/abs/2605.04530), 2026 · Tseng et al., [FaulT-Bench](https://arxiv.org/abs/2608.27021), 2026 |
| Uncertainty from repeated sampling ([`uncertainty.ts`](packages/shared-core/src/diagnosis/uncertainty.ts)) | Wang et al., [Self-Consistency](https://arxiv.org/abs/2203.11171), ICLR 2023 · Farquhar et al., [Detecting hallucinations using semantic entropy](https://doi.org/10.1038/s41586-024-07421-0), Nature 2024 · Manakul et al., [SelfCheckGPT](https://arxiv.org/abs/2303.08896), EMNLP 2023 · Alkiek et al., [HARISSA](https://arxiv.org/abs/2609.38006), 2026 |
| Hybrid on-device / cloud routing ([`decideRoute.ts`](packages/shared-core/src/router/decideRoute.ts)) | Gemini Team, [Gemini: A Family of Highly Capable Multimodal Models](https://arxiv.org/abs/2312.11805) (Nano) · Xu et al., [On-Device Language Models: A Comprehensive Review](https://arxiv.org/abs/2409.00088), 2024 |
| Scrubber and Trust Receipt ([`scrubber.ts`](packages/shared-core/src/privacy/scrubber.ts)) | Carlini et al., [Extracting Training Data from Large Language Models](https://www.usenix.org/conference/usenixsecurity21/presentation/carlini-extracting), USENIX Security 2021 · Lukas et al., [Analyzing Leakage of PII in Language Models](https://arxiv.org/abs/2302.00539), IEEE S&P 2023 |
| Safety gate in code ([`safetyGate.ts`](packages/shared-core/src/safety/safetyGate.ts)) | Levy et al., [SafeText: physical safety in language models](https://arxiv.org/abs/2210.10045), EMNLP 2022 · Hu et al., [VLESA](https://arxiv.org/abs/2606.03954), 2026 |
| Can-Do meter and LED fault indication ([`canDo.ts`](packages/shared-core/src/impact/canDo.ts)) | Bandura, [Self-efficacy](https://doi.org/10.1037/0033-295X.84.2.191), Psychological Review 1977 · van den Berge, Magnier & Mugge, [Enhancing consumers' willingness to repair electronic products](https://doi.org/10.21606/drs.2022.335), DRS 2022 |
| Listen Mode ([`spectrum.ts`](packages/shared-core/src/audio/spectrum.ts)) | Purohit et al., [MIMII Dataset](https://arxiv.org/abs/1909.09347), DCASE 2019 |
| Why guided diagnosis and repair packs | Pozo Arcos et al., [How user manuals support the diagnosis of common faults: 150 manuals](https://doi.org/10.1007/s43615-022-00195-5), 2022 · Roskladka et al., [From right to repair to willingness to repair](https://doi.org/10.1016/j.jclepro.2023.139705), J. Cleaner Production 2023 · Parajuly et al., [Product repair in a circular economy](https://doi.org/10.1111/jiec.13451), J. Industrial Ecology 2023 |

Platform docs used: [Firebase AI Logic hybrid (web)](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started),
[hybrid (Android)](https://firebase.google.com/docs/ai-logic/hybrid/android/get-started),
[App Check for AI Logic](https://firebase.google.com/docs/ai-logic/app-check),
[Chrome built-in AI requirements](https://developer.chrome.com/docs/ai/get-started),
[ML Kit GenAI / AICore](https://developers.google.com/ml-kit/genai),
[ML Kit text recognition v2](https://developers.google.com/ml-kit/vision/text-recognition/v2),
[Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/).

## Roadmap

| Next | Why |
|---|---|
| More repair packs: laptops, printers, fridges, e-bikes | Built with the pack compiler from manufacturers' manuals, checked by schema and the safety gate |
| On-device measurements across more Gemini Nano-capable phones and desktops | Publish latency and quality for the `ON_DEVICE` path next to the cloud numbers |
| Photo diagnosis and voice questions in the Android app | Parity with the web app |
| Hand-off to local repair cafés | A volunteer can pick up the repair with the same history and checks |

## Run it yourself

Requirements: Node 20+, Chrome (for the on-device path, the Prompt API and about 22 GB free disk), and for Android
JDK 21 plus an Android SDK with platform 37.1.

### Web

```bash
npm install
cp apps/web/.env.example apps/web/.env.local   # fill in your Firebase web config
npm run dev                                    # http://localhost:5173
npm test                                       # unit tests
```

#### App Check debug token

1. Set `VITE_APPCHECK_DEBUG=true` in `apps/web/.env.local` and open the app.
2. Copy the debug token printed in the browser console.
3. Register it in the Firebase console: App Check, Apps, Manage debug tokens.
4. Replace `true` with that token.

The production build never contains the token; the `prod` Playwright project checks this.

To use Gemini Nano on the web, enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, keep about 22 GB
of disk free, and press **Download** in the app's status bar.

### Android

```bash
# put your own google-services.json in apps/android/app/ (not committed)
cd apps/android
./gradlew :app:assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk
adb logcat | grep DebugAppCheckProvider   # register this token in App Check
```

The debug APK uses the App Check debug provider; a release build uses Play Integrity. A prebuilt APK is on the
[Releases](https://github.com/LSUDOKO/MendOS/releases) page.

### Firebase

`firebase.json` deploys Firestore rules and indexes and Hosting (`apps/web/dist`):

```bash
npm run build && npx firebase deploy --only hosting,firestore
```

## Repository layout and docs

```
apps/web               React + Vite PWA (firebase/ai, App Check, Auth, Firestore, Remote Config)
apps/android/app       Jetpack Compose app (firebase-ai + firebase-ai-ondevice, ML Kit OCR, TextToSpeech)
apps/android/core      Kotlin port of shared-core (pure JVM, JUnit)
packages/shared-core   TypeScript core: safety, privacy, router, diagnosis engine, packs, schemas
firebase/              Firestore rules and their emulator tests
eval/                  Scenarios, runner and results
e2e/                   Playwright tests and the screenshot script
site/                  Project page (Cloudflare Workers)
docs/                  Design docs, evidence, test matrix, screenshots, terminal output
```

| Document | Contents |
|---|---|
| [docs/EVIDENCE.md](docs/EVIDENCE.md) | Every claim with its mechanism, file and a way to verify it |
| [docs/05-ARCHITECTURE.md](docs/05-ARCHITECTURE.md) | System design, data flow, schemas |
| [docs/07-SAFETY-PRIVACY.md](docs/07-SAFETY-PRIVACY.md) | Safety gate and privacy design |
| [docs/04-RESEARCH-FEATURES.md](docs/04-RESEARCH-FEATURES.md) | Research-backed features in detail |
| [docs/TEST-MATRIX.md](docs/TEST-MATRIX.md) | Hardware and what was tested where |
| [SECURITY.md](SECURITY.md) | Threat model, controls, reporting a vulnerability |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Development workflow |
| [CHANGELOG.md](CHANGELOG.md) | Version history |

Project page with eval results: https://mendos.adoranto737.workers.dev

## Credits

Code reviews on this repository came from Gemini: the official `run-gemini-cli` GitHub Action, Gemini Code Assist,
and Gemini 4 Hydrogen through the Antigravity CLI. Photos and logos used in the demo video are credited in the video
description. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

MendOS gives general guidance for low-risk repairs and is not a substitute for a qualified technician.

## License

Apache-2.0. See [LICENSE](LICENSE).
