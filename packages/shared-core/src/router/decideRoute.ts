export type Feature = "diagnose" | "verify" | "explain" | "manual" | "finder" | "voice" | "packCompile";
export type OnDeviceStatus = "available" | "downloadable" | "downloading" | "unavailable";
export type HybridMode = "ONLY_ON_DEVICE" | "PREFER_ON_DEVICE" | "PREFER_IN_CLOUD" | "ONLY_IN_CLOUD";

export type RouteCtx = {
  feature: Feature;
  sensitivity: "raw_photo_sensitive" | "scrubbed" | "public";
  online: boolean;
  onDevice: OnDeviceStatus;
  inputs: Array<"text" | "image" | "pdf" | "audio">;
  needsTools: boolean;
  needsLive: boolean;
  language: string; // BCP-47
  approxTokens: number;
  uncertainty?: number; // 0..1, from R2
  userConsentCloud: boolean;
};

export type Route =
  | { pipeline: "hybrid"; mode: HybridMode; reason: string }
  | { pipeline: "cloud_template" | "cloud_grounded" | "cloud_live" | "cloud_pdf"; reason: string }
  | { pipeline: "offline_pack" | "deterministic" | "defer_to_pro"; reason: string };

export type RouterConfig = {
  onDeviceLanguages: string[];
  onDeviceMaxTokens: number;
  uncertaintyEscalateThreshold: number;
  cloudKillSwitch: boolean;
};

export const DEFAULT_ROUTER_CONFIG: RouterConfig = {
  onDeviceLanguages: ["en", "es", "ja", "de", "fr"], // Chrome on-device; Android validates en, ko
  onDeviceMaxTokens: 3000,
  uncertaintyEscalateThreshold: 0.6,
  cloudKillSwitch: false,
};

const base = (lang: string) => lang.toLowerCase().split("-")[0] ?? lang;

/** Pure hybrid router. First matching rule wins; reasons are shown verbatim in the ledger. */
export function decideRoute(ctx: RouteCtx, cfg: RouterConfig = DEFAULT_ROUTER_CONFIG): Route {
  const online = ctx.online && !cfg.cloudKillSwitch;
  const cloudOk = online && ctx.userConsentCloud;
  const nano = ctx.onDevice === "available";

  // 1. Live voice coaching is cloud-only.
  if (ctx.needsLive) {
    return online
      ? { pipeline: "cloud_live", reason: "Voice coaching uses the Gemini Live API, which runs in the cloud." }
      : { pipeline: "deterministic", reason: "Voice coach needs internet; reading steps aloud instead." };
  }

  // 2. PDFs, audio and tools are never on-device.
  if (ctx.inputs.includes("pdf") || ctx.inputs.includes("audio") || ctx.needsTools) {
    if (cloudOk) {
      if (ctx.inputs.includes("pdf")) return { pipeline: "cloud_pdf", reason: "Manuals (PDF) can only be read by the cloud model." };
      if (ctx.feature === "packCompile") return { pipeline: "cloud_template", reason: "Repair packs are compiled in the cloud from a server prompt template." };
      return { pipeline: "cloud_grounded", reason: "This needs live search or map data, which only the cloud has." };
    }
    return online
      ? { pipeline: "deterministic", reason: "This needs the cloud, and you have not approved sending data." }
      : { pipeline: "offline_pack", reason: "No internet: using the offline repair pack instead." };
  }

  // 3. Sensitive raw photos never leave the device.
  if (ctx.sensitivity === "raw_photo_sensitive") {
    return nano
      ? { pipeline: "hybrid", mode: "ONLY_ON_DEVICE", reason: "Photo contains private details; it never leaves this device." }
      : { pipeline: "offline_pack", reason: "Photo contains private details and on-device AI is not ready; using the offline pack." };
  }

  // 4. Offline.
  if (!online) {
    return nano
      ? { pipeline: "hybrid", mode: "ONLY_ON_DEVICE", reason: "No internet: answering with on-device Gemini Nano." }
      : { pipeline: "offline_pack", reason: "No internet and no on-device model: using the offline repair pack." };
  }

  // 5. Language not supported on-device.
  if (!cfg.onDeviceLanguages.map(base).includes(base(ctx.language))) {
    return { pipeline: "hybrid", mode: "PREFER_IN_CLOUD", reason: `On-device AI does not support "${ctx.language}"; using the cloud with scrubbed data.` };
  }

  // 6. Too large for the on-device context window.
  if (ctx.approxTokens > cfg.onDeviceMaxTokens) {
    return { pipeline: "hybrid", mode: "ONLY_IN_CLOUD", reason: `Request is about ${ctx.approxTokens} tokens, above the on-device limit of ${cfg.onDeviceMaxTokens}.` };
  }

  // 7. High uncertainty from on-device sampling.
  if (ctx.uncertainty !== undefined && ctx.uncertainty >= cfg.uncertaintyEscalateThreshold) {
    return cloudOk
      ? { pipeline: "hybrid", mode: "PREFER_IN_CLOUD", reason: `On-device answers disagreed (uncertainty ${ctx.uncertainty.toFixed(2)}); asking the cloud with scrubbed data.` }
      : { pipeline: "defer_to_pro", reason: `On-device answers disagreed (uncertainty ${ctx.uncertainty.toFixed(2)}) and the cloud is not available; a professional can help.` };
  }

  // 8. Default.
  return {
    pipeline: "hybrid",
    mode: "PREFER_ON_DEVICE",
    reason: nano ? "On-device Gemini Nano is available." : "On-device AI is not available here; the SDK falls back to the cloud.",
  };
}
