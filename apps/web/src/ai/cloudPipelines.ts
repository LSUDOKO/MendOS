import {
  getGenerativeModel,
  getLiveGenerativeModel,
  ResponseModality,
  startAudioConversation,
  type AudioConversationController,
  type LiveSession,
  type Part,
} from "firebase/ai";
import {
  RepairPack,
  scrub,
  scrubDeep,
  type DeviceType,
} from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";
import { record } from "./ledger";

export type GroundedPlace = { title: string; uri: string };

export type FinderResult = {
  text: string;
  places: GroundedPlace[];
  searchQueries: string[];
};

/** F15: Parts, repair café & e-waste finder using Google Maps grounding in Firebase AI Logic. */
export async function findLocalHelp(
  fb: Fb,
  opts: {
    kind: "parts" | "repair_cafe" | "pro" | "ewaste";
    queryText: string;
    locationText: string;
    coords?: { latitude: number; longitude: number };
  },
): Promise<FinderResult> {
  const t0 = performance.now();
  const cleanQuery = scrub(opts.queryText).text;
  const cleanLoc = scrub(opts.locationText).text;

  const model = getGenerativeModel(fb.ai, {
    model: rcValue("cloud_model_deep"),
    tools: [{ googleMaps: {} }],
    ...(opts.coords
      ? { toolConfig: { retrievalConfig: { latLng: opts.coords } } }
      : {}),
  });

  const prompt = `Find nearby ${opts.kind.replace("_", " ")} options for: ${cleanQuery}.
Location context: ${cleanLoc || "near the provided coordinates"}.
Give 3-5 practical local options with what they help with. Keep it brief and plain English.`;

  const res = await model.generateContent(prompt);
  const cand = res.response.candidates?.[0];
  const chunks = cand?.groundingMetadata?.groundingChunks ?? [];
  const places: GroundedPlace[] = chunks
    .flatMap((c) => (c.maps?.uri ? [{ title: c.maps.title ?? "Google Maps result", uri: c.maps.uri }] : []));

  const searchQueries = cand?.groundingMetadata?.webSearchQueries ?? [];
  const text = res.response.text();

  record({
    ts: new Date().toISOString(),
    feature: "finder",
    route: "cloud_grounded",
    requestedMode: "ONLY_IN_CLOUD",
    inferenceSource: "IN_CLOUD",
    model: rcValue("cloud_model_deep"),
    reason: "Maps grounding runs in the cloud with scrubbed query and user-provided location.",
    bytesKept: 0,
    bytesSent: prompt.length,
    latencyMs: Math.round(performance.now() - t0),
    schemaValid: true,
    uncertainty: null,
    platform: "web",
  });

  return { text, places, searchQueries };
}

export type ManualExtractResult = {
  summary: string;
  errorCodes: Array<{ code: string; meaning: string }>;
  parts: string[];
  checks: string[];
};

/** F13: Service-manual deep dive (PDF or pasted text) in the cloud. */
export async function extractManualTroubleshooting(
  fb: Fb,
  opts: {
    deviceLabel: string;
    faultSummary: string;
    pdfBase64?: string;
    manualText?: string;
  },
): Promise<ManualExtractResult> {
  const t0 = performance.now();
  const cleanDevice = scrub(opts.deviceLabel).text;
  const cleanFault = scrub(opts.faultSummary).text;
  const cleanText = opts.manualText ? scrub(opts.manualText).text.slice(0, 24000) : "";

  const model = getGenerativeModel(fb.ai, {
    model: rcValue("cloud_model_deep"),
    generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
  });

  const prompt = `Extract troubleshooting information from this service manual for ${cleanDevice} (current issue: ${cleanFault}).
Return ONLY JSON with keys:
- "summary": string (2-3 sentences)
- "errorCodes": array of { "code": string, "meaning": string } (max 10)
- "parts": array of part names/numbers mentioned (max 8)
- "checks": array of concise diagnostic steps (max 8)
${cleanText ? `\nManual text:\n${cleanText}` : ""}`;

  const parts: Array<string | Part> = [prompt];
  if (opts.pdfBase64) {
    parts.push({ type: "inlineData", inlineData: { data: opts.pdfBase64, mimeType: "application/pdf" } });
  }

  const res = await model.generateContent(parts);
  const raw = res.response.text();
  let parsed: ManualExtractResult = { summary: raw, errorCodes: [], parts: [], checks: [] };
  let schemaValid = false;
  try {
    const j = JSON.parse(raw) as Partial<ManualExtractResult>;
    parsed = {
      summary: typeof j.summary === "string" ? j.summary : "Manual extracted.",
      errorCodes: Array.isArray(j.errorCodes) ? j.errorCodes.slice(0, 10) : [],
      parts: Array.isArray(j.parts) ? j.parts.slice(0, 8) : [],
      checks: Array.isArray(j.checks) ? j.checks.slice(0, 8) : [],
    };
    schemaValid = true;
  } catch {
    schemaValid = false;
  }

  record({
    ts: new Date().toISOString(),
    feature: "manual",
    route: "cloud_pdf",
    requestedMode: "ONLY_IN_CLOUD",
    inferenceSource: "IN_CLOUD",
    model: rcValue("cloud_model_deep"),
    reason: "Manual PDF/text extraction runs in the cloud; user photos are never attached.",
    bytesKept: 0,
    bytesSent: prompt.length + (opts.pdfBase64?.length ?? 0),
    latencyMs: Math.round(performance.now() - t0),
    schemaValid,
    uncertainty: null,
    platform: "web",
  });

  return parsed;
}

