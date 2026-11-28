import {
  getGenerativeModel,
  getLiveGenerativeModel,
  InferenceMode,
  ResponseModality,
  startAudioConversation,
  type AudioConversationController,
  type GenerateContentResult,
  type LiveSession,
  type ModelParams,
  type Part,
} from "firebase/ai";
import {
  evaluate,
  gateCompiledPack,
  ManualExtract,
  manualJsonSchema,
  repairPackJsonSchema,
  scrub,
  scrubDeep,
  sourceFromSdk,
  type DeviceType,
  type RepairPack,
} from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";
import { record } from "./ledger";
import { geocode, osmNearby, type FinderKind, type OsmPlace } from "../data/osm";

export type GroundedPlace = { title: string; uri: string; address?: string; distanceKm?: number };

/** Cloud-only model through Firebase AI Logic; the SDK still reports `inferenceSource` on every response. */
function cloudModel(fb: Fb, params: ModelParams) {
  return getGenerativeModel(fb.ai, { mode: InferenceMode.ONLY_IN_CLOUD, inCloudParams: params }, { timeout: 90_000 });
}

function lockedClasses(): string[] {
  try { return JSON.parse(rcValue("hazard_locked_classes")) as string[]; } catch { return []; }
}

type Log = { feature: string; route: string; model: string | null; reason: string; bytesSent: number; t0: number; schemaValid: boolean | null };

function logOk(l: Log, res: GenerateContentResult) {
  record({
    ts: new Date().toISOString(), feature: l.feature, route: l.route, requestedMode: "ONLY_IN_CLOUD",
    inferenceSource: sourceFromSdk(res.response.inferenceSource), model: l.model, reason: l.reason,
    bytesKept: 0, bytesSent: l.bytesSent, latencyMs: Math.round(performance.now() - l.t0),
    schemaValid: l.schemaValid, uncertainty: null, platform: "web",
  });
}

/** A failed or AI-free step: never labelled as a model answer. */
function logNoModel(l: Omit<Log, "schemaValid" | "model">, sent = 0) {
  record({
    ts: new Date().toISOString(), feature: l.feature, route: l.route, requestedMode: null,
    inferenceSource: "DETERMINISTIC", model: null, reason: l.reason, bytesKept: 0, bytesSent: sent,
    latencyMs: Math.round(performance.now() - l.t0), schemaValid: null, uncertainty: null, platform: "web",
  });
}

