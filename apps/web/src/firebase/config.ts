// Remote Config keys with in-code defaults (docs/05-ARCHITECTURE.md §6).
export const RC_DEFAULTS = {
  cloud_model_fast: "gemini-3.5-flash-lite",
  cloud_model_deep: "gemini-3.8-flash",
  live_model: "gemini-3.1-flash-live-preview",
  on_device_max_tokens: 3000,
  uncertainty_samples: 3,
  uncertainty_escalate_threshold: 0.6,
  commit_threshold: 0.75,
  hazard_locked_classes: "[]",
  feature_live_voice: true,
  feature_maps_finder: true,
  feature_listen_mode: false,
  cloud_kill_switch: false,
} as const;

export type RcKey = keyof typeof RC_DEFAULTS;

const env = import.meta.env;
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.appId);
