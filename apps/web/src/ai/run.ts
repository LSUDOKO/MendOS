import {
  decideRoute,
  measureUncertainty,
  parseDiagnosis,
  scrubDeep,
  sourceFromSdk,
  DEFAULT_ROUTER_CONFIG,
  type DiagnosisCard,
  type Finding,
  type HybridMode,
  type OnDeviceStatus,
  type Route,
  type Uncertainty,
} from "@mendos/shared-core";
import type { Part } from "firebase/ai";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";
import { hybridModel } from "./hybrid";
import { record } from "./ledger";

export type DiagnoseInput = {
  symptom: string;
  deviceHint?: string;
  cadence?: string;
  errorCode?: string;
  /** Fault ids from the matching repair pack, so the model's hypotheses line up with the engine. */
  allowedFaults?: string[];
  photo?: { base64: string; mimeType: "image/jpeg" | "image/png"; bytes: number; sensitive: boolean };
  consentCloud: boolean;
  /** User cancelled the Trust Receipt: nothing may leave the device. */
  noCloud?: boolean;
  onDevice: OnDeviceStatus;
};

export type DiagnoseResult =
  | { kind: "card"; card: DiagnosisCard; source: "ON_DEVICE" | "IN_CLOUD"; route: Route; uncertainty: Uncertainty | null; latencyMs: number }
  | { kind: "fallback"; route: Route; why: string };

const PROMPT = `You help diagnose broken home electronics. Look at the inputs and reply ONLY with JSON matching the schema.
Use short faultIds in snake_case. Probabilities must sum to about 1. If the device may be working normally, set healthyPossible true.
Propose the hazard class honestly; when unsure use UNKNOWN.`;

function promptText(i: DiagnoseInput) {
  const facts = {
    symptom: i.symptom,
    device: i.deviceHint ?? "unknown",
    ledCadence: i.cadence ?? "not given",
    errorCode: i.errorCode ?? "none",
    ...(i.allowedFaults?.length ? { useFaultIdsFrom: i.allowedFaults } : {}),
  };
  return { facts, text: `${PROMPT}\nFacts: ${JSON.stringify(facts)}` };
}

export function routeFor(i: DiagnoseInput, uncertainty?: number): Route {
  const { text } = promptText(i);
  return decideRoute(
    {
      feature: "diagnose",
      sensitivity: i.photo?.sensitive ? "raw_photo_sensitive" : "scrubbed",
      online: navigator.onLine,
      onDevice: i.onDevice,
      inputs: i.photo ? ["text", "image"] : ["text"],
      needsTools: false,
      needsLive: false,
      language: navigator.language || "en",
      approxTokens: Math.ceil(text.length / 4) + (i.photo ? 1500 : 0),
      uncertainty,
      userConsentCloud: i.consentCloud,
    },
    {
      ...DEFAULT_ROUTER_CONFIG,
      onDeviceMaxTokens: rcValue("on_device_max_tokens"),
      uncertaintyEscalateThreshold: rcValue("uncertainty_escalate_threshold"),
      cloudKillSwitch: rcValue("cloud_kill_switch"),
    },
  );
}

/** Payload that may go to the cloud: scrubbed facts, plus the photo only if not sensitive. */
export function cloudPayload(i: DiagnoseInput): { payload: { facts: unknown; photo: boolean }; findings: Finding[] } {
  const { value, findings } = scrubDeep(promptText(i).facts);
  return { payload: { facts: value, photo: Boolean(i.photo && !i.photo.sensitive) }, findings };
}

async function callOnce(fb: Fb, mode: HybridMode, i: DiagnoseInput, scrubbed: boolean) {
  const facts = scrubbed ? cloudPayload(i).payload.facts : promptText(i).facts;
  const parts: Array<string | Part> = [
    `${PROMPT}\nFacts: ${JSON.stringify(facts)}`,
  ];
  if (i.photo && !(scrubbed && i.photo.sensitive)) {
    parts.push({ type: "inlineData", inlineData: { data: i.photo.base64, mimeType: i.photo.mimeType } });
  }
  const res = await hybridModel(fb, mode).generateContent(parts);
  return { parsed: parseDiagnosis(res.response.text()), source: sourceFromSdk(res.response.inferenceSource) };
}

