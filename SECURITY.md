# Security

## Reporting a vulnerability

Please open a [private security advisory](https://github.com/LSUDOKO/MendOS/security/advisories/new) rather than a
public issue. Include the affected file or URL, steps to reproduce and the impact.

## What MendOS protects

| Asset | Where it lives | Protection |
|---|---|---|
| Wi-Fi keys, passwords, PINs, SSIDs, MACs, serials, IMEIs, IPs, emails, phone numbers typed or pictured by the user | Device memory | Scrubber masks them before any cloud call; `findLeaks()` re-checks the payload; the Trust Receipt shows the result ([`scrubber.ts`](packages/shared-core/src/privacy/scrubber.ts)) |
| Photos of labels and devices | Device memory | Marked private by default; sent only after the user redacts or confirms; size listed on the receipt |
| Repair history | Firestore `users/{uid}/repairs` | Owner-only security rules, anonymous auth, emulator-tested ([`firestore.rules`](firebase/firestore.rules)) |
| Firebase AI Logic quota | Firebase project | App Check (reCAPTCHA Enterprise on web, Play Integrity on Android release builds) |
| The user's physical safety | n/a | Deterministic safety gate; locked hazard classes never release DIY steps ([`safetyGate.ts`](packages/shared-core/src/safety/safetyGate.ts)) |

## Trust boundaries

```mermaid
flowchart LR
  U[User input] --> D[Device: safety gate, scrubber, router]
  D -->|scrubbed payload, after Trust Receipt| C[Firebase AI Logic + Gemini in the cloud]
  D -->|on-device prompt| N[Gemini Nano]
  D -->|anonymous uid, owner-only rules| F[Firestore]
  C -->|JSON card| V[Schema validation + safety gate]
  N -->|JSON card| V
  V --> UI[UI]
```

Model output is treated as untrusted input: every response is validated against a JSON Schema, and any hazard class
the model proposes can only make the safety decision stricter.

## Controls and how they are tested

| Control | Test |
|---|---|
| Scrubber, zero-leak over 74 vectors (68 with secrets, 6 without) | `packages/shared-core/tests/scrubber.test.ts`, Kotlin `ScrubberTest` |
| Safety gate, 52 hazard vectors; stricter-wins | `safetyGate.test.ts`, Kotlin `SafetyGateTest` |
| Firestore rules: no cross-user reads or writes | `npm run test:rules` (10 emulator tests) |
| No App Check debug token or dev-only secret in the production bundle | `e2e/pwa.spec.ts` (prod project) |
| Schema validation of every model response | `diagnosis.test.ts`, eval 25/25 valid |
| Secrets in cloud payloads during the eval | 0 ([eval/RESULTS.md](eval/RESULTS.md)) |

## Secrets handling

- `.env*`, `google-services.json` and keystores are git-ignored; `apps/web/.env.example` documents the variables.
- The Firebase web config is public by design; access is controlled by App Check and security rules.
- The App Check debug token is set only in development builds (`import.meta.env.DEV`) and debug APKs.

## Review method

The checks above are automated tests and manual code review by the author, plus automated Gemini code review on pull
requests. MendOS has not had an independent third-party security audit.
