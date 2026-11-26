# 04 — Research-derived features (ideas that exist in papers, not yet in consumer repair apps)

Searched Nov 26, 2026 with alphaXiv and SciSpace. Each feature below adapts a published finding to MendOS. In the README, describe these as "inspired by" the papers — MendOS does **not** reproduce their models (e.g. no fine-tuning, no hidden-state probes).

Paper links are in `10-REFERENCES.md`, section C.

---

## R1. Next-Best-Check engine (information gain per effort)

**Research basis**
- *Can LLM Agents Efficiently Identify Appliance Faults? (CoffeeBench, arXiv 2610.19291, Oct 2026).* LLM agents diagnosing a simulated espresso machine "struggle to consistently identify faults from the sensor information alone"; only one of 12 models exceeded 60% one-turn accuracy. Agents chose merely *confirmatory* (non-strategic) actions in roughly half of all turns. Explicitly tracking the episode state ("remaining possible diagnoses") cut timeouts to under 8% of episodes and made the lagging open model (Nemotron 120B) statistically as efficient as Claude 4.5 Haiku.
- Classic decision-theoretic troubleshooting + recent cost-aware sequential diagnosis work (e.g. ActiveMedAgent 2610.11140, Cost-Aware Sequential Hypothesis Testing 2512.19067).

**What MendOS does**
- Each repair pack defines a small fault model per device: faults with prior probabilities, and checks with likelihoods `P(result | fault)`, plus each check's effort (seconds) and risk.
- After every observation, code updates the posterior (Bayes) and picks the next check that maximises `expected information gain / (effort + risk penalty)`.
- The LLM's role: turn the user's free text/photo into observations and explain the chosen check in plain words. It does **not** choose the check.
- The UI always shows the "remaining possibilities" list (the state tracker from the paper).

**Demo moment:** "MendOS asks you to check the cable light before rebooting — because that one check rules out 3 of 5 causes."

**Tests:** fixed fault models with known optimal first checks; posterior sums to 1; stops when top fault ≥ `commit_threshold` (Remote Config).

---

## R2. Uncertainty-gated escalation (when should a small model hand off?)

**Research basis**
- CoffeeBench (above): agents' **initial diagnostic uncertainty** — the entropy of the hypotheses they propose — is a strong black-box signal: when it is high, agents took more than 97% longer to diagnose. A "soundness deliberation" loop (re-check the reasoning before committing) more than doubled first-contact accuracy for one weak model (31.6% → 65.3%).
- *HARISSA (arXiv 2609.38006, Sep 2026):* a small local model can decide when to spend more compute and when to **defer to a human** instead of delivering a likely-wrong answer; deferral by its correctness signal removed far more wrong answers than random deferral. (HARISSA uses fine-tuned hidden-state probes — MendOS uses only black-box signals.)

**What MendOS does**
- For a diagnosis on-device, sample the model 3 times (temperature > 0) with the same schema. Compute the entropy of the top-hypothesis distribution + schema-valid rate + agreement with the Next-Best-Check posterior.
- Route:
  - low uncertainty → deliver the on-device answer;
  - medium → ask one more targeted check (R1) and re-run on-device;
  - high + online + user consents → escalate **scrubbed** data to the cloud (`PREFER_IN_CLOUD` pipeline);
  - high + offline, or high after cloud → "I'm not sure. Here's what it might be, and here's who can help" (defer to a pro / repair café).
- Thresholds in Remote Config. Ledger records the uncertainty score and the decision.

**Note:** 3 on-device samples cost latency; measure it and choose 2 or 3 based on your laptop. Report the numbers honestly.

---

## R3. "Prove the symptom first" and the "It's actually fine" verdict

**Research basis**
- *FaulT-Bench (arXiv 2608.27021, Aug 2026):* network-troubleshooting LLM agents did well when a real fault existed, but when the network was **healthy and the ticket was wrong**, they kept probing "until a benign condition can be promoted to a root cause" — falsely diagnosing up to 24% of healthy networks. **Vague reports** hurt far more than confident-but-wrong ones; removing verifiable details (identifiers) raised over-diagnosis to 47% across agents.

**What MendOS does**
- Step 0 of every diagnosis: confirm the symptom with a quick verifiable check (e.g. "Does another device also have no internet?", "Is the LED actually amber, or is it the normal blue standby?").
- "Healthy" is a first-class outcome: "Your router looks normal. The problem is probably on this laptop / your ISP." (The router pack includes "ISP outage" and "client-only issue" as faults.)
- If the description is vague, MendOS asks for **specific, verifiable details** (LED colour + cadence, exact error code, model number) before diagnosing, because the research shows these details matter most.

---

## R4. Layer-by-layer network triage (phase gates)

**Research basis**
- *SADE: Symptom-Aware Diagnostic Escalation (arXiv 2605.04530, May 2026):* encoding the classic Cisco troubleshooting method — a phase-gated workflow that **separates evidence gathering from committing to a hypothesis**, plus a library of fault-family playbooks and a **stop-and-submit rule** — improved root-cause F1 by 22 points over the same model without the policy, and cut tool calls per correct diagnosis roughly in half.

