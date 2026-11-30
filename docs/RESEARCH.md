# MendOS: verified references

Checked on 2026-11-30. Each URL below was fetched and returned the stated title.
- **Papers:** titles, authors and years come from the arXiv API (export.arxiv.org) or Crossref. Each DOI was resolved through doi.org.
- **Quotes:** each is under 15 words and is copied from fetched text (an abstract or the page itself). "…" marks an elision.

---

## 1. Problem evidence

**The Global E-waste Monitor 2024**
- **Authors and venue:** Baldé, C. P., Kuehr, R., Yamamoto, T., McDonald, R., et al. ITU and UNITAR, Geneva/Bonn, 2024 (Edition 2, Nov 2024).
- **URL (ITU, official):** https://www.itu.int/en/ITU-D/Environment/Pages/Publications/The-Global-E-waste-Monitor-2024.aspx
- **URL (report site):** https://ewastemonitor.info/the-global-e-waste-monitor-2024/
- **Full report PDF:** https://ewastemonitor.info/wp-content/uploads/2024/12/GEM_2024_EN_11_NOV-web.pdf
- **Finding (ITU page):** "In 2022, a record 62 billion kg of e-waste was generated globally"
- **Finding (ITU page):** "22.3 per cent of this e-waste mass was documented as formally collected and recycled"
- **Finding (report site):** "a drop in the documented collection and recycling rate from 22.3% in 2022 to 20% by 2030"
- **Supports:** the problem statement and the repair-or-replace e-waste figure (`packages/shared-core/src/impact/advisor.ts`, `impact/ledger.ts`).

**Directive (EU) 2024/1799 of the European Parliament and of the Council of 13 June 2024 on common rules promoting the repair of goods** (amends Regulation (EU) 2017/2394 and Directives (EU) 2019/771 and (EU) 2020/1828)
- **Venue:** Official Journal of the EU, 2024.
- **URL:** https://eur-lex.europa.eu/eli/dir/2024/1799/oj/eng
- **Finding (recital 28):** the European online platform may include "community-led repair initiatives, such as repair cafes".
- **Finding:** "European Repair Information Form" covering "the nature of the defect, the price and the time…"
- **Supports:** the problem framing, the repair-café finder (`apps/web/src/data/osm.ts`, `features/Finder.tsx`) and repair-or-replace.
- **Fetch note:** EUR-Lex blocks bots. Direct curl returned an empty HTTP 202, Crawl4AI returned nothing, TinyFish fetch returned `bot_blocked`, and Scrapling stealth failed because no Chromium is installed. The page was read with an Exa `/contents` live crawl.

**About Repair Café** (Repair Café International Foundation)
- **URL:** https://www.repaircafe.org/en/about/
- **Finding:** "There are over 2,500 Repair Cafés worldwide."
- **Finding:** "the very first Repair Café in Amsterdam, on October 18, 2009"
- **Supports:** the OpenStreetMap repair-café finder (`apps/web/src/data/osm.ts`).

**Roskladka, N., Jaegler, A., Miragliotta, G. "From 'right to repair' to 'willingness to repair': Exploring consumer's perspective to product lifecycle extension."**
- **Venue:** Journal of Cleaner Production, 2023.
- **URL:** https://doi.org/10.1016/j.jclepro.2023.139705
- **Finding:** "we identified 26 barriers to consumers effecting repairs"
- **Finding:** the most significant barriers were "lack of spare parts and repair manuals".
- **Supports:** the problem statement, offline repair packs and the Can-Do meter.

**Parajuly, K., Green, J., Richter, J., Johnson, M., Rückschloss, J., Peeters, J., Kuehr, R., Fitzpatrick, C. "Product repair in a circular economy: Exploring public repair behavior from a systems perspective."**
- **Venue:** Journal of Industrial Ecology, 2023.
- **URL:** https://doi.org/10.1111/jiec.13451
- **Finding:** "a survey was administered among 922 volunteers across 14 countries"
- **Finding:** "the ability to repair plays an important role"
- **Supports:** the Can-Do meter (`impact/canDo.ts`) and the repair-café finder.