/** Plain-English message for SDK errors (the raw JSON is not shown to users). */
export function friendlyError(e: unknown): string {
  const m = (e as Error)?.message ?? String(e);
  if (/\[429/.test(m) || /quota/i.test(m)) return "The cloud quota for this feature is used up right now.";
  if (/App Check/i.test(m)) return "App Check rejected the request.";
  const code = m.match(/\[(\d{3})/)?.[1];
  if (code) return `The cloud request failed (HTTP ${code}).`;
  if (/Failed to fetch|NetworkError/i.test(m)) return "Network error while reaching the cloud.";
  return "The cloud request failed.";
}

// After a quota error, grounding is skipped for a while instead of failing on every request.
let groundingPausedUntil = 0;
const QUOTA = /\[429|quota/i;
function groundingPaused(feature: string, t0: number) {
  if (Date.now() >= groundingPausedUntil) return false;
  logNoModel({ feature, route: "grounding_skipped", t0, bytesSent: 0, reason: "Grounding skipped: quota was exhausted a few minutes ago." });
  return true;
}
function noteGroundingError(e: unknown) {
  if (QUOTA.test((e as Error)?.message ?? "")) groundingPausedUntil = Date.now() + 10 * 60_000;
}

const bytes = (v: unknown) => new TextEncoder().encode(typeof v === "string" ? v : JSON.stringify(v)).length;

// ---------------------------------------------------------------- F15 finder

export type FinderOpts = { kind: FinderKind; queryText: string; locationText: string; coords?: { latitude: number; longitude: number } };

/** Exactly what leaves the device for a finder search (shown in the Trust Receipt). */
export function finderPayload(o: FinderOpts) {
  const { value, findings } = scrubDeep({ query: o.queryText, location: o.locationText || null, coordinates: o.coords ?? null });
  return { payload: value as { query: string; location: string | null; coordinates: FinderOpts["coords"] | null }, findings };
}

export type FinderResult = {
  provider: "google_maps_grounding" | "openstreetmap";
  source: "ON_DEVICE" | "IN_CLOUD" | "DETERMINISTIC";
  text: string;
  places: GroundedPlace[];
  note?: string;
};

const KIND_TEXT: Record<FinderKind, string> = {
  parts: "electronics parts stores or repair shops",
  repair_cafe: "community repair cafés or repair shops",
  pro: "licensed repair technicians or electricians",
  ewaste: "certified e-waste recycling drop-off points",
};

/**
 * Google Maps grounding through Firebase AI Logic first. If that call fails (for example no
 * grounding quota), real places come from OpenStreetMap instead, labelled as non-AI.
 */
export async function findLocalHelp(fb: Fb, o: FinderOpts): Promise<FinderResult> {
  const t0 = performance.now();
  const { payload } = finderPayload(o);
  const model = rcValue("cloud_model_deep");
  const prompt = `List 3-5 nearby ${KIND_TEXT[o.kind]} for: ${payload.query}. Location: ${payload.location ?? "near the given coordinates"}. One line each, plain English.`;
  let groundingError = "Google Maps grounding is paused after a quota error.";
  if (!groundingPaused("finder", t0)) try {
    const res = await cloudModel(fb, {
      model,
      tools: [{ googleMaps: {} }],
      ...(payload.coordinates ? { toolConfig: { retrievalConfig: { latLng: payload.coordinates } } } : {}),
    }).generateContent(prompt);
    const places = (res.response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [])
      .flatMap((c) => (c.maps?.uri ? [{ title: c.maps.title ?? "Google Maps place", uri: c.maps.uri }] : []));
    logOk({ feature: "finder", route: "cloud_maps_grounding", model, bytesSent: bytes(prompt), t0, schemaValid: null,
      reason: `Google Maps grounding; ${places.length} place sources returned.` }, res);
    return { provider: "google_maps_grounding", source: sourceFromSdk(res.response.inferenceSource), text: res.response.text(), places };
  } catch (e) {
    noteGroundingError(e);
    groundingError = friendlyError(e);
    logNoModel({ feature: "finder", route: "cloud_maps_grounding_failed", t0, bytesSent: 0, reason: `Maps grounding failed: ${groundingError}` });
  }

  const t1 = performance.now();
  const at = payload.coordinates ?? (payload.location ? await geocode(payload.location) : null);
  if (!at) throw new Error(`${groundingError} OpenStreetMap could not find "${payload.location}". Try a bigger nearby town.`);
  const places: OsmPlace[] = await osmNearby(o.kind, at);
  logNoModel({ feature: "finder", route: "openstreetmap", t0: t1, bytesSent: bytes(at),
    reason: `No model: ${places.length} places from OpenStreetMap (Overpass) within 8 km.` }, bytes(at));
  return {
    provider: "openstreetmap",
    source: "DETERMINISTIC",
    text: places.length ? "" : "OpenStreetMap has no matching places within 8 km of that location.",
    places,
    note: `${groundingError} Showing OpenStreetMap data instead (not AI).`,
  };
}

// ---------------------------------------------------------------- F13 manual deep dive

export type ManualOpts = { deviceLabel: string; faultSummary: string; pdfBase64?: string; pdfBytes?: number; manualText?: string };

/** What leaves the device. Text is scrubbed; a PDF cannot be scrubbed and is sent as-is. */
export function manualPayload(o: ManualOpts) {
  const { value, findings } = scrubDeep({
    device: o.deviceLabel,
    issue: o.faultSummary,
    manualText: o.manualText ? o.manualText.slice(0, 24000) : null,
  });
  const v = value as { device: string; issue: string; manualText: string | null };
  return {
    payload: { ...v, pdf: o.pdfBase64 ? `PDF file sent as-is, not scrubbed (${o.pdfBytes ?? 0} bytes)` : null },
    findings,
  };
}

export type ManualExtractResult = ManualExtract;

export async function extractManualTroubleshooting(fb: Fb, o: ManualOpts): Promise<ManualExtractResult | null> {
  const t0 = performance.now();
  const { payload } = manualPayload(o);
  const p = payload;
  const model = rcValue("cloud_model_deep");
  const prompt = `Extract the troubleshooting information from this service manual for ${p.device} (issue: ${p.issue}).
Reply ONLY with JSON matching the schema: summary (2-3 sentences), errorCodes, parts (names or part numbers), checks (short diagnostic steps). Use only facts in the manual.${p.manualText ? `\n\nManual text:\n${p.manualText}` : ""}`;
  const parts: Array<string | Part> = [prompt];
  if (o.pdfBase64) parts.push({ type: "inlineData", inlineData: { data: o.pdfBase64, mimeType: "application/pdf" } });
  const m = cloudModel(fb, { model, generationConfig: { responseMimeType: "application/json", responseJsonSchema: manualJsonSchema(), temperature: 0.2 } });

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await m.generateContent(parts);
    let ok: ManualExtract | null = null;
    try { const r = ManualExtract.safeParse(JSON.parse(res.response.text())); if (r.success) ok = r.data; } catch { /* invalid JSON */ }
    logOk({ feature: "manual", route: o.pdfBase64 ? "cloud_pdf" : "cloud_text", model, t0, schemaValid: ok !== null,
      bytesSent: bytes(prompt) + (o.pdfBytes ?? 0), reason: `Manual extraction, attempt ${attempt + 1}.` }, res);
    if (ok) return ok;
  }
  return null; // caller shows the deterministic fallback
}

// ---------------------------------------------------------------- F7 pack compiler

export type PackOpts = { category: DeviceType; brand: string; model: string; sourceUrl?: string };

export function packPayload(o: PackOpts) {
  return scrubDeep({ category: o.category, brand: o.brand, model: o.model, ...(o.sourceUrl ? { pageToRead: o.sourceUrl } : {}) });
}

/** https only, no credentials or local hosts: the model fetches this page from Google's servers. */
export function validSourceUrl(u: string): string | null {
  try {
    const url = new URL(u.trim());
    if (url.protocol !== "https:" || url.username || url.password || /^(localhost|127\.|10\.|192\.168\.)/.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const PACK_PROMPT = (c: { category: string; brand: string; model: string }) =>
  `Build an offline repair pack for a ${c.category}: ${c.brand} ${c.model}. Reply ONLY with JSON matching the schema.
Rules: packId "${c.category}-${`${c.brand}-${c.model}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}", version 1, device.category "${c.category}".
Use official error codes and LED meanings for this model where known. 4-8 faults with snake_case ids and priors summing to 1.
3-8 yes/no style checks with likelihoods[faultId][result] for every fault. Only low-risk user-serviceable procedures
(no opening mains-powered housings, power supplies, gas, refrigerant or microwave internals); set each procedure's hazardClass honestly.
Every procedure must reference a faultId from faults. Leave sources empty; reviewStatus "generated_unreviewed".
disclaimer: one sentence that this pack was generated by AI and has not been checked by a person.`;

export type CompileResult = { pack: RepairPack | null; summary: string; sources: GroundedPlace[]; grounded: boolean };

/**
 * Google Search grounding first, so sources are real pages. If grounding fails, the pack is built from
 * the model alone with the same schema and is marked "needs_sources". Either way the safety gate
 * removes procedures it locks before the pack is saved.
 */
export async function compileRepairPack(fb: Fb, o: PackOpts): Promise<CompileResult> {
  const t0 = performance.now();
  const c = packPayload(o).value as Omit<PackOpts, "sourceUrl">;
  const model = rcValue("cloud_model_deep");
  const prompt = PACK_PROMPT(c);
  const schema = repairPackJsonSchema();

  let sources: GroundedPlace[] = [];
  let notes = "";
  let grounded = false;
  // Grounding tools cannot be combined with a response schema, so a first pass gathers sourced notes.
  const ask = `Find official troubleshooting, error codes, LED meanings and common low-risk fixes for the ${c.category} ${c.brand} ${c.model}. Summarise as compact notes.`;
  if (o.sourceUrl) {
    // URL context (works on the free tier): the model reads the page the user chose.
    try {
      const g = await cloudModel(fb, { model, tools: [{ urlContext: {} }] }).generateContent(`${ask} Use only this page: ${o.sourceUrl}`);
      const meta = g.response.candidates?.[0]?.urlContextMetadata?.urlMetadata ?? [];
      sources = meta.flatMap((u) => (u.retrievedUrl && u.urlRetrievalStatus === "URL_RETRIEVAL_STATUS_SUCCESS" ? [{ title: u.retrievedUrl, uri: u.retrievedUrl }] : []));
      if (sources.length) { notes = g.response.text(); grounded = true; }
      logOk({ feature: "packCompile", route: "cloud_url_context", model, t0, schemaValid: null, bytesSent: bytes(ask) + o.sourceUrl.length,
        reason: sources.length ? `URL context read ${sources.length} page(s).` : `URL context could not read the page (${meta.map((u) => u.urlRetrievalStatus).join(", ") || "no metadata"}).` }, g);
    } catch (e) {
      logNoModel({ feature: "packCompile", route: "cloud_url_context_failed", t0, bytesSent: 0, reason: `URL context failed: ${friendlyError(e)}` });
    }
  } else if (!groundingPaused("packCompile", t0)) try {
    const g = await cloudModel(fb, { model, tools: [{ googleSearch: {} }] }).generateContent(ask);
    sources = (g.response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [])
      .flatMap((x) => (x.web?.uri ? [{ title: x.web.title ?? x.web.uri, uri: x.web.uri }] : []));
    notes = g.response.text();
    grounded = true;
    logOk({ feature: "packCompile", route: "cloud_search_grounding", model, t0, schemaValid: null, bytesSent: bytes(c),
      reason: `Google Search grounding; ${sources.length} web sources.` }, g);
  } catch (e) {
    noteGroundingError(e);
    logNoModel({ feature: "packCompile", route: "cloud_search_grounding_failed", t0, bytesSent: 0, reason: `Search grounding failed: ${friendlyError(e)}` });
  }

  const m = cloudModel(fb, { model, generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, temperature: 0.3 } });
  const full = notes ? `${prompt}\n\nSourced notes:\n${notes.slice(0, 12000)}` : prompt;
  let lastErr = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = performance.now();
    const res = await m.generateContent(full);
    let raw: unknown = null;
    try { raw = JSON.parse(res.response.text()); } catch { lastErr = "not JSON"; }
    const gated = raw ? gateCompiledPack(raw, { sources: sources.map((s) => ({ title: s.title, url: s.uri })), extraLocked: lockedClasses() }) : null;
    logOk({ feature: "packCompile", route: grounded ? "cloud_schema_from_grounded_notes" : "cloud_schema_ungrounded", model, t0: t,
      schemaValid: gated?.ok ?? false, bytesSent: bytes(full), reason: `Pack JSON, attempt ${attempt + 1}.` }, res);
    if (gated?.ok) {
      const p = gated.pack;
      const dropped = gated.dropped.length ? ` Removed ${gated.dropped.length} procedure(s) the safety gate locks.` : "";
      return {
        pack: p,
        grounded,
        sources,
        summary: `Saved offline pack "${p.packId}": ${p.faultModel.faults.length} faults, ${p.faultModel.checks.length} checks, ${p.errorCodes.length} error codes, ${p.procedures.length} procedures.${dropped} ${grounded ? (o.sourceUrl ? "Built from the page you gave." : "Built from Google Search sources.") : o.sourceUrl ? "The page could not be read, so it is built from the model alone and marked as needing sources." : "Search grounding was unavailable, so it is built from the model alone and marked as needing sources. Add a manual or support page URL to source it."} Not checked by a person.`,
      };
    }
    if (gated && !gated.ok) lastErr = gated.error;
  }
  return { pack: null, grounded, sources, summary: `The model's pack did not pass the schema twice (${lastErr}). Nothing was saved.` };
}

// ---------------------------------------------------------------- F14 voice coach

export type CoachContext = { stepText: string; faultLabel: string; symptomSummary: string; category: DeviceType };

export function coachPayload(c: CoachContext) {
  return scrubDeep({ step: c.stepText, fault: c.faultLabel, symptom: c.symptomSummary, yourQuestion: "(each spoken question, transcribed and scrubbed)" });
}

const COACH_RULES = `You are MendOS, a calm, concise home-repair voice coach. Answer in at most 3 short spoken sentences, plain English, no markdown.
Never suggest opening mains-powered housings, power supplies, capacitors, gas, refrigerant or microwave internals; say to call a professional instead.`;

export type VoiceCoachHandle = { stop: () => Promise<void> };

/** Gemini Live API audio session. Fails in browsers while App Check is enforced (firebase-js-sdk#10018). */
export async function startVoiceCoach(fb: Fb, c: CoachContext): Promise<VoiceCoachHandle> {
  const t0 = performance.now();
  const clean = coachPayload(c).value as Record<string, string>;
  const live = getLiveGenerativeModel(fb.ai, {
    model: rcValue("live_model"),
    generationConfig: { responseModalities: [ResponseModality.AUDIO] },
    systemInstruction: `${COACH_RULES}\nDiagnosis: ${clean.fault} (${clean.symptom}). Current step: ${clean.step}.`,
  });
  let session: LiveSession;
  try {
    session = await live.connect();
  } catch (e) {
    logNoModel({ feature: "voice", route: "cloud_live_failed", t0, bytesSent: 0, reason: `Live API handshake failed: ${(e as Error).message.slice(0, 120)}` });
    throw e;
  }
  const controller: AudioConversationController = await startAudioConversation(session);
  record({
    ts: new Date().toISOString(), feature: "voice", route: "cloud_live", requestedMode: "ONLY_IN_CLOUD", inferenceSource: "IN_CLOUD",
    model: rcValue("live_model"), reason: "Live API session opened (audio streams to the cloud).", bytesKept: 0, bytesSent: bytes(clean),
    latencyMs: Math.round(performance.now() - t0), schemaValid: null, uncertainty: null, platform: "web",
  });
  return { stop: async () => { await controller.stop(); await session.close(); } };
}

/**
 * One turn of the hands-free coach: a transcribed question in, a short spoken answer out.
 * The safety gate runs on the question first; locked topics get a fixed answer and no model call.
 */
export async function askCoach(fb: Fb, c: CoachContext, question: string): Promise<{ text: string; source: "ON_DEVICE" | "IN_CLOUD" | "DETERMINISTIC" }> {
  const t0 = performance.now();
  const gate = evaluate({ intent: { category: c.category, goal: question, action: question }, texts: [question], extraLocked: lockedClasses() });
  if (gate.locked) {
    logNoModel({ feature: "voice", route: "safety_gate", t0, bytesSent: 0, reason: `Question locked by rule (${gate.hazardClass}); no model call.` });
    return { source: "DETERMINISTIC", text: `Please stop here. ${gate.reason} Call a qualified technician.` };
  }
  const clean = coachPayload(c).value as Record<string, string>;
  const q = scrub(question).text;
  const prompt = `${COACH_RULES}\nDiagnosis: ${clean.fault} (${clean.symptom}). Current step: ${clean.step}.\nUser asks: ${q}`;
  const model = getGenerativeModel(fb.ai, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    inCloudParams: { model: rcValue("cloud_model_fast"), generationConfig: { temperature: 0.4, maxOutputTokens: 200 } },
  });
  const res = await model.generateContent(prompt);
  const source = sourceFromSdk(res.response.inferenceSource);
  record({
    ts: new Date().toISOString(), feature: "voice", route: "hybrid_turn", requestedMode: "PREFER_ON_DEVICE", inferenceSource: source,
    model: source === "IN_CLOUD" ? rcValue("cloud_model_fast") : "gemini-nano (Chrome)", reason: "Voice coach turn (speech recognised by the browser).",
    bytesKept: 0, bytesSent: source === "IN_CLOUD" ? bytes(prompt) : 0, latencyMs: Math.round(performance.now() - t0),
    schemaValid: null, uncertainty: null, platform: "web",
  });
  return { source, text: res.response.text().replace(/[*#_`]/g, "").trim() };
}