**What MendOS does (router/modem pack)**
- Fixed phase order: **Power → Physical link (cable, port LEDs) → WAN/ISP (internet light, ISP status) → IP/DHCP (does the laptop get an address?) → DNS (can you open a site by IP vs. name?) → Wi-Fi radio (band, range, interference)**.
- Each phase has a fault-family playbook in the repair pack. A phase can only be skipped when its evidence is clean.
- Stop-and-commit: when one fault family's fingerprint matches, MendOS stops probing and shows the fix.
- Works fully offline (deterministic + pack). The LLM only interprets photos/text into evidence.

---

## R5. Step state machine with selective photo verification

**Research basis**
- *ProcAgent (arXiv 2607.24770, 2026):* fully on-device procedural assistant for furniture assembly and home repair. It uses **propose-and-verify**: a cheap tracker proposes progress, a **finite-state task model with guards** checks it is legal, and the expensive vision model runs **only when needed** ("reason before perception"). When perception and the task model disagree, it **asks the user to confirm** rather than asserting an error, because a false intervention costs more than a missed one.

**What MendOS does**
- Fix procedures are FSMs with guards (e.g. "reconnect power" is only legal after "wait 30 s").
- Most steps are checked off by the user. Only steps marked `verify: photo` (ambiguous or safety-relevant) ask for a photo, which the on-device model checks.
- On mismatch: "It looks like the WAN cable is still in the LAN port — is that right?" with Yes/No; the user has the final say (except safety locks).

---

## R6. Recall-biased, intent-aware hazard detection

**Research basis**
- *VLESA (arXiv 2606.03954, Jun 2026):* for AI assistants in physical tasks, **the same action can be safe or dangerous depending on intent**. A prompt-based safety filter was strongly **biased toward "safe"** (only 35.1% unsafe recall), while a trained safety filter reached 89.4% unsafe recall. Even the trained filter still missed about 10% of unsafe actions and offers no formal guarantee.

**What MendOS does**
- Never relies on a prompted LLM alone for safety (the paper shows why). Deterministic rules lock hazard classes; the LLM's hazard proposal can only make things **stricter**.
- Rules are intent-aware: "remove the back cover" is allowed for a TV remote's battery bay (goal: replace battery) and locked for a monitor's power board (goal: replace capacitor).
- Bias toward false alarms; publish the hazard catch rate on the test set.

---

## R7. Listen Mode — your device's own sound fingerprint (P2, stretch)

**Research basis**
- Acoustic anomaly detection is well studied for **industrial** machines (MIMII dataset 1909.09347; on-edge continual anomaly detection 2611.15465; compact on-device autoencoders 2104.00528) but rarely for **consumer** devices, and almost never with a **personal healthy baseline** recorded by the owner.

**What MendOS does**
- When a device is healthy, the user records 10 s of it running (fan, pump, spin cycle, hard drive). MendOS stores a compact spectral fingerprint (Web Audio / Android `AudioRecord` + FFT band energies) — no raw audio stored.
- Later, a new recording is compared by spectral distance. "This sounds different from how your washer sounded in March — mostly in the high-pitched range, which often means a worn pump bearing or something caught in the pump."
- Deterministic signal processing only (Firebase's on-device path doesn't take audio). Optional: send the **features**, never the audio, to the cloud for an explanation.
- Label clearly as experimental.

---

## R8. Can-Do meter (repair self-efficacy)

**Research basis**
- Van den Berge et al. found that a **fault indication** on a product increased consumers' willingness to repair, mediated by perceived **repair self-efficacy**, mainly for products less likely to be professionally repaired (e.g. vacuum cleaners, coffee makers).
- Reviews of consumer repair barriers (Roskladka et al. 2023, J. Cleaner Production: 26 barriers, convenience and technical possibility most significant; Parajuly et al. 2023, 922 respondents in 14 countries: ability and ease of repair are key drivers).

**What MendOS does**
- Each diagnosis shows: difficulty (1–5), time, tools needed (with pictures), cost of parts, and the share of similar logged repairs that succeeded (from the user's own and starter data — labelled as such).
- Clear fault indication in plain words ("It's the drain filter, not the pump") — the intervention the research tested.

---

## R9. Repair-or-replace advisor (P2)

**Research basis**
- Consumer studies (above) and the 2026 *Hobby Repair* field trial (Bunodiere & Duflou: 102 products, 65% repair success) show price, convenience and access to repairers decide outcomes.

**What MendOS does**
- Compares DIY cost + time, repair café (free/low cost, finder F15), professional repair, and replacement, with the e-waste impact of each option.

---

## Research-backed architecture choices (cite in ARCHITECTURE.md)

- Privacy-aware edge–cloud routing is an active research area (e.g. *ComplianceGate* 2606.31163: classifier-gated multi-tier routing so PII doesn't reach cloud models; *P2Skill* 2608.14094: cloud-bound requests must exclude PII; *HybridInfer* 2609.30270: on-device tier preferred when adequate). MendOS implements a simple, explainable, rule-based version of this idea with a visible ledger.
