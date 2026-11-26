# 02 — Hackathon requirements checklist (#BuildHybridAI 2026)

Source: the Devpost page text the user shared (Nov 26, 2026). Re-read the Official Rules on Devpost before submitting.

## Basics

- **Deadline:** 1 Dec 2026 @ 3:30 AM GMT+5:30 (IST) = 30 Nov 2026, 2:00 PM PST.
- **Who:** above legal age of majority in your country; some countries excluded (check rules).
- **Prizes:** Grand $10,000 · 1st runner-up $7,000 · 2nd runner-up $4,000 · Best iOS / Best Android / Best Web-Chrome $3,000 each.
- **Multi-platform** apps get "strong consideration for the Grand Prize"; a strong single-platform app can still win.
- Google Account Quota request windows are **closed** (last one was Nov 25). Use free-tier models only.

## What to build — checklist

- [ ] A **Gen AI app using Firebase AI Logic** (hybrid inference: on-device when available, cloud fallback).
- [ ] At least one platform: **Web (Chrome)** or **Android** with Gemini Nano via Firebase AI Logic, or iOS with Apple Foundation Models. → MendOS: **Web + Android**.
- [ ] **Firebase App Check** enabled (debug tokens are accepted in submissions).
- [ ] Encouraged: **Remote Config, Firestore, Authentication** (MendOS uses all three + Hosting).
- [ ] Any coding tool is allowed (Claude Code is fine) as long as the app's AI runs on Firebase AI Logic. Using Firebase agent skills is encouraged.

## What to submit — checklist

- [ ] **Select the platform(s)** on the submission form (Web and Android).
- [ ] **Text description** including: how you used Firebase AI Logic, features and functionality, value proposition.
- [ ] **Public GitHub/GitLab repo** with all source, assets, and instructions to run it.
- [ ] Repo **demonstrates Firebase AI Logic at runtime** (imported and called, not only named in README).
- [ ] **Open-source license file** (Apache-2.0 preferred) visible in the repo's About section.
- [ ] **Demo video ≤ 3:00**, public on **YouTube**, in English (or English subtitles), showing the app running on its platforms.
- [ ] Encouraged: **live URL** for judges (Firebase Hosting) and an APK download link.
- [ ] All materials in **English**; project **free of charge**.
- [ ] If any part existed before the submission period: summary of what was built during the period. (MendOS is new — say so.)

## Judging criteria → where MendOS scores

| Criterion | What judges ask | MendOS evidence |
|---|---|---|
| **Technological Implementation** | How well is it built; how effectively does it use hybrid inference? | 4 inference modes used for stated reasons; router as a tested pure function; real `inferenceSource` in a ledger; Remote Config; App Check; Firestore offline sync; Live API, Maps grounding, server prompt templates as separate cloud pipelines; eval harness |
| **Design** | Complete, coherent product, not a proof of concept? | One flow: Snap → Diagnose → Safety check → Fix steps → Verify → Log. Works offline, large-text and read-aloud modes, polished on both platforms |
| **Potential Impact** | Credible, specific case for a real problem and audience, backed by what's demonstrated? | Specific failures (router, washer codes, monitor PSU, bike); repair-barrier research; savings & e-waste ledger from real repair logs; repair-café export |
| **Quality of the Idea** | Creative, non-obvious use; genuine understanding of the problem space? | "Your internet is the broken thing"; deterministic safety; research-derived diagnosis engine; offline packs prepared by the cloud |

## Things that can lose points

- Mocked AI responses or fake on-device badges.
- No App Check, or a repo that doesn't run from the README.
- Video longer than 3:00 (only the first 3:00 is evaluated) or not public.
- Missing license, or license not detected by GitHub.
- Over-claiming (e.g. "100% accurate", "GDPR compliant").
- Writing to "the judges" or to an AI grader in the description.
