# 11 — Dev setup: Arch Linux laptop (16 GB RAM) + Moto G34

## 1. Google Chrome with on-device Gemini Nano

Chrome's on-device AI supports Linux. Your laptop needs **either** a GPU with > 4 GB VRAM **or** 16 GB+ RAM with 4+ CPU cores, plus **22 GB free** on the disk holding your Chrome profile (`~/.config/google-chrome`). With 16 GB RAM you are exactly at the CPU minimum — close heavy apps (Android emulator, Android Studio builds) while testing on-device inference.

```bash
# Use Google Chrome (the docs cover Chrome, not Chromium)
yay -S google-chrome            # or: paru -S google-chrome
google-chrome-stable --version  # must be 139 or newer

nproc                           # CPU cores (need 4+)
free -h                         # RAM
df -h ~/.config/google-chrome   # need 22 GB+ free
lspci | grep -iE 'vga|3d'       # GPU (optional path)
```

In Chrome:
1. `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → **Enabled** → Relaunch.
2. DevTools console on any page:
   ```js
   await LanguageModel.availability();   // "downloadable" → next line; "available" → ready
   await LanguageModel.create();         // triggers download (unmetered connection)
   ```
3. Watch progress / problems at `chrome://on-device-internals`.
4. When `availability()` returns `"available"`, turn Wi-Fi off and test a prompt — this is your demo path.

Record the Chrome version, flag state, `availability()` result, CPU/RAM/GPU and latency in `docs/TEST-MATRIX.md`.

If it stays `unavailable`: check free disk (below 10 GB the model is removed), RAM headroom, and the Broker State tab in `chrome://on-device-internals`. If your hardware truly can't run it, the web app still works through the cloud fallback — say so honestly in the README and keep the offline-pack demo.

## 2. Toolchain

```bash
sudo pacman -S --needed nodejs npm git jdk21-openjdk unzip
npm i -g firebase-tools
firebase login
yay -S android-studio            # or install from developer.android.com
# Optional for offline read-aloud on Linux:
sudo pacman -S speech-dispatcher espeak-ng
```

Firebase emulators (Auth, Firestore, Hosting) for local testing: `firebase init emulators` then `firebase emulators:start`.

## 3. Claude Code + Firebase skills

```bash
claude plugin marketplace add firebase/agent-skills
claude plugin install firebase@firebase
```
Optionally also add a docs MCP (e.g. Context7) so Claude can check current Firebase/Android docs.

## 4. Moto G34 5G (test phone)

- Enable Developer options → USB debugging; `adb devices` should list it.
- Gemini Nano via ML Kit is **not available** on this model → `FirebaseAIOnDevice.checkStatus()` should return `UNAVAILABLE` → `PREFER_ON_DEVICE` falls back to the cloud. Show this banner in the app and the video.
- Offline on the phone = ML Kit Text Recognition (bundled model) + offline repair packs + deterministic rules + Android TextToSpeech.
- App Check: use the **debug provider** (`firebase-appcheck-debug`), register the debug token printed in Logcat in the Firebase console. Play Integrity needs Play distribution — not required for the hackathon.
- Build a signed release APK and attach it to a GitHub release for judges.

## 5. Ports and URLs

- Web dev: `npm run dev -w apps/web` (Vite, http://localhost:5173). App Check debug token required on localhost.
- Hosting: `firebase deploy --only hosting` → share the `web.app` URL (with `/judges`).