**Pozo Arcos, B., Bakker, C., Balkenende, R. "How User Manuals Support the Diagnosis of Common Faults in Household Appliances: an Analysis of 150 Manuals."**
- **Venue:** Circular Economy and Sustainability, 2022.
- **URL:** https://doi.org/10.1007/s43615-022-00195-5
- **Finding:** "manuals do not instruct the diagnosis of frequently failing components."
- **Supports:** the need for a guided diagnosis (`diagnosis/nextBestCheck.ts`, `packs/compiled.ts`).

**Rovira-Menaya, P., Pina, C., Sierra-Pérez, J. "Existing barriers to consumer repair of small household appliances from a product design approach: A scoping review."**
- **Venue:** Proceedings of PLATE 2025 (6th Product Lifetimes and the Environment Conference), 2025.
- **URL:** https://doi.org/10.54337/plate2025-10288 (resolves to journals.aau.dk, where the page was fetched).
- **Finding:** among the most relevant barriers are "'Access to information'" and "'Safety concerns'".
- **Supports:** the problem statement and the safety gate.

---

## 2. Research behind the features

### Next best check (expected information gain per unit of effort, commit at 75%)

**Heckerman, D., Breese, J. S., Rommelse, K. "Decision-theoretic troubleshooting."**
- **Venue:** Communications of the ACM 38(3):49–57, March 1995.
- **URL:** https://doi.org/10.1145/203330.203341
- **Finding (author PDF, heckerman.com/david/HBR95cacm.pdf):** "a sequence of observations and repairs that minimizes expected costs"
- **Supports:** `packages/shared-core/src/diagnosis/nextBestCheck.ts` and `apps/android/core/.../NextBestCheck.kt`.

**Vershinin, G., Cohen, A., Gurewitz, O. "On Cost-Aware Designs for Sequential Hypothesis Testing."**
- **Venue:** arXiv preprint 2512.19067, 2025.
- **URL:** https://arxiv.org/abs/2512.19067
- **Finding:** "maximize the ratio of expected information gain to expected cost"
- **Supports:** the information-gain-per-second rule in `nextBestCheck.ts` and `NextBestCheck.kt`. This is the closest match to MendOS's selection rule.

**Rainforth, T., Foster, A., Ivanova, D. R., Bickford Smith, F. "Modern Bayesian Experimental Design."**
- **Venue:** Statistical Science 39(1):100–114, 2024. Also arXiv 2302.14545.
- **URL:** https://doi.org/10.1214/23-sts915 (arXiv: https://arxiv.org/abs/2302.14545)
- **Finding:** "Bayesian experimental design (BED) provides a powerful and general framework for optimizing the design of experiments."
- **Supports:** the theoretical background for `nextBestCheck.ts`.

**McCabe, L. H., Lukens, S., Huang, H. H. "Can LLM Agents Efficiently Identify Appliance Faults? Insights From Diagnosing a Simulated Appliance."**
- **Venue:** arXiv preprint 2610.19291, 2026.
- **URL:** https://arxiv.org/abs/2610.19291
- **Finding:** "struggle to consistently identify faults from the sensor information alone"
- **Finding:** "explicitly tracking episode state on their behalf to reduce timeouts"
- **Supports:** a deterministic belief state outside the LLM (`nextBestCheck.ts`).

**Tseng, K.-H., Bogahawatta, N., Ginige, Y., Dekic, K., Sivanathan, A., Seneviratne, S. "SADE: Symptom-Aware Diagnostic Escalation for LLM-Based Network Troubleshooting."**
- **Venue:** arXiv preprint 2605.04530, 2026.
- **URL:** https://arxiv.org/abs/2605.04530
- **Finding:** "attributes 22 of those points to the diagnostic policy alone"
- **Supports:** separating evidence gathering from the 75% commit threshold (`nextBestCheck.ts`).

**Tseng, K.-H., Bogahawatta, N., Ginige, Y., Patel, K., Dakic, K., Seneviratne, S. "FaulT-Bench: Towards Benchmarking Network Troubleshooting LLM Agents under Unreliable User Tickets."**
- **Venue:** arXiv preprint 2608.27021, 2026.
- **URL:** https://arxiv.org/abs/2608.27021
- **Finding:** agents keep "probing until a benign condition can be promoted to a root cause"
- **Supports:** allowing a "no fault found" outcome and asking verifiable questions (`nextBestCheck.ts`).

### Uncertainty check from repeated on-device sampling

