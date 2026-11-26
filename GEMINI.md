# GEMINI.md — context for Gemini CLI reviews and tasks

MendOS is an offline-first home repair co-pilot for the #BuildHybridAI 2026 hackathon (Web + Android, Firebase AI Logic hybrid inference). Full rules: `CLAUDE.md` and `docs/`.

When reviewing or changing code, check these first:

1. All AI inference goes through Firebase AI Logic (`firebase/ai`, `firebase-ai`, `firebase-ai-ondevice`). No other LLM APIs in the app.
2. The on-device/cloud badge must come from the SDK's `response.inferenceSource`. Never fake it; use `OFFLINE_PACK` or `DETERMINISTIC` when no SDK call ran.
3. Safety is decided in code (`packages/shared-core/src/safety/`). A model's hazard proposal may only make it stricter. Locked hazard classes must render zero DIY steps.
4. `scrub()` runs before every cloud call. Photos marked sensitive never leave the device.
5. `packages/shared-core` stays pure TypeScript with no Firebase imports, and every change keeps `npm test -w packages/shared-core` green.
6. Model names and thresholds come from Remote Config with in-code defaults.
7. User-facing text is plain English with no superlatives or claims that can't be shown.
