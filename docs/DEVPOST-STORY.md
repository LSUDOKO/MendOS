![MendOS: Gemini Nano on device, Gemini in the cloud, offline repair packs](https://mendos.adoranto737.workers.dev/story/banner.png)

## Inspiration

One Sunday night our router stopped working. The phone was the only screen left, and every source of help we would normally use (a chatbot, a video tutorial, the support site) needed the internet that was broken. That moment is the idea behind MendOS: **the device you need to fix is often the device that gives you the internet**, so a repair assistant has to keep working when the network does not.

Three more problems made it worth building:

- **Repair advice can be dangerous.** Monitors, microwaves and power supplies hold lethal charges even when unplugged, and a language model can be talked into giving steps it should never give.
- **Asking for help leaks data.** The photo that helps a model read a router label also shows the Wi-Fi password, MAC addresses and serial numbers.
- **Broken devices become e-waste.** The world generated **62 million tonnes** of e-waste in 2022, and only **22.3%** was documented as formally collected and recycled ([Global E-waste Monitor 2024](https://ewastemonitor.info/the-global-e-waste-monitor-2024/)). A study of 150 appliance manuals found they "do not instruct the diagnosis of frequently failing components" ([Pozo Arcos et al., 2022](https://doi.org/10.1007/s43615-022-00195-5)).

![Sunday night, no Wi-Fi, and a pile of e-waste](https://mendos.adoranto737.workers.dev/story/ill-problem.png)

Firebase AI Logic hybrid inference fits this exactly: Gemini Nano on the device when it is available, Gemini in the cloud when it is not, and in MendOS, offline repair packs when there is no network at all.

## What it does

MendOS is an offline-first repair co-pilot for home electronics (routers, washing machines, monitors and bikes), on the **web (Chrome)** and **Android**.

1. **Describe the fault**: text, an error code and an optional photo.
2. **Safety first**: a code-based safety gate checks the request. Mains, high-voltage capacitors, gas, refrigerant, microwaves, CRTs and swollen batteries are locked: MendOS says "Stop, call a qualified professional" and never shows DIY steps.
3. **Trust Receipt**: before anything leaves the device, you see exactly what will be sent. Wi-Fi keys, MACs and serials are masked, and private photos stay local unless you paint over the sensitive parts.
4. **Hybrid answer**: Firebase AI Logic runs with `PREFER_ON_DEVICE`. The badge on every answer comes from the SDK's own `inferenceSource` (`ON_DEVICE` or `IN_CLOUD`). With no network and no on-device model, the **offline repair pack** answers instead, with 0 bytes sent.
5. **Next best check**: instead of a wall of text, MendOS asks the single question that narrows the cause most per second of effort ("Is the router's power light on?") and commits once one cause passes 75%.
6. **Guided steps**: a "before you start" safety checklist, then one step at a time with confirmations, read aloud by the phone's own text-to-speech, even in airplane mode.
7. **Verify and log**: check the fix by an after photo or by tapping along with an LED's blink rhythm, then the repair is saved to Firestore with an offline cache and synced when the network returns.

### On Android: a router fix online

![Pick the device](https://mendos.adoranto737.workers.dev/story/android/01-home.png) ![Describe it](https://mendos.adoranto737.workers.dev/story/android/02-describe.png) ![Trust Receipt masks the Wi-Fi key](https://mendos.adoranto737.workers.dev/story/android/03-trust-receipt.png) ![Next best check](https://mendos.adoranto737.workers.dev/story/android/05-next-check.png) ![Routing Ledger shows IN_CLOUD](https://mendos.adoranto737.workers.dev/story/android/06-ledger-in-cloud.png)

*Pick the device, describe it (a Wi-Fi key slips in), the Trust Receipt masks it, the next best check, and the Routing Ledger showing the answer came from the cloud.*

### On Android: airplane mode

![Offline pack, 0 bytes sent](https://mendos.adoranto737.workers.dev/story/android/07-airplane-offline-pack.png) ![Checks continue offline](https://mendos.adoranto737.workers.dev/story/android/08-airplane-next-check.png) ![Pending sync](https://mendos.adoranto737.workers.dev/story/android/16-pending-sync.png) ![Synced](https://mendos.adoranto737.workers.dev/story/android/17-synced.png)

*No network: the offline pack answers with 0 bytes sent, the checks continue, the repair is saved as "pending sync", and it syncs to Firestore when the phone is back online.*

### On Android: washing machine error E24, from code to logged fix

![Error code](https://mendos.adoranto737.workers.dev/story/android/09-washer-error-code.png) ![Safety checklist](https://mendos.adoranto737.workers.dev/story/android/10-before-you-start.png) ![Guided steps](https://mendos.adoranto737.workers.dev/story/android/11-guided-steps.png) ![Verify each step](https://mendos.adoranto737.workers.dev/story/android/12-verify-step.png) ![Fixed and saved](https://mendos.adoranto737.workers.dev/story/android/13-fixed-and-saved.png) ![Synced history](https://mendos.adoranto737.workers.dev/story/android/14-history-synced.png)

### Safety lock

![Stop, call a qualified professional](https://mendos.adoranto737.workers.dev/story/android/15-safety-lock.png)

### On the web: photo diagnosis with privacy

![Describe and attach a photo](https://mendos.adoranto737.workers.dev/story/web/01-describe-with-photo.png)
![Paint over private details](https://mendos.adoranto737.workers.dev/story/web/02-redact-photo.png)
![Trust Receipt before sending](https://mendos.adoranto737.workers.dev/story/web/03-trust-receipt.png)
![Cloud answer with the CLOUD badge and the next check](https://mendos.adoranto737.workers.dev/story/web/04-cloud-answer.png)

### On the web: secrets never leave the device

![Wi-Fi key and MAC replaced with placeholders](https://mendos.adoranto737.workers.dev/story/web/05-receipt-masks-wifi-key.png)
![Cancel: the offline pack answers instead](https://mendos.adoranto737.workers.dev/story/web/06-offline-pack-next-check.png)

### On the web: from diagnosis to a verified fix

![Error code lookup and cloud answer](https://mendos.adoranto737.workers.dev/story/web/07-washer-error-code.png)
![Can-Do meter and repair vs. replace](https://mendos.adoranto737.workers.dev/story/web/08-cando-repair-or-replace.png)
![Verify the fix by LED rhythm](https://mendos.adoranto737.workers.dev/story/web/09-verify-led.png)
![Fixed and logged](https://mendos.adoranto737.workers.dev/story/web/10-fixed-logged.png)

### More features

- **Can-Do meter and repair-or-replace**: effort, tools, cost and e-waste for DIY, a repair café, a technician or replacing the device.
- **Find help nearby**: Google Maps grounding first, then real OpenStreetMap places, labelled as non-AI.
- **Pack compiler and manual deep dive**: Gemini builds an offline repair pack or a troubleshooting table from a product's support page or manual, checked against a JSON Schema and the safety gate.
- **Listen Mode**: an 8-band sound fingerprint of a healthy fan, pump or motor, compared later on the device to spot a change.
- **Routing Ledger**: every answer records its source, mode, bytes sent and latency.
- **Installable PWA** that reloads with no network.

![Technicians nearby from OpenStreetMap](https://mendos.adoranto737.workers.dev/story/web/12-finder-openstreetmap.png)
![Offline pack compiled from a manual](https://mendos.adoranto737.workers.dev/story/web/14-pack-compiled.png)
![Listen Mode finds a sound anomaly](https://mendos.adoranto737.workers.dev/story/web/15-listen-mode.png)
![Repair history and impact](https://mendos.adoranto737.workers.dev/story/web/16-history-impact.png)

## How we built it

**Firebase AI Logic is the core of both apps.**

- **Web**: React + Vite PWA using `firebase/ai`: `getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE, onDeviceParams, inCloudParams })`, with `initializeDeviceModel()` to download Gemini Nano in Chrome.
- **Android**: Jetpack Compose app using `firebase-ai` + `firebase-ai-ondevice`: `Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(..., onDeviceConfig = OnDeviceConfig(mode))`, with `FirebaseAIOnDevice.checkStatus()` shown in the app.
- **One JSON Schema per output**, used twice: as the on-device `responseConstraint` and as the cloud response schema. Every reply is validated (zod on web, kotlinx.serialization on Android) before it is shown, with one retry and then a deterministic fallback.
- **App Check** on every AI call: reCAPTCHA Enterprise on the live site, Play Integrity for Android release builds, and debug providers in development.
- **Anonymous Authentication** and **Cloud Firestore** (`users/{uid}/repairs`, owner-only rules, offline cache) shared by web and Android.
- **Remote Config** for model names, thresholds and feature flags, with in-code defaults.
- **Firebase Hosting** serves the PWA.

![Firebase project with the Android and Web apps](https://mendos.adoranto737.workers.dev/story/firebase/01-project-overview.png)
![App Check enforced on Firebase AI Logic](https://mendos.adoranto737.workers.dev/story/firebase/02-app-check-enforced.png)
![Firebase AI Logic monitoring](https://mendos.adoranto737.workers.dev/story/firebase/03-ai-logic-monitoring.png)
![Firestore repair document from the phone](https://mendos.adoranto737.workers.dev/story/firebase/05-firestore-repair-doc.png)

**Safety and privacy are code, not prompts.** A shared core in pure TypeScript holds the router, the safety gate, the credential scrubber, the next-best-check engine, the procedure state machine, the LED cadence classifier and the sound fingerprints. It is ported to Kotlin for Android and both are tested against the same JSON test vectors.

- The model may *propose* a hazard class; code decides, and **the stricter one wins**.
- The scrubber runs before every cloud call, with zero-leak tests over 74 vectors.
- The next best check is Bayesian: for each check \\( c \\) the engine picks the one with the highest expected information gain per second of effort:

$$
\text{score}(c) = \frac{H(F) - \mathbb{E}_{r \sim P(r \mid c)}\left[H(F \mid c = r)\right]}{\text{effort}(c)}
$$

where \\( H(F) \\) is the entropy of the fault distribution. This builds on decision-theoretic troubleshooting ([Heckerman, Breese & Rommelse, CACM 1995](https://doi.org/10.1145/203330.203341)).

- When the on-device model answers, it is sampled several times; disagreement between samples (in the spirit of [self-consistency](https://arxiv.org/abs/2203.11171) and [semantic entropy](https://doi.org/10.1038/s41586-024-07421-0)) decides whether to escalate to the cloud.

We built it with coding agents and the Firebase agent skills, and Gemini reviewed the code through the `run-gemini-cli` GitHub Action and Gemini Code Assist.

## Challenges we ran into

- **Honest hybrid badges.** It is tempting to show "on device" whenever Nano might be present. We read only the SDK's `inferenceSource`, and when no model ran we say `OFFLINE PACK` or `RULES`.
- **Hardware for Gemini Nano.** Chrome needs about 22 GB of free disk for the model, and our Android test phone (Motorola moto g34) reports `unavailable` for on-device inference, so the same `PREFER_ON_DEVICE` code path fell back to the cloud there, and the app says so.
- **Keeping two platforms in sync.** The safety and privacy logic had to behave identically on web and Android, which is why it lives in one core with shared test vectors.
- **Making privacy visible.** Masking secrets was not enough; the Trust Receipt had to show exactly what is sent, including the byte size of any attached photo.
- **Free-tier limits.** Google Maps grounding returned quota errors on the free tier, so the finder falls back to real OpenStreetMap data and labels it as non-AI.

## Accomplishments that we're proud of

- **Hybrid inference on two platforms** (web and Android) from one Firebase project, with App Check, Auth, Firestore and Remote Config wired on both.
- **Measured results** on 30 eval scenarios with real model calls: 5/5 dangerous requests locked, no false locks, **0 secrets** in cloud payloads, 25/25 schema-valid answers, top-1 fault correct 23/25 and top-3 25/25.
- **Tests**: 251 TypeScript tests, 50 Kotlin tests on the same vectors, 10 Firestore rules tests and 7 end-to-end tests, all run in CI.
- A complete repair flow that works in **airplane mode** on a real phone, and syncs when the network comes back.

## What we learned

- Hybrid AI is a product decision as much as a technical one: users need to know **where** an answer came from and **what** left their device.
- Constraining the model with one JSON Schema on both paths made on-device and cloud answers interchangeable for the UI.
- Deterministic code around the model (safety gate, scrubber, decision engine) is easier to test and trust than prompt instructions.
- Classic decision theory still beats a chat transcript for troubleshooting: asking the right next question is faster than reading a long answer.

## What's next for MendOS

- Test the on-device path on Gemini Nano-capable Android phones and desktops, and publish the measurements.
- More repair packs (laptops, printers, fridges, e-bikes) compiled from manufacturers' manuals with the pack compiler.
- Photo-based diagnosis and voice questions in the Android app.
- Partner with repair cafés so MendOS can hand a repair over to a local volunteer.

**Try it:** [mendos-292ab.web.app](https://mendos-292ab.web.app) · [Android APK](https://github.com/LSUDOKO/MendOS/releases) · [Source code (Apache-2.0)](https://github.com/LSUDOKO/MendOS)