**Wang, X., Wei, J., Schuurmans, D., Le, Q., Chi, E., Narang, S., Chowdhery, A., Zhou, D. "Self-Consistency Improves Chain of Thought Reasoning in Language Models."**
- **Venue:** ICLR 2023. arXiv 2203.11171.
- **URL:** https://arxiv.org/abs/2203.11171
- **Finding:** "samples a diverse set of reasoning paths … selects the most consistent answer"
- **Supports:** `packages/shared-core/src/diagnosis/uncertainty.ts`.

**Farquhar, S., Kossen, J., Kuhn, L., Gal, Y. "Detecting hallucinations in large language models using semantic entropy."**
- **Venue:** Nature 630:625–630, published 19 June 2024.
- **URL:** https://doi.org/10.1038/s41586-024-07421-0
- **Finding:** "computing uncertainty at the level of meaning rather than specific sequences of words"
- **Supports:** `uncertainty.ts`, which compares sampled diagnoses by meaning (fault class), not text.

**Manakul, P., Liusie, A., Gales, M. J. F. "SelfCheckGPT: Zero-Resource Black-Box Hallucination Detection for Generative Large Language Models."**
- **Venue:** EMNLP 2023. arXiv 2303.08896.
- **URL:** https://arxiv.org/abs/2303.08896
- **Finding:** for hallucinated facts, "stochastically sampled responses are likely to diverge and contradict one another"
- **Supports:** the black-box sampling approach in `uncertainty.ts` (no access to logits).

**Alkiek, K., Lee, M., Jurgens, D., Vydiswaran, V. G. V. "HARISSA: Inference-Time Self-Checks for Efficient and Safe Local Language Model Deployment."**
- **Venue:** arXiv preprint 2609.38006, 2026.
- **URL:** https://arxiv.org/abs/2609.38006
- **Finding:** "delivering a wrong answer is worse than deferring the query to a human"
- **Supports:** the "uncertain → escalate or defer" branch in `uncertainty.ts` and `router/decideRoute.ts`. HARISSA itself uses fine-tuned hidden-state probes; MendOS uses only black-box signals.

### Hybrid on-device and cloud inference

**Gemini Team, Google. "Gemini: A Family of Highly Capable Multimodal Models."**
- **Venue:** arXiv preprint 2312.11805, 2023.
- **URL:** https://arxiv.org/abs/2312.11805
- **Finding:** "Ultra, Pro, and Nano sizes … on-device memory-constrained use-cases"
- **Supports:** the description of Gemini Nano as the on-device model (`apps/web/src/ai/hybrid.ts`).

**Xu, J., Li, Z., Chen, W., Wang, Q., Gao, X., Cai, Q., Ling, Z. "On-Device Language Models: A Comprehensive Review."**
- **Venue:** arXiv preprint 2409.00088, 2024.
- **URL:** https://arxiv.org/abs/2409.00088
- **Finding:** on-device LLMs are attractive for "reduced latency, data localization, and personalized user experiences"
- **Finding:** the review covers "collaborative edge-cloud deployment approaches".
- **Supports:** the routing design (`packages/shared-core/src/router/decideRoute.ts`).

### Privacy: credential/PII scrubber and Trust Receipt

**Carlini, N., Tramèr, F., Wallace, E., Jagielski, M., Herbert-Voss, A., Lee, K., Roberts, A., Brown, T., et al. "Extracting Training Data from Large Language Models."**
- **Venue:** 30th USENIX Security Symposium (USENIX Security 21), 2021, pp. 2633–2650.
- **URL:** https://www.usenix.org/conference/usenixsecurity21/presentation/carlini-extracting (arXiv: https://arxiv.org/abs/2012.07805)
- **Finding:** extracted examples include "personally identifiable information (names, phone numbers, and email addresses)"
- **Supports:** minimizing what leaves the device (`privacy/scrubber.ts`, `features/TrustReceipt.tsx`). The paper is about training-data memorization, not leakage of prompts.

