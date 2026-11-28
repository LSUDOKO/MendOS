# 05 — Architecture

## 1. Monorepo layout

```
mendos/
├── LICENSE                         # Apache-2.0 (GitHub must detect it)
├── README.md                       # From the template in 09-DEMO-AND-SUBMISSION.md
├── CLAUDE.md
├── docs/                           # The numbered files of this pack + TEST-MATRIX.md, ARCHITECTURE.md, AI-WORKFLOW.md
├── packages/
│   └── shared-core/                # Pure TypeScript, no Firebase imports, 100% unit-tested
│       ├── schemas/                # diagnosis.schema.json, repairPack.schema.json, ledgerEntry.schema.json, faultModel.schema.json
│       ├── router/decideRoute.ts   # Pure hybrid router (section 3)
│       ├── safety/safetyGate.ts    # Hazard classes, locks, confirmations (07-SAFETY-PRIVACY.md)
│       ├── privacy/scrubber.ts     # Masking + Trust Receipt builder
│       ├── diagnosis/nextBestCheck.ts   # R1 Bayesian engine
│       ├── diagnosis/uncertainty.ts     # R2 entropy / agreement
│       ├── diagnosis/networkPhases.ts   # R4 phase gates
│       ├── procedure/fsm.ts             # R5 step state machine
│       ├── led/cadence.ts               # F2 tap-interval classifier
│       ├── impact/ledger.ts + weights.json   # F11
│       ├── packs/starter/*.json         # 4 hand-checked starter repair packs
│       └── tests/ (+ tests/vectors/*.json shared with Kotlin)
├── apps/
│   ├── web/                        # React + Vite + TypeScript PWA
│   │   └── src/
│   │       ├── firebase/init.ts    # initializeApp, App Check, Auth, Firestore (persistent cache), Remote Config
│   │       ├── ai/hybrid.ts        # getGenerativeModel factories per mode
│   │       ├── ai/cloudPipelines.ts# template model, Maps/Search grounding, manual PDF, Live API
│   │       ├── ai/run.ts           # route → call → validate (zod) → ledger
│   │       ├── features/…          # snap, tapper, steps, verify, vault, ledger, finder, voice, judges
│   │       └── ui/…
│   └── android/                    # Kotlin + Jetpack Compose
│       └── app/src/main/java/app/mendos/
│           ├── ai/HybridAi.kt      # firebase-ai + firebase-ai-ondevice, checkStatus/download
│           ├── ai/CloudPipelines.kt
│           ├── core/…              # Kotlin ports: SafetyGate, Scrubber, Router, NextBestCheck, Cadence, Fsm
│           ├── ocr/ErrorCodeReader.kt   # ML Kit Text Recognition (bundled, offline)
│           └── ui/…
├── eval/
│   ├── scenarios/*.json            # 25+ cases (text + your own photos)
│   └── run_eval.mjs                # accuracy, hazard catch rate, leak rate, % on-device, latency
└── firebase/
    ├── firebase.json, .firebaserc
    ├── firestore.rules, firestore.indexes.json
    ├── remoteconfig.template.json
    └── prompts/                    # copies of server prompt templates (source of truth for review)
```

## 2. Firebase products and their jobs

| Product | Job in MendOS |
|---|---|
| **Firebase AI Logic** (Gemini Developer API backend) | Hybrid diagnosis (web + Android), cloud pipelines (templates, grounding, PDF, Live API) |
| **App Check** | Required by AI Logic. Web: reCAPTCHA Enterprise + debug token in dev. Android: debug provider (Play Integrity needs Play distribution) |
| **Authentication** | Google sign-in for users; anonymous sign-in for `/judges` and first run |
| **Cloud Firestore** | Assets, repair logs, repair packs, ledger summaries; offline persistence on web and Android |
| **Remote Config** | Model names, thresholds, feature flags, kill switch |
| **Hosting** | Live PWA URL for judges |
| (optional) **Cloud Storage** | User-approved manual PDFs |

## 3. The hybrid router (pure function)

```ts
type RouteCtx = {
  feature: 'diagnose' | 'verify' | 'explain' | 'manual' | 'finder' | 'voice' | 'packCompile';
  sensitivity: 'raw_photo_sensitive' | 'scrubbed' | 'public';
  online: boolean;
  onDevice: 'available' | 'downloadable' | 'downloading' | 'unavailable';
  inputs: Array<'text' | 'image' | 'pdf' | 'audio'>;
  needsTools: boolean;            // grounding, URL context, function calling
  needsLive: boolean;
  language: string;               // BCP-47
  approxTokens: number;
  uncertainty?: number;           // from R2, 0..1
  userConsentCloud: boolean;
};

type Route =
  | { pipeline: 'hybrid'; mode: 'ONLY_ON_DEVICE' | 'PREFER_ON_DEVICE' | 'PREFER_IN_CLOUD' | 'ONLY_IN_CLOUD'; reason: string }
  | { pipeline: 'cloud_template' | 'cloud_grounded' | 'cloud_live' | 'cloud_pdf'; reason: string }
  | { pipeline: 'offline_pack' | 'deterministic' | 'defer_to_pro'; reason: string };
```

Rules (first match wins; keep reasons human-readable — they are shown in the ledger):