/** route → call → validate → (R2 sampling) → ledger. Never invents a source. */
export async function diagnose(fb: Fb | null, i: DiagnoseInput): Promise<DiagnoseResult> {
  const t0 = performance.now();
  let route = routeFor(i);
  const bytesKept = i.photo?.sensitive ? i.photo.bytes : 0;

  const fallback = (r: Route, why: string): DiagnoseResult => {
    record({
      ts: new Date().toISOString(), feature: "diagnose", route: r.pipeline, requestedMode: null,
      inferenceSource: r.pipeline === "offline_pack" ? "OFFLINE_PACK" : "DETERMINISTIC",
      reason: `${r.reason}${why ? ` (${why})` : ""}`, bytesKept: bytesKept + (i.photo?.sensitive ? 0 : i.photo?.bytes ?? 0),
      bytesSent: 0, latencyMs: Math.round(performance.now() - t0), schemaValid: null, uncertainty: null, model: null, platform: "web",
    });
    return { kind: "fallback", route: r, why };
  };

  if (i.noCloud && !(route.pipeline === "hybrid" && route.mode === "ONLY_ON_DEVICE")) {
    return fallback({ pipeline: "offline_pack", reason: "You chose not to send anything to the cloud; using the offline repair pack." }, "");
  }
  if (!fb) return fallback({ pipeline: "offline_pack", reason: "AI is not configured in this build; using the offline repair pack." }, "");
  if (route.pipeline !== "hybrid") return fallback(route, "");

  const mode = route.mode;
  const scrubbed = mode !== "ONLY_ON_DEVICE";
  const samples = i.onDevice === "available" && mode !== "ONLY_IN_CLOUD" ? rcValue("uncertainty_samples") : 1;

  const cards: Array<DiagnosisCard | null> = [];
  let source: "ON_DEVICE" | "IN_CLOUD" | null = null;
  try {
    for (let n = 0; n < Math.max(1, samples); n++) {
      let r = await callOnce(fb, mode, i, scrubbed);
      if (!r.parsed.ok) r = await callOnce(fb, mode, i, scrubbed); // retry once on invalid output
      source = r.source;
      cards.push(r.parsed.ok ? r.parsed.value : null);
      if (source === "IN_CLOUD") break; // sampling is for the on-device model only
    }
  } catch (e) {
    return fallback({ pipeline: "offline_pack", reason: "The AI call failed; using the offline repair pack." }, (e as Error).message);
  }

  const uncertainty = source === "ON_DEVICE" && cards.length > 1 ? measureUncertainty({ samples: cards }) : null;
  const card = cards.find((c): c is DiagnosisCard => c !== null) ?? null;
  const sent = source === "IN_CLOUD" ? new TextEncoder().encode(JSON.stringify(cloudPayload(i).payload)).length + (i.photo && !i.photo.sensitive ? i.photo.bytes : 0) : 0;

  record({
    ts: new Date().toISOString(), feature: "diagnose", route: "hybrid", requestedMode: mode,
    inferenceSource: source!, reason: route.reason, bytesKept: source === "ON_DEVICE" ? bytesKept + (i.photo?.bytes ?? 0) : bytesKept,
    bytesSent: sent, latencyMs: Math.round(performance.now() - t0), schemaValid: card !== null,
    uncertainty: uncertainty?.score ?? null, model: source === "IN_CLOUD" ? rcValue("cloud_model_fast") : "gemini-nano (Chrome)", platform: "web",
  });

  if (!card) return fallback({ pipeline: "offline_pack", reason: "The model's answer did not match the schema twice." }, "");
  if (uncertainty && uncertainty.score >= rcValue("uncertainty_escalate_threshold")) route = routeFor(i, uncertainty.score);
  return { kind: "card", card, source: source!, route, uncertainty, latencyMs: Math.round(performance.now() - t0) };
}
