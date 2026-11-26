# MendOS — Build Pack for #BuildHybridAI 2026

**MendOS** is an offline-first home repair co-pilot. It diagnoses broken everyday electronics on-device when your internet is down (the classic case: *the router itself is what broke*), keeps safety decisions in deterministic code, scrubs private details before anything leaves the device, and escalates to cloud Gemini for manuals, live voice coaching and finding parts when you are back online.

Built with **Firebase AI Logic hybrid inference** for **Web (Chrome desktop)** and **Android**.

---

## How to use this pack with Claude Code

1. Unzip into an empty folder that will become your repo (e.g. `~/code/mendos`).
2. Keep `CLAUDE.md` at the repo root. Claude Code reads it automatically.
3. Move the numbered docs into `docs/` (or leave them at the root; `CLAUDE.md` points to both).
4. Install the Firebase agent skills first (see `06-PLATFORM-FACTS.md`, section 1).
5. Tell Claude: *"Read CLAUDE.md and 08-BUILD-PLAN.md, then start Milestone 0."*
6. Work milestone by milestone. Do not let Claude build Tier 3 features before Tier 1 is polished.

## Files

| File | What it is |
|---|---|
| `CLAUDE.md` | Instructions and rules for the coding agent (read first) |
| `01-IDEA.md` | Pitch, problem, audience, why hybrid, competitive landscape |
| `02-HACKATHON-RULES.md` | Every requirement, judging criterion and submission item, as a checklist |
| `03-FEATURES.md` | Full feature list with priorities (P0/P1/P2) and acceptance criteria |
| `04-RESEARCH-FEATURES.md` | Features derived from 2025–2026 research papers that are not yet in consumer products |
| `05-ARCHITECTURE.md` | Monorepo layout, hybrid router, pipelines, data model, Remote Config, Firestore rules |
| `06-PLATFORM-FACTS.md` | Verified SDK facts, code snippets, limits (checked Nov 26, 2026) |
| `07-SAFETY-PRIVACY.md` | Safety gate, hazard classes, privacy scrubber, disclaimers |
| `08-BUILD-PLAN.md` | Ordered milestones with tasks and "done" checks |
| `09-DEMO-AND-SUBMISSION.md` | Demo video script, Devpost text template, README template, judge sandbox, eval |
| `10-REFERENCES.md` | Every link: docs, papers, past winners, competitors |
| `11-SETUP-ARCH-LINUX.md` | Dev setup for Arch Linux (16 GB RAM) + Moto G34 testing |

## Your hardware (and what it means)

- **Laptop: Arch Linux, 16 GB RAM.** Chrome's on-device Gemini Nano supports Linux. 16 GB RAM is exactly the CPU-path minimum (also needs 4+ cores and 22 GB free disk). The web app is your on-device showcase. See `11-SETUP-ARCH-LINUX.md`.
- **Phone: Moto G34 5G.** Not on the ML Kit GenAI (Gemini Nano) device list, so on-device inference will report `UNAVAILABLE` and hybrid mode will fall back to the cloud. That is honest proof of the hackathon's problem statement ("on-device models aren't on every device"). Offline use on the phone is covered by ML Kit text recognition, offline repair packs and deterministic rules.
- **No Mac.** Skip iOS. Web + Android is a valid multi-platform entry.

## Deadline

**1 Dec 2026, 3:30 AM IST** (= 30 Nov 2026, 2:00 PM PST). Submit several hours early.
