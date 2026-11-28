# 06 — Verified platform facts (checked Nov 26, 2026)

These were read from the official docs on Nov 26, 2026. The SDKs are experimental — **re-check the docs before coding** (links in `10-REFERENCES.md`). If something here is wrong, the docs win.

## 1. Firebase agent skills (install first)

```bash
# Claude Code
claude plugin marketplace add firebase/agent-skills
claude plugin install firebase@firebase
# Any other agent
npx skills add firebase/agent-skills
# Update later
claude plugin marketplace update firebase      # or: npx skills update --all
```
Skills: `firebase-basics`, `firebase-ai-logic-basics`, `firebase-auth-basics`, `firebase-firestore-standard`, `firestore-security-rules-auditor`, `firebase-remote-config-basics`, `firebase-hosting-basics`, `firebase-app-hosting-basics`, `firebase-local-env-setup`, `firebase-crashlytics`, `firebase-analytics`, `firebase-data-connect-basics`, `firebase-firestore-enterprise-native-mode`.

## 2. Chrome on-device (Gemini Nano) requirements

- OS: Windows 10/11, macOS 13+, **Linux**, or ChromeOS on Chromebook Plus. Not Android/iOS.
- Storage: **≥ 22 GB free** on the volume holding the Chrome profile. If free space falls below 10 GB after download, the model is removed.
- GPU: > 4 GB VRAM, **or** CPU: **16 GB+ RAM and 4+ cores**. (Audio input to the Prompt API needs a GPU — MendOS doesn't use on-device audio.)
- Network: unmetered connection for the first download only.
- Languages (Chrome 149+): English, Spanish, Japanese, German, French.
- Check: `await LanguageModel.availability()` → `unavailable | downloadable | downloading | available`. Debug at `chrome://on-device-internals`.
- The docs cover Google Chrome; they don't say whether Chromium builds qualify. **Use Google Chrome.**

## 3. Firebase AI Logic — Web hybrid

- Minimum: Firebase JS SDK **v12.5.0+**, Chrome desktop **139+**.
- Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → Enabled → restart Chrome.
- Default cloud model: **`gemini-3.5-flash-lite`** (JS SDK v13.0.0+); override with `inCloudParams.model`.

```js
import { initializeApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema } from "firebase/ai";

const app = initializeApp(firebaseConfig);
const ai = getAI(app, { backend: new GoogleAIBackend() });

const model = getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE,          // ONLY_ON_DEVICE | PREFER_ON_DEVICE | PREFER_IN_CLOUD | ONLY_IN_CLOUD
  onDeviceParams: {
    createOptions: {
      expectedInputs: [{ type: "text", languages: ["en"] } /*, image input — check docs */],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    },
    promptOptions: { responseConstraint: diagnosisJsonSchema },   // on-device structured output
  },
  inCloudParams: {
    model: remoteConfig.cloud_model_fast,
    generationConfig: { responseMimeType: "application/json", responseSchema: diagnosisJsonSchema },
  },
});

// Start the model download early, on a user click:
model.initializeDeviceModel((p) => console.log(`Download ${Math.round(p * 10000) / 100}%`));

const result = await model.generateContent([promptText, imagePart]);  // imagePart = { inlineData: { data: base64, mimeType } }
console.log(result.response.inferenceSource);   // "on_device" | "in_cloud" (InferenceSource.ON_DEVICE / IN_CLOUD)
```

- **Verified in `firebase@13.4.0` typings (Nov 26, 2026):** `InferenceMode` values are lowercase strings (`"prefer_on_device"`, `"only_on_device"`, `"prefer_in_cloud"`, `"only_in_cloud"`); `response.inferenceSource` is optional and is `"on_device"` or `"in_cloud"`. `getGenerativeModel(ai, ModelParams | HybridParams)`; `HybridParams = { mode, onDeviceParams?: { createOptions?, promptOptions?: { responseConstraint? } }, inCloudParams?: ModelParams }`. MendOS maps these to the ledger labels `ON_DEVICE` / `IN_CLOUD`.
- Modes: `PREFER_ON_DEVICE` (falls back to cloud), `ONLY_ON_DEVICE` (throws if unavailable; waits for download), `PREFER_IN_CLOUD` (falls back to on-device when offline), `ONLY_IN_CLOUD` (throws if cloud unavailable).
- Model config is fixed for the instance's lifetime → create one instance per mode/config.
- **On-device supports:** single-turn text, text + image (**JPEG/PNG only, max 9,216 tokens**), structured output (JSON/enum), streaming.
- **Not supported in hybrid at all:** Gemini Live API, server prompt templates, count tokens → use separate cloud-only instances.
- **Not yet on-device** (falls back with `PREFER_*`, throws with `ONLY_ON_DEVICE`): image generation, other image types, audio/video/PDF input, multi-turn chat.
- **Never on-device:** files by URL, tools (function calling, code execution, URL context, Google Search grounding, Google Maps grounding).
- On-device calls don't appear in Firebase console AI monitoring → MendOS's own ledger is the record.
- **App Check in local dev:** set `self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;` before `initializeAppCheck`, register the printed debug token in the Firebase console. Don't add `localhost` to the reCAPTCHA allowed domains.

## 4. Firebase AI Logic — Android hybrid

```kotlin
dependencies {
  implementation("com.google.firebase:firebase-ai:18.2.0")
  implementation("com.google.firebase:firebase-ai-ondevice:16.0.0-beta08")
  implementation("com.google.firebase:firebase-appcheck-debug:20.1.0")
}
```
- Needs Firebase AI Logic SDK v17.10.0+ (BoM v34.10.0+). `firebase-ai` minSdk 24; `firebase-ai-ondevice` minSdk **26**.

```kotlin
val status = FirebaseAIOnDevice.checkStatus()   // UNAVAILABLE | DOWNLOADABLE | DOWNLOADING | AVAILABLE
if (status == OnDeviceModelStatus.DOWNLOADABLE) {
  FirebaseAIOnDevice.download().collect { /* DownloadStarted / InProgress / Completed / Failed */ }
}

@OptIn(PublicPreviewAPI::class)
val model = Firebase.ai(backend = GenerativeBackend.googleAI())
  .generativeModel(
    modelName = remoteConfig.cloudModelFast,          // a cloud model name is required
    onDeviceConfig = OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE)
  )
val response = model.generateContent(content { image(bitmap); text(prompt) })
```
- The SDK does **not** auto-download the model during inference — trigger download early. Optional `onDeviceExtension?.warmUp()`.
- **Supported:** single-turn text, text + **one** Bitmap, structured output (JSON, enums).
- **Limits:** experimental (may change); **foreground only**; only **English and Korean** validated; **4,000-token** total request limit, outputs over ~256 tokens discouraged; no chat, no tools, no count-tokens; image-only input not supported; AICore per-app quotas (`ErrorCode.BUSY` → exponential backoff).
- Check the docs for the exact `inferenceSource` property on Android.
- **Moto G34 5G is not on the ML Kit GenAI Prompt API device list** (Motorola entries listed: Razr 60 Ultra, Razr Ultra 2025, Signature). Expect `UNAVAILABLE` → cloud fallback. Show this honestly.

## 5. Cloud-only pipelines

**Models (Gemini Developer API, "no billing" per the models page):** text `gemini-3.8-flash`, `gemini-3.5-flash-lite` (also 3.7/3.6/3.5 flash, 3.1 flash-lite); TTS `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`; Live `gemini-3.1-flash-live-preview`. **Avoid `gemini-2.5-*`**: from Dec 1, 2026 Developer API requests to `gemini-2.5-flash` route to `gemini-3.5-flash-lite`, and `gemini-2.5-pro` to `gemini-3.8-flash`. `gemini-3.1-flash-tts-preview` shut down Nov 17, 2026. Image generation models require billing — don't use.

**Grounding (Search and Maps) returned HTTP 429 on this free-tier project on 28–29 Nov 2026; it needs a paid tier.** **Grounding with Google Maps** — supported on `gemini-3.8-flash` and `gemini-3.5-flash-lite` (among others). Web: `tools: [{ googleMaps: {} }]` (Android: `Tool.googleMaps()`), optional retrieval config with lat/lng. The JS contextual widget is no longer supported (JS SDK v13+). If a response has `groundingMetadata`, you must follow the "Grounding with Google Maps" usage requirements (show sources/attribution). Routing / Search Along Route / place review sources are not supported yet.

**Gemini Live API** — `getLiveGenerativeModel(ai, { model: "gemini-3.1-flash-live-preview", generationConfig: { responseModalities: [ResponseModality.AUDIO] } })`. Stateful WebSocket session. Audio in: 16 kHz 16-bit PCM LE; out: 24 kHz 16-bit PCM LE. Free tier on Gemini Developer API. Supports image + audio input.

**Server prompt templates** — Dotprompt format, created/tested in the Firebase console, called with `getTemplateGenerativeModel(ai)` and `model.generateContent({ templateId: '...', ...inputs })` (check exact signature). Works with all supported Gemini models **except Live API models**. Benefits: prompt not exposed client-side, update without an app release.

**Google Search grounding + URL context** — cloud-only tools; use them in the repair-pack compiler. Follow Search grounding display requirements (search suggestions).

## 6. Other platform facts used

- **ML Kit Text Recognition v2** (bundled model) runs offline on any supported Android phone — used for error codes on the Moto G34.
- **Firestore offline persistence:** web `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`; Android persistence is on by default.
- **Web Speech `speechSynthesis`** works offline only with locally installed voices (on Linux, install speech-dispatcher + espeak-ng or a better local voice; test it).
- **App Check offline:** verify whether `ONLY_ON_DEVICE` calls wait on an App Check token when offline. If they stall, check `navigator.onLine` first and route straight to the on-device instance; document the result in TEST-MATRIX.md.
