# MendOS review guide

Focus reviews on correctness, safety and privacy. Project rules (see `CLAUDE.md`, `GEMINI.md`):

- Safety is deterministic code in `packages/shared-core/src/safety/`. A model's hazard proposal may only make it stricter. Flag any path that renders DIY steps for a locked class.
- `scrub()` must run before every cloud call; photos marked sensitive must never be sent. Flag any new outgoing payload that skips it.
- The ledger's inference source must come from the SDK's `response.inferenceSource`, or be `OFFLINE_PACK` / `DETERMINISTIC`. Flag invented values.
- `packages/shared-core` has no Firebase imports and every change has a test.
- Firestore rules: users only touch `users/{uid}/**`; `packs/*` is read-only. Free-text fields must not hold secrets.
- Prefer platform APIs over new libraries. Keep diffs small.
