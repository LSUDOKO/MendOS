# Changelog

## Unreleased (30 Nov 2026)
- Trust Receipt lists attached photos and counts their bytes in "bytes sent" (web main form and fix check).
- Can-Do score pill readable in the brand colours.
- Android: honest OCR ledger entry, OCR errors caught, text-to-speech language set after the engine binds.
- LED tapper buttons no longer submit the diagnose form.
- README, evidence matrix, security policy, contributing guide, issue and pull request templates.

## 0.1.0 (26 Nov 2026)
- Web PWA and Android app on Firebase AI Logic hybrid inference (`PREFER_ON_DEVICE`), App Check, anonymous Auth,
  Firestore history and Remote Config.
- Shared core: safety gate, scrubber and Trust Receipt, router, next-best-check engine, procedure state machine,
  LED cadence classifier, spectral fingerprints, Can-Do meter and repair-or-replace advisor; Kotlin port with the
  same test vectors.
- Offline repair packs for routers, washing machines, monitors and bikes.
- Eval of 30 scenarios with real model calls.