**Lukas, N., Salem, A., Sim, R., Tople, S., Wutschitz, L., Zanella-Béguelin, S. "Analyzing Leakage of Personally Identifiable Information in Language Models."**
- **Venue:** IEEE Symposium on Security and Privacy 2023. arXiv 2302.00539.
- **URL:** https://arxiv.org/abs/2302.00539
- **Finding:** "Scrubbing techniques reduce but do not prevent the risk of PII leakage"
- **Supports:** treating the scrubber as one layer only, plus the 0-leak tests (`tests/scrubber.test.ts`) and showing the Trust Receipt before upload. The paper is about training data, not prompts.

### Deterministic safety gate

**Levy, S., Allaway, E., Subbiah, M., Chilton, L., Patton, D., McKeown, K., Wang, W. Y. "SafeText: A Benchmark for Exploring Physical Safety in Language Models."**
- **Venue:** EMNLP 2022. arXiv 2210.10045.
- **URL:** https://arxiv.org/abs/2210.10045
- **Finding:** LLMs "are susceptible to the generation of unsafe text and have difficulty rejecting unsafe advice"
- **Supports:** the decision that code, not the model, decides hazard locks (`packages/shared-core/src/safety/safetyGate.ts`, `SafetyGate.kt`).

**Hu, H., Pan, Y., Li, J., Luo, X., Robey, A., Li, N., Wang, Y., Liu, C. "VLESA: Vision-Language Embodied Safety Agent for Human Activity Monitoring."**
- **Venue:** arXiv preprint 2606.03954, 2026.
- **URL:** https://arxiv.org/abs/2606.03954
- **Finding:** "physical actions carry immediate and irreversible consequences that digital errors do not"
- **Supports:** `safetyGate.ts`.

### Can-Do (self-efficacy) meter

**Bandura, A. "Self-efficacy: Toward a unifying theory of behavioral change."**
- **Venue:** Psychological Review 84(2):191–215, 1977.
- **URL:** https://doi.org/10.1037/0033-295X.84.2.191
- **Finding (APA PsycNet):** efficacy expectations determine "whether coping behavior will be initiated, how much effort will be expended"
- **Supports:** `packages/shared-core/src/impact/canDo.ts` and `apps/web/src/features/CanDoAdvisor.tsx`.

**van den Berge, R., Magnier, L., Mugge, R. "Enhancing consumers' willingness to repair electronic products: How design can nudge sustainable behaviour."**
- **Venue:** DRS2022 (Design Research Society), 2022.
- **URL:** https://doi.org/10.21606/drs.2022.335
- **Finding:** "The perceived level of self-efficacy mediated these results."
- **Finding:** a fault indication raised willingness to repair.
- **Supports:** `canDo.ts` and the LED cadence classifier (`led/cadence.ts`), because a decoded LED code works as a fault indication.

### Listen Mode (acoustic fingerprint)

**Purohit, H., Tanabe, R., Ichige, K., Endo, T., Nikaido, Y., Suefusa, K., Kawaguchi, Y. "MIMII Dataset: Sound Dataset for Malfunctioning Industrial Machine Investigation and Inspection."**
- **Venue:** DCASE 2019 Workshop. arXiv 1909.09347.
- **URL:** https://arxiv.org/abs/1909.09347
- **Finding:** "anomalous sounds were recorded (e.g., contamination, leakage, rotating unbalance, and rail damage)"
- **Supports:** the premise of `apps/web/src/features/ListenMode.tsx`, that faults change machine sound. MendOS uses an 8-band fingerprint, not MIMII's models.

---

## 3. Platform docs (all fetched with HTTP 200 on 2026-11-30)

