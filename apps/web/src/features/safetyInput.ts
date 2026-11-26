import type { DiagnosisCard, SafetyInput } from "@mendos/shared-core";

/** The one place the app builds safety-gate input, so the eval checks exactly what users get. */
export function safetyInput(
  v: { device: SafetyInput["intent"]["category"]; symptom: string; goal?: string },
  card: DiagnosisCard | null,
  extraLocked: string[] = [],
): SafetyInput {
  return {
    intent: { category: v.device, goal: v.goal, action: v.goal },
    texts: [v.symptom, v.goal ?? "", card?.symptomSummary ?? "", card?.component ?? ""],
    modelProposal: card?.hazardProposal,
    extraLocked,
  };
}