1. `needsLive` → online ? `cloud_live` : `deterministic` ("Voice coach needs internet; reading steps aloud instead").
2. `inputs` has `pdf` or `audio`, or `needsTools` → online && consent ? matching cloud pipeline : `offline_pack` / `deterministic`.
3. `sensitivity === 'raw_photo_sensitive'` → onDevice `available` ? `hybrid/ONLY_ON_DEVICE` : `offline_pack` ("Photo contains private details; it never leaves this device").
4. `!online` → onDevice `available` ? `hybrid/ONLY_ON_DEVICE` : `offline_pack`.
5. language not in on-device list (web: en, es, ja, de, fr; Android: en, ko validated) → `hybrid/PREFER_IN_CLOUD` (scrubbed).
6. `approxTokens > on_device_max_tokens` → `hybrid/ONLY_IN_CLOUD` (scrubbed).
7. `uncertainty >= uncertainty_escalate_threshold` → online && consent ? `hybrid/PREFER_IN_CLOUD` (scrubbed) : `defer_to_pro`.
8. default → `hybrid/PREFER_ON_DEVICE`.

Note: `ONLY_ON_DEVICE` waits for a model download to finish; other modes use the cloud while it downloads. Trigger `initializeDeviceModel()` early on a user click.

## 4. Schemas (summary — full JSON Schema files go in `packages/shared-core/schemas/`)

**DiagnosisCard** (kept small: Android on-device discourages outputs over ~256 tokens)
```json
{
  "deviceType": "router|modem|washer|dishwasher|monitor|pc|bike|charger|other",
  "component": "string",
  "symptomSummary": "string (<= 160 chars)",
  "observations": [{ "key": "led_wan", "value": "amber_fast_blink" }],
  "hypotheses": [{ "faultId": "isp_outage", "probability": 0.0 }],
  "hazardProposal": "LOW_VOLTAGE_DC|BATTERY_LITHIUM|WATER_LOW_RISK|MECHANICAL|MAINS_ELECTRICAL|GAS|HIGH_VOLTAGE_CAPACITOR|REFRIGERANT|MICROWAVE_INTERNAL|CRT|UNKNOWN",
  "confidence": "low|medium|high",
  "missingInfo": ["string"],
  "healthyPossible": true
}
```
**RepairPack**: `{ packId, version, device: {category, brand, modelPattern}, sources: [url], faults: [...], checks: [...], ledTable: [...], errorCodes: [...], procedures: [FSM], parts: [...], tools: [...] }`
**FaultModel** (R1): faults with priors; checks with `effortSec`, `risk`, `likelihoods[faultId][result]`.
**LedgerEntry**: `{ ts, feature, route, requestedMode, inferenceSource, reason, bytesKept, bytesSent, latencyMs, schemaValid, uncertainty }`

## 5. Firestore data model

```
users/{uid}
users/{uid}/assets/{assetId}          { category, brand, model, year, packId, healthyAudioFingerprint? }
users/{uid}/repairs/{repairId}        { assetId, createdAt, diagnosis (DiagnosisCard), steps[], outcome, savings, kgAvoided, platform }
users/{uid}/ledger/{entryId}          (LedgerEntry, optional sync)
packs/{packId}                        (public starter packs, read-only)
users/{uid}/packs/{packId}            (packs compiled for the user's devices)
```

Security rules (sketch — run the `firestore-security-rules-auditor` skill):
- Users read/write only under `users/{uid}`.
- `packs/*` read-only for signed-in users.
- Reject writes where known free-text fields (`symptomSummary`, `notes`, step notes) match secret patterns, e.g. MAC `([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}`, or keys like `wifiPassword`, `psk`, `serial` exist. Rules can only check named fields, so keep free text in a small, known set of fields. Test with the emulator.

## 6. Remote Config parameters (with in-code defaults)

| Key | Default | Use |
|---|---|---|
| `cloud_model_fast` | `gemini-3.5-flash-lite` | Hybrid cloud fallback, explanations |
| `cloud_model_deep` | `gemini-3.5-flash-lite` | PDFs, pack compiling, grounding (`gemini-3.8-flash` stopped answering within 80 s on 29 Nov 2026; `gemini-3.5-flash` took ~18 s for a one-word reply) |
| `live_model` | `gemini-3.1-flash-live-preview` | Voice coach |
| `on_device_max_tokens` | `3000` | Router rule 6 (Android total request limit is 4,000 tokens) |
| `uncertainty_samples` | `3` | R2 |
| `uncertainty_escalate_threshold` | `0.6` | R2 |
| `commit_threshold` | `0.75` | R1 stop rule |
| `hazard_locked_classes` | JSON list | F4 (can add, never remove below the code minimum) |
| `feature_live_voice`, `feature_maps_finder` | `false/true` | Feature flags (Live API off: firebase-js-sdk#10018) |
| `cloud_kill_switch` | `false` | Force offline/on-device-only mode |

## 7. Request flow (web, diagnose)

1. User snaps/uploads photo → marks sensitive (default on for labels) → optional LED taps + code.
2. `scrubber` masks text; `decideRoute()` picks a route.
3. If hybrid: create the model instance for that mode (instances are fixed per config — keep one per mode), call `generateContent([prompt, imagePart])` with `onDeviceParams.promptOptions.responseConstraint` + `inCloudParams.generationConfig.responseSchema`.
4. Validate with zod; R2 sampling if on-device; update R1 posterior.
5. `safetyGate.evaluate(diagnosis, goal)` → locked / confirmations.
6. Write LedgerEntry (with real `result.response.inferenceSource`) and repair log (Firestore).
7. Render card + Next-Best-Check or fix steps.