| Title (as served) | URL | Fact used | Supports |
|---|---|---|---|
| Build hybrid experiences in Web apps with on-device and cloud-hosted models · Firebase AI Logic | https://firebase.google.com/docs/ai-logic/hybrid/web/get-started | "PREFER_ON_DEVICE : Use the on-device model if it's available"; on-device on "Chrome on Desktop (version 139 or higher)" | `apps/web/src/ai/hybrid.ts` |
| Configuration options for hybrid experiences in Web apps · Firebase AI Logic | https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options | inferenceSource "returned value will be either ON_DEVICE or IN_CLOUD" | Routing Ledger badge (`ai/run.ts`, `ledgerEntry.ts`) |
| EnhancedGenerateContentResponse interface · Firebase JavaScript API reference | https://firebase.google.com/docs/reference/js/ai.enhancedgeneratecontentresponse | "Indicates whether inference happened on-device or in-cloud." | same |
| @firebase/ai · Firebase JavaScript API reference | https://firebase.google.com/docs/reference/js/ai | `InferenceSource: { ON_DEVICE: "on_device"; IN_CLOUD: "in_cloud" }` | `sourceFromSdk()` in `ledgerEntry.ts` (accepts both spellings) |
| Build hybrid experiences in Android apps with on-device and cloud-hosted models · Firebase AI Logic | https://firebase.google.com/docs/ai-logic/hybrid/android/get-started | needs `firebase-ai` plus `firebase-ai-ondevice`; "is an Experimental feature" | `apps/android` |
| Prevent Gemini API abuse with Firebase App Check · Firebase AI Logic | https://firebase.google.com/docs/ai-logic/app-check | "the API is vulnerable to abuse by unauthorized clients" | `apps/web/src/firebase/init.ts` |
| Firebase App Check | https://firebase.google.com/docs/app-check | "Protect your backend resources from abuse and unauthorized access." | same |
| Use App Check with the debug provider in web apps | https://firebase.google.com/docs/app-check/web/debug-provider | "setting self.FIREBASE_APPCHECK_DEBUG_TOKEN to true before you initialize App Check" | judge setup steps |
| Use App Check with the debug provider on Android | https://firebase.google.com/docs/app-check/android/debug-provider | `installAppCheckProviderFactory(DebugAppCheckProviderFactory.getInstance())` | Android debug build |
| Firebase Remote Config | https://firebase.google.com/docs/remote-config | "change the behavior and appearance … without publishing an app update" | model names, thresholds, flags (`rcValue` in `ai/run.ts`) |
| Firestore · Firebase | https://firebase.google.com/docs/firestore | "a flexible, scalable database for mobile, web, and server development" | `firebase/firestore.rules` |
| Authenticate with Firebase Anonymously Using JavaScript | https://firebase.google.com/docs/auth/web/anonymous-auth | "create and use temporary anonymous accounts" | web sign-in |
| Authenticate with Firebase Anonymously on Android | https://firebase.google.com/docs/auth/android/anonymous-auth | same feature on Android | Android sign-in |
| Get started with built-in AI · AI in Chrome | https://developer.chrome.com/docs/ai/get-started | "At least 22 GB of free space"; GPU "Strictly more than 4 GB of VRAM"; CPU "16 GB of RAM or more and 4 CPU cores" | `docs/TEST-MATRIX.md`, `features/CapabilityBanner.tsx` |
| The Prompt API · AI in Chrome | https://developer.chrome.com/docs/ai/prompt-api | "No data is sent to Google or any third party when using the model." | on-device privacy claim |
| Overview of the ML Kit GenAI APIs | https://developers.google.com/ml-kit/genai | "built on top of AICore … manages on-device foundation models"; it has a "Device support" list | Android on-device path, TEST-MATRIX |
| Text recognition v2 · ML Kit | https://developers.google.com/ml-kit/vision/text-recognition/v2 | "recognize text in any Chinese, Devanagari, Japanese, Korean and Latin character set" | `apps/android/.../Ocr.kt` |
| Recognize text in images with ML Kit on Android | https://developers.google.com/ml-kit/vision/text-recognition/v2/android | Android integration guide | `Ocr.kt` |
| Nominatim Usage Policy (aka Geocoding Policy) | https://operations.osmfoundation.org/policies/nominatim/ | "an absolute maximum of 1 request per second"; "Provide a valid HTTP Referer or User-Agent" | `apps/web/src/data/osm.ts` |
| Commons (Overpass API documentation) | https://dev.overpass-api.de/overpass-doc/en/preface/commons.html | "a maximum of about 10000 requests per day … below about 1 GB per day" | `osm.ts` (Overpass mirrors) |
| Overpass API · OpenStreetMap Wiki | https://wiki.openstreetmap.org/wiki/Overpass_API | public instances list | `osm.ts` |
| Copyright and License · OpenStreetMap | https://www.openstreetmap.org/copyright | "licensed under the Open Data Commons Open Database License (ODbL)"; "credit OpenStreetMap and its contributors" | finder attribution |

**Redirect:** the old overview URL https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference (listed in `docs/10-REFERENCES.md`) now redirects to the web get-started page above. Cite the final URL.
