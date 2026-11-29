import type { InferenceSourceLabel } from "@mendos/shared-core";
import { Cloud, Cpu, Package, Scale } from "lucide-react";

const LABEL: Record<InferenceSourceLabel, string> = {
  ON_DEVICE: "ON-DEVICE · Gemini Nano",
  IN_CLOUD: "CLOUD · Gemini",
  OFFLINE_PACK: "OFFLINE PACK",
  DETERMINISTIC: "RULES (no AI)",
};
const ICON = { ON_DEVICE: Cpu, IN_CLOUD: Cloud, OFFLINE_PACK: Package, DETERMINISTIC: Scale };

export function Badge({ source }: { source: InferenceSourceLabel }) {
  const I = ICON[source];
  return <span className={`badge ${source}`}><I size={14} strokeWidth={2} aria-hidden />{LABEL[source]}</span>;
}
