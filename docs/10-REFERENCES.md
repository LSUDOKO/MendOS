# 10 — References (all links checked or found Nov 26, 2026)

## A. Official docs (read before coding)

**Hackathon**
- Devpost page: https://firebasehybridaihackathon.devpost.com/ (read the Official Rules and Resources tabs)

**Firebase AI Logic**
- Hybrid on-device inference overview: https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference
- Web — get started: https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
- Web — configuration options: https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
- Web — structured output for hybrid: https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
- Android — get started: https://firebase.google.com/docs/ai-logic/hybrid/android/get-started
- iOS (not used): https://firebase.google.com/docs/ai-logic/hybrid/ios/get-started
- Supported models + deprecations: https://firebase.google.com/docs/ai-logic/models
- Grounding with Google Maps: https://firebase.google.com/docs/ai-logic/grounding-google-maps
- Maps grounding blog post: https://firebase.blog/posts/2026/05/ai-logic-maps-grounding
- Gemini Live API: https://firebase.google.com/docs/ai-logic/live-api
- Live API capabilities: https://firebase.google.com/docs/ai-logic/live-api/capabilities
- Server prompt templates: https://firebase.google.com/docs/ai-logic/server-prompt-templates/get-started
- Template syntax: https://firebase.google.com/docs/ai-logic/server-prompt-templates/syntax-and-examples
- Agent skills: https://firebase.google.com/docs/ai-assistance/agent-skills — repo: https://github.com/firebase/agent-skills

**Chrome built-in AI**
- Get started (hardware requirements, availability): https://developer.chrome.com/docs/ai/get-started

**Android**
- ML Kit GenAI overview + device support list: https://developers.google.com/ml-kit/genai
- Android blog — cloud & hybrid inference with Firebase AI Logic (Jul 2026): https://android-developers.googleblog.com/2026/07/build-intelligent-android-apps-cloud-hybrid-inference.html
- ML Kit Prompt API alpha (Oct 2025): https://android-developers.googleblog.com/2025/10/ml-kit-genai-prompt-api-alpha-release.html

## B. Past Google hackathon winners (patterns to learn from)

- Chrome Built-in AI Challenge 2025 winners: https://developer.chrome.com/blog/ai-challenge-winners-2025
- *Trail* (Best Hybrid, web) — "cloud prepares, device performs": https://devpost.com/software/trail-2ia5xw
- *AAC Board AI* (Most Helpful, web) — works with or without AI: https://devpost.com/software/aac-board-ai
- Gemma 3n Impact Challenge winners: https://www.kaggle.com/competitions/google-gemma-3n-hackathon/hackathon-winners
- MedGemma Impact Challenge winners: https://www.kaggle.com/competitions/med-gemma-impact-challenge/hackathon-winners
- ADK hackathon winner SalesShortcut: https://info.devpost.com/blog/hackathon-winning-project-salesshortcut
- Gemini 3 Hackathon judging controversy (why not to write to judges/AI graders): https://gemini3.devpost.com/forum_topics/43667-third-place-was-a-prompt-injection-attack-devpost-and-google-owe-participants-an-answer

Patterns: a named audience; the AI architecture answers the problem's constraint; works without AI; real formats and data; honest measured claims; a real-life moment in the first 15 seconds of the video.

## C. Research papers behind MendOS features