/** F7 (online): Compile an offline repair pack for a specific brand/model using Google Search grounding. */
export async function compileRepairPack(
  fb: Fb,
  opts: { category: DeviceType; brand: string; model: string },
): Promise<{ pack: RepairPack | null; summary: string; sources: GroundedPlace[] }> {
  const t0 = performance.now();
  const clean = scrubDeep({ brand: opts.brand, model: opts.model }).value as { brand: string; model: string };

  const model = getGenerativeModel(fb.ai, {
    model: rcValue("cloud_model_deep"),
    tools: [{ googleSearch: {} }],
  });

  const prompt = `Search for official troubleshooting, error codes, and common low-risk fixes for:
Category: ${opts.category}, Brand: ${clean.brand}, Model: ${clean.model}.
Return a JSON object matching this shape (no markdown fences):
{
  "packId": "${opts.category}-${clean.brand.toLowerCase().replace(/[^a-z0-9]+/g, "-")}",
  "version": 1,
  "device": { "category": "${opts.category}", "brand": "${clean.brand}", "modelPattern": "${clean.model}" },
  "sources": ["https://..."],
  "sourceTrust": "model_compiled",
  "faultModel": {
    "faults": [{ "id": "snake_case_id", "label": "Short name", "prior": 0.5 }],
    "checks": [{ "id": "check_id", "question": "Plain question?", "effortSec": 15, "risk": "low", "results": ["yes", "no"], "likelihoods": { "snake_case_id": { "yes": 0.8, "no": 0.2 } } }]
  },
  "ledTable": [{ "color": "amber", "cadence": "FAST_BLINK", "meaning": "..." }],
  "errorCodes": [{ "code": "E1", "meaning": "...", "faultId": "snake_case_id" }],
  "procedures": [{ "faultId": "snake_case_id", "title": "Fix title", "difficulty": 1, "minutes": 5, "tools": [], "confirmations": ["Unplug power"], "steps": [{ "id": "s1", "text": "Step 1..." }] }]
}`;

  const res = await model.generateContent(prompt);
  const cand = res.response.candidates?.[0];
  const chunks = cand?.groundingMetadata?.groundingChunks ?? [];
  const sources: GroundedPlace[] = chunks.flatMap((c) =>
    c.web?.uri ? [{ title: c.web.title ?? c.web.uri, uri: c.web.uri }] : [],
  );

  const rawText = res.response.text().replace(/^```json\s*|\s*```$/g, "").trim();
  let pack: RepairPack | null = null;
  try {
    const parsed = RepairPack.safeParse(JSON.parse(rawText));
    if (parsed.success) pack = parsed.data;
  } catch {
    pack = null;
  }

  record({
    ts: new Date().toISOString(),
    feature: "packCompile",
    route: "cloud_grounded",
    requestedMode: "ONLY_IN_CLOUD",
    inferenceSource: "IN_CLOUD",
    model: rcValue("cloud_model_deep"),
    reason: "Search-grounded repair pack compiler prepares offline packs in the cloud.",
    bytesKept: 0,
    bytesSent: prompt.length,
    latencyMs: Math.round(performance.now() - t0),
    schemaValid: pack !== null,
    uncertainty: null,
    platform: "web",
  });

  return {
    pack,
    summary: pack
      ? `Compiled offline pack "${pack.packId}" with ${pack.faultModel.faults.length} faults and ${pack.errorCodes.length} error codes.`
      : "Gathered troubleshooting notes from search, though the pack schema was incomplete.",
    sources,
  };
}

export type VoiceCoachHandle = {
  stop: () => Promise<void>;
};

/** F14: Hands-free voice coach using Gemini Live API in Firebase AI Logic. */
export async function startVoiceCoach(
  fb: Fb,
  opts: { stepText: string; faultLabel: string; symptomSummary: string },
): Promise<VoiceCoachHandle> {
  const t0 = performance.now();
  const clean = scrubDeep(opts).value as typeof opts;

  const liveModel = getLiveGenerativeModel(fb.ai, {
    model: rcValue("live_model"),
    generationConfig: { responseModalities: [ResponseModality.AUDIO] },
    systemInstruction: `You are MendOS, a calm, concise home-repair voice coach.
Current diagnosis: ${clean.faultLabel} (${clean.symptomSummary}).
Current step: ${clean.stepText}.
Answer the user's hands-free question briefly in plain English. Never suggest opening mains electrical, capacitors, gas, or refrigerant components.`,
  });

  const session: LiveSession = await liveModel.connect();
  const controller: AudioConversationController = await startAudioConversation(session);

  record({
    ts: new Date().toISOString(),
    feature: "voice",
    route: "cloud_live",
    requestedMode: "ONLY_IN_CLOUD",
    inferenceSource: "IN_CLOUD",
    model: rcValue("live_model"),
    reason: "Live voice coaching uses the Gemini Live API in the cloud with scrubbed step context.",
    bytesKept: 0,
    bytesSent: clean.stepText.length + clean.faultLabel.length + clean.symptomSummary.length,
    latencyMs: Math.round(performance.now() - t0),
    schemaValid: true,
    uncertainty: null,
    platform: "web",
  });

  return {
    stop: async () => {
      await controller.stop();
      await session.close();
    },
  };
}
