# 01 — The Idea: MendOS

## One-line pitch

**When your router dies, cloud AI dies with it. MendOS diagnoses broken home electronics on-device, keeps safety decisions in deterministic code, and escalates to cloud Gemini for manuals, voice coaching and parts only when you are back online — after scrubbing your private details.**

## The 10-second hook (for the video and the Devpost tagline)

> Wi-Fi off. Router blinking amber. Laptop has no internet. MendOS still diagnoses it, on-device, in seconds.

## The problem

1. **The "dead-zone" problem.** Many home failures cut off the internet itself: the router, the modem, the power strip feeding them, or the device is in a basement / garage with no signal. A cloud-only AI assistant is useless at the exact moment it is needed.
2. **People don't repair because they can't diagnose.** Research on consumer repair repeatedly finds that convenience, technical ability and confidence ("can I do this?") are the main barriers (see `04-RESEARCH-FEATURES.md`, R8 and R9). Showing a clear fault indication raises people's willingness to try.
3. **Repair content is unsafe for AI to improvise.** Mains electricity, gas, refrigerant and charged capacitors can injure people. A safety-critical product cannot let a language model decide what is safe.
4. **Device photos leak secrets.** Router stickers show default Wi-Fi passwords, admin PINs, MAC addresses and serial numbers. Sending those to a cloud model is a real privacy risk.
5. **Broken things become e-waste.** Every device that is thrown away because nobody could diagnose a $2 fault adds to e-waste. (Use the UN Global E-waste Monitor figure in the README only after checking the latest edition.)

## Who it's for (be specific in the README)

- **Primary:** households and renters with common, low-risk failures — Wi-Fi routers and modems, washing-machine error codes and drain filters, monitors and PCs that won't power on, bike brakes and gears, loose fixtures.
- **Secondary:** volunteers at community repair cafés, who triage many devices per session and can use the repair log and "repair passport" export.

## Why hybrid is the product, not a feature

| Situation | Where it runs | Why |
|---|---|---|
| Router is down / no signal | **On-device** (Chrome Gemini Nano) or **offline pack** | There is no internet. Cloud is impossible. |
| Photo contains a Wi-Fi password, MAC or serial | **On-device only** | Privacy. Nothing leaves until the scrubber runs and the user approves. |
| Phone without Gemini Nano (e.g. Moto G34) | **Cloud fallback** (`PREFER_ON_DEVICE`) | On-device models aren't on every device. |
| 60-page service manual (PDF) | **Cloud only** | On-device doesn't take PDFs and has a small context window. |
| "Find a shop with this part that's open now" | **Cloud only** (Maps grounding) | Needs live place data; on-device has no tools. |
| Hands-busy voice coaching | **Cloud only** (Live API), offline fallback = text-to-speech of the steps | Live API is cloud-only. |
| Low confidence on-device diagnosis | **Escalate to cloud** (with scrubbed data) or **ask a pro** | Small models make mistakes; route by measured uncertainty (R2). |

## What makes MendOS different (the judging "Quality of the Idea")

1. **The scenario only hybrid can solve:** the device that broke is your internet.
2. **Deterministic safety interlock** — hazards lock DIY steps in code, with recall-biased detection (it prefers false alarms to missed hazards).
3. **Research-backed diagnosis engine** — next-best-check selection by information gain, uncertainty-gated escalation, "prove the symptom first", layer-by-layer network triage, step state machine with selective photo verification. (Details and papers in `04-RESEARCH-FEATURES.md`.)
4. **"Cloud prepares, device performs"** — while online, the cloud compiles small offline repair packs for the user's actual devices, so the phone and laptop keep working offline later. (This pattern won "Best Hybrid" in the 2025 Chrome Built-in AI Challenge with the hiking app *Trail*.)
5. **Privacy Trust Receipt** — before any cloud call, the user sees exactly what is kept local and what is sent.

## Competitive landscape (be honest in the README)

- **In #BuildHybridAI 2026:** no consumer home-repair / dead-router project was found in public repos during research (Nov 26, 2026). Check the project gallery again before submitting.
- **Elsewhere:** offline repair assistants exist in other hackathons and products, e.g. *FixGemma* (Gemma 4 Good Hackathon, fully on-device appliance repair), *FieldFix* (offline repair for field technicians), *Repair Oracle* (DEV Earth Day challenge), and the research prototype *AIFixer*. MendOS differs by being **hybrid** (on-device + cloud with explicit routing), **safety-gated in code**, **privacy-scrubbed**, and **built around the "internet is the broken thing" scenario** plus research-derived diagnosis features.

## Name

"MendOS" — no app with this exact name was found (Nov 26, 2026). There are unrelated apps called "Mend" (mental health, property maintenance) and "MindOS". Fine for a hackathon.
