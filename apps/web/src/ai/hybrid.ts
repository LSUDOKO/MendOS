import { getGenerativeModel, InferenceMode, type GenerativeModel } from "firebase/ai";
import { diagnosisJsonSchema, type HybridMode, type OnDeviceStatus } from "@mendos/shared-core";
import type { Fb } from "../firebase/init";
import { rcValue } from "../firebase/init";

const MODE: Record<HybridMode, InferenceMode> = {
  ONLY_ON_DEVICE: InferenceMode.ONLY_ON_DEVICE,
  PREFER_ON_DEVICE: InferenceMode.PREFER_ON_DEVICE,
  PREFER_IN_CLOUD: InferenceMode.PREFER_IN_CLOUD,
  ONLY_IN_CLOUD: InferenceMode.ONLY_IN_CLOUD,
};

// Model config is fixed for an instance's lifetime, so keep one instance per mode + cloud model.
const cache = new Map<string, GenerativeModel>();

export function hybridModel(fb: Fb, mode: HybridMode): GenerativeModel {
  const cloudModel = rcValue("cloud_model_fast");
  const key = `${mode}:${cloudModel}`;
  let m = cache.get(key);
  if (!m) {
    const schema = diagnosisJsonSchema();
    m = getGenerativeModel(fb.ai, {
      mode: MODE[mode],
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
          expectedOutputs: [{ type: "text", languages: ["en"] }],
        },
        promptOptions: { responseConstraint: schema },
      },
      inCloudParams: {
        model: cloudModel,
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, temperature: 0.4 },
      },
    });
    cache.set(key, m);
  }
  return m;
}

type LanguageModelGlobal = { availability: (o?: unknown) => Promise<OnDeviceStatus> };

/** Chrome's Prompt API status, read directly so the router can decide before any call. */
export async function onDeviceStatus(): Promise<OnDeviceStatus> {
  const lm = (globalThis as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
  if (!lm) return "unavailable";
  try {
    return await lm.availability({
      expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    });
  } catch {
    return "unavailable";
  }
}

/** Must run from a user gesture: starts the Gemini Nano download if needed. */
export async function startDeviceModel(fb: Fb, onProgress: (p: number) => void) {
  await hybridModel(fb, "PREFER_ON_DEVICE").initializeDeviceModel(onProgress);
}
