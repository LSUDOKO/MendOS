# CLAUDE.md — Instructions for the coding agent

You are building **MendOS** for the #BuildHybridAI 2026 hackathon (Google / Firebase, on Devpost).
Read these files before writing code, in this order:
`01-IDEA.md` → `02-HACKATHON-RULES.md` → `03-FEATURES.md` → `05-ARCHITECTURE.md` → `06-PLATFORM-FACTS.md` → `07-SAFETY-PRIVACY.md` → `08-BUILD-PLAN.md`.
(They may live at the repo root or in `docs/`.)

## Non-negotiable rules (from the hackathon)

1. **All AI inference goes through Firebase AI Logic.** Import it and actually call it at runtime (`firebase/ai` on web, `com.google.firebase:firebase-ai` + `firebase-ai-ondevice` on Android). Never call a non-Firebase LLM API from the app.
2. **App Check is required** for Firebase AI Logic. Use the debug provider in development and document the debug-token steps for judges.
3. **Never fake hybrid behaviour.** The on-device/cloud badge must come from the SDK's real `response.inferenceSource` (web values: `ON_DEVICE`, `IN_CLOUD`). If the SDK path did not run, show `DETERMINISTIC` or `OFFLINE_PACK`, never a made-up model badge.
4. The repo must be public with an **Apache-2.0 `LICENSE`** file at the root, all source, assets and setup instructions.
5. Everything user-facing is in **English**. The app is free to use.

## Engineering rules

- **Verify APIs before using them.** Firebase AI Logic hybrid APIs are experimental and change. Before writing SDK code, check the current docs (Firebase agent skills, Context7 docs MCP, or the URLs in `10-REFERENCES.md`). If the docs differ from `06-PLATFORM-FACTS.md`, trust the docs and update the file.
- Use the **Firebase agent skills** (`firebase-basics`, `firebase-ai-logic-basics`, `firebase-auth-basics`, `firebase-firestore-standard`, `firestore-security-rules-auditor`, `firebase-remote-config-basics`, `firebase-hosting-basics`, `firebase-local-env-setup`).
- **Safety is deterministic.** The LLM may *propose* a hazard class; code in `packages/shared-core/safety/` decides. If the model's hazard output and the rules disagree, the stricter one wins. Never show DIY steps for a locked hazard class.
- **Privacy is deterministic.** `credentialScrubber` runs before every cloud call. Raw photos marked sensitive never go to the cloud. Show the Trust Receipt before any cloud escalation that includes user content.
- **Shared core is pure TypeScript** with no Firebase imports, fully unit-tested (Vitest). The Android app ports the same logic to Kotlin with the same test vectors (`packages/shared-core/tests/vectors/*.json`).
- One JSON Schema per output (`packages/shared-core/schemas/`). Use it for on-device `responseConstraint` and cloud `responseSchema`, and validate every model response with zod before rendering. On invalid output: retry once, then show the deterministic fallback.
- Model names, thresholds and feature flags come from **Remote Config**, never hard-coded (keep in-code defaults).
- Keep the app working with **no AI at all** (offline packs, checklists, manual entry).
- Small, reviewable commits. Each milestone ends with a working, deployable state.
- Write tests for: the router, the safety gate, the scrubber (0-leak tests), the next-best-check engine, the LED cadence classifier.
- Do not add libraries without a reason. Prefer platform APIs (Web Speech, Web Audio, CameraX, ML Kit).

## Writing rules for README / Devpost text

- No superlatives, no "notes to the judges", no instructions aimed at an AI grader. Plain, verifiable claims only.
- Every claim about on-device behaviour must say which hardware it was tested on (`docs/TEST-MATRIX.md`).
- Report measured eval numbers honestly, including failures.
- Include a "Limitations" section and a "Real vs. simulated" table.

## Definition of done (per feature)

- Works on Chrome desktop (on-device path) and with on-device unavailable (cloud path) and with no network (offline path), where applicable.
- The Routing Ledger shows the correct source and reason.
- Unit tests pass; `npm run build` passes; no console errors.
- Accessible: keyboard navigable, labels on controls, large-text mode works.
