// Remote Config keys with in-code defaults (docs/05-ARCHITECTURE.md §6).
export const RC_DEFAULTS = {
  cloud_model_fast: "gemini-3.5-flash-lite",
  cloud_model_deep: "gemini-3.5-flash-lite",
  live_model: "gemini-3.1-flash-live-preview",
  on_device_max_tokens: 3000,
  uncertainty_samples: 3,
  uncertainty_escalate_threshold: 0.6,
  commit_threshold: 0.75,
  hazard_locked_classes: "[]",
  // Live API in browsers fails while App Check is enforced (firebase-js-sdk#10018); the turn-by-turn coach is used instead.
  feature_live_voice: false,
  feature_maps_finder: true,
  cloud_kill_switch: false,
} as const;

export type RcKey = keyof typeof RC_DEFAULTS;

// Read each key directly: aliasing import.meta.env makes Vite inline every VITE_ variable,
// including the dev-only App Check debug token.
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.appId);
