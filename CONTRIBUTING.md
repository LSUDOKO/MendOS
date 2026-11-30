# Contributing

1. Fork and clone, then `npm install`.
2. Copy `apps/web/.env.example` to `apps/web/.env.local` and fill in a Firebase web config (see README, App Check debug token).
3. Run `npm run dev` for the web app and `npm test` for the shared core.
4. For Android: `cd apps/android && ./gradlew :core:test :app:assembleDebug`.

## Rules for changes

- Shared logic goes in `packages/shared-core` as pure TypeScript with no Firebase imports, and is ported to
  `apps/android/core` with the same JSON test vectors.
- Safety and privacy stay deterministic. A model may propose; code decides.
- Every model output has one JSON Schema in `packages/shared-core/src/schemas/`, used for on-device and cloud, and is
  validated before rendering.
- The source badge comes only from the SDK's `inferenceSource`.
- Add tests for router, safety gate, scrubber and diagnosis-engine changes. CI type-checks the shared core and runs its tests with coverage on every push.
- Small commits with conventional prefixes (`feat:`, `fix:`, `docs:`, `test:`).