| Feature | Paper | Link |
|---|---|---|
| R1, R2 | McCabe, Lukens, Huang — *Can LLM Agents Efficiently Identify Appliance Faults? Insights From Diagnosing a Simulated Appliance* (CoffeeBench), Oct 2026 | https://www.alphaxiv.org/abs/2610.19291 |
| R2 | Alkiek et al. — *HARISSA: Inference-Time Self-Checks for Efficient and Safe Local Language Model Deployment*, Sep 2026 | https://www.alphaxiv.org/abs/2609.38006 |
| R3 | Tseng et al. — *FaulT-Bench: Benchmarking Network Troubleshooting LLM Agents under Unreliable User Tickets*, Aug 2026 | https://www.alphaxiv.org/abs/2608.27021 |
| R4 | Tseng et al. — *SADE: Symptom-Aware Diagnostic Escalation for LLM-Based Network Troubleshooting*, May 2026 | https://www.alphaxiv.org/abs/2605.04530 |
| R5 | Zahid et al. — *ProcAgent: An Agentic Framework for Procedural Task Guidance on Edge with Human-in-the-Loop*, 2026 | https://www.alphaxiv.org/abs/2607.24770 |
| R5 (related) | *RegulAR: Graph-Grounded Error Recognition and Assistance for Procedural Tasks in AR*, Aug 2026 | https://www.alphaxiv.org/abs/2608.26715 |
| R6 | Hu, Pan et al. — *VLESA: Vision-Language Embodied Safety Agent for Human Activity Monitoring*, Jun 2026 | https://www.alphaxiv.org/abs/2606.03954 |
| R7 | Purohit et al. — *MIMII Dataset: Sound Dataset for Malfunctioning Industrial Machine Investigation and Inspection*, 2019 | https://www.alphaxiv.org/abs/1909.09347 |
| R7 | *On-Edge Acoustic Continual Anomaly Detection: A Cross-Platform Comparative Study*, Nov 2026 | https://www.alphaxiv.org/abs/2611.15465 |
| R7 | *OutlierNets: Compact Deep Autoencoders for On-Device Acoustic Anomaly Detection*, 2021 | https://www.alphaxiv.org/abs/2104.00528 |
| R1 (related) | *ActiveMedAgent: Cost-Aware Trajectory Learning for Multimodal Medical Diagnosis*, Oct 2026 | https://www.alphaxiv.org/abs/2610.11140 |
| R1 (related) | *On Cost-Aware Designs for Sequential Hypothesis Testing*, Dec 2025 | https://www.alphaxiv.org/abs/2512.19067 |
| Router design | *ComplianceGate: Classifier-Gated Multi-Tier LLM Routing for Inference in Regulated Industries*, Jun 2026 | https://www.alphaxiv.org/abs/2606.31163 |
| Router design | *P2Skill: Privacy Preserving Skill Distillation for Cloud-Local LLM Inference Systems*, Aug 2026 | https://www.alphaxiv.org/abs/2608.14094 |
| Router design | *HybridInfer: Thermal-Aware RL Tier Routing for On-Device, Edge, and Cloud LLM Inference*, 2026 | https://www.alphaxiv.org/abs/2609.30270 |
| R8 | van den Berge — *Enhancing consumers' willingness to repair electronic products: How design can nudge sustainable behaviour*, 2022 | https://scispace.com/papers/enhancing-consumers-willingness-to-repair-electronic-1pb4aov8 |
| R8 | van den Berge, Magnier, Mugge — *Sparking the Repair "Can-Do" Attitude* | https://scispace.com/papers/sparking-the-repair-can-do-attitude-enhancing-users-n315jnbcj7z2 |
| R8 | Roskladka, Jaegler, Miragliotta — *From "right to repair" to "willingness to repair"*, J. Cleaner Production 2023 | https://scispace.com/papers/from-right-to-repair-to-willingness-to-repair-exploring-66p40vwqp6 |
| R8 | Parajuly, Green, Richter — *Product repair in a circular economy: Exploring public repair behavior from a systems perspective*, J. Industrial Ecology 2023 | https://scispace.com/papers/product-repair-in-a-circular-economy-exploring-public-repair-2jtdamdzej |
| Packs | Pozo Arcos, Bakker, Balkenende — *How User Manuals Support the Diagnosis of Common Faults in Household Appliances: an Analysis of 150 Manuals*, 2022 | https://scispace.com/papers/how-user-manuals-support-the-diagnosis-of-common-faults-in-2rf03c6d |
| Impact | Rovira-Menaya et al. — *Existing barriers to consumer repair of small household appliances*, 2025 | https://scispace.com/papers/existing-barriers-to-consumer-repair-of-small-household-gkvk34b3jv4j |
| R9 | Bunodiere & Duflou — *Hobby Repair business model*, 2026 | https://scispace.com/papers/design-and-implementation-of-an-innovative-product-life-dmj3kkj4mmse |
| Prior art | Sikhwal — *Human-AI collaboration for repair: AIFixer*, 2026 | https://scispace.com/papers/human-ai-collaboration-for-repair-designing-interactive-4yc1rgiuw56p |

## D. Competitors / prior art (mention honestly)

- FixGemma (Gemma 4 Good Hackathon, on-device appliance repair, Flutter): GitHub repo `sanjayram-a/fixgemma` (found via mirror https://gh.r-mj.com/sanjayram-a/fixgemma)
- FieldFix (offline repair for field technicians): https://sagar-os.vercel.app/projects/fieldfix
- FieldFix Gemma (offline-first repair copilot): https://dev.to/johnx4321/fieldfix-ai-diagnosis-45ff
- Repair Oracle (DEV Earth Day challenge): https://dev.to/m_caoo/repair-oracle-ai-powered-assessor-for-broken-household-items-2c4j

## E. Statistics to verify before quoting

- UN Global E-waste Monitor (latest edition) — global e-waste tonnage and the share formally recycled. Use the exact figure and year from the report.
- Any repair-cost or appliance-weight numbers in `impact/weights.json` — cite the source next to each value.
