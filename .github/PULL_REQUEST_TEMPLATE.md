## What changed

## How it was tested
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `cd apps/android && ./gradlew :core:test` (if shared logic changed)
- [ ] e2e: `npx playwright test --project dev` (if UI changed)

## Checklist
- [ ] Safety and privacy decisions stay in deterministic code
- [ ] Model output validated against its JSON Schema
- [ ] Source badge comes only from `inferenceSource`
- [ ] No secrets, tokens or `google-services.json` committed
