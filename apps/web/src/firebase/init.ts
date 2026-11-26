import { initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import { getAI, GoogleAIBackend, type AI } from "firebase/ai";
import { getAuth, signInAnonymously, type Auth } from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { fetchAndActivate, getRemoteConfig, getValue, type RemoteConfig } from "firebase/remote-config";
import { RC_DEFAULTS, firebaseConfig, firebaseConfigured, type RcKey } from "./config";

export type Fb = { app: FirebaseApp; appCheck: AppCheck; ai: AI; auth: Auth; db: Firestore; rc: RemoteConfig };

let fb: Fb | null = null;

/** App Check first (AI Logic requires it), then AI, Auth, Firestore with offline cache, Remote Config. */
export function initFirebase(): Fb | null {
  if (fb || !firebaseConfigured) return fb;
  // Dev only: "true" prints a new debug token to register; a registered token string is used as-is.
  // The env read sits inside the DEV branch so production builds never contain the token.
  if (import.meta.env.DEV) {
    const debug = import.meta.env.VITE_APPCHECK_DEBUG;
    if (debug && debug !== "false") {
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: boolean | string }).FIREBASE_APPCHECK_DEBUG_TOKEN = debug === "true" ? true : debug;
    }
  }
  const app = initializeApp(firebaseConfig);
  const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY ?? ""),
    isTokenAutoRefreshEnabled: true,
  });
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const rc = getRemoteConfig(app);
  rc.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 10_000 : 3_600_000;
  rc.defaultConfig = { ...RC_DEFAULTS };
  fb = { app, appCheck, ai, auth, db, rc };
  return fb;
}

export async function ensureSignedIn(f: Fb) {
  if (!f.auth.currentUser) await signInAnonymously(f.auth);
  return f.auth.currentUser!;
}

export async function refreshRemoteConfig(f: Fb): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    return await fetchAndActivate(f.rc);
  } catch {
    return false; // offline or blocked: in-code defaults stay active
  }
}

/** Typed Remote Config read with the in-code default as fallback. */
export function rcValue<K extends RcKey>(k: K): (typeof RC_DEFAULTS)[K] {
  const d = RC_DEFAULTS[k];
  if (!fb) return d;
  const v = getValue(fb.rc, k);
  if (v.getSource() === "static") return d;
  if (typeof d === "number") return v.asNumber() as (typeof RC_DEFAULTS)[K];
  if (typeof d === "boolean") return v.asBoolean() as (typeof RC_DEFAULTS)[K];
  return v.asString() as (typeof RC_DEFAULTS)[K];
}
