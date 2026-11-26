import type { InferenceSourceLabel } from "@mendos/shared-core";

const LABEL: Record<InferenceSourceLabel, string> = {
  ON_DEVICE: "ON-DEVICE · Gemini Nano",
  IN_CLOUD: "CLOUD · Gemini",
  OFFLINE_PACK: "OFFLINE PACK",
  DETERMINISTIC: "RULES (no AI)",
};

export function Badge({ source }: { source: InferenceSourceLabel }) {
  return <span className={`badge ${source}`}>{LABEL[source]}</span>;
}
