import type { FaultModel } from "../schemas/faultModel";
import { nextStep, rankChecks, type NbcState, type Observation } from "./nextBestCheck";

/** R4: classic bottom-up network triage order. */
export const NETWORK_PHASES = ["power", "link", "wan", "ip", "dns", "wifi"] as const;
export type NetworkPhase = (typeof NETWORK_PHASES)[number];

export const PHASE_LABELS: Record<NetworkPhase, string> = {
  power: "Power",
  link: "Cable / link",
  wan: "Internet (WAN / ISP)",
  ip: "IP address (DHCP)",
  dns: "Name lookup (DNS)",
  wifi: "Wi-Fi radio",
};

/** A phase is cleared when one of its checks returned a clean result, or all its checks are done. */
export function phaseStatus(model: FaultModel, observations: Observation[]) {
  const byId = new Map(observations.map((o) => [o.checkId, o.result]));
  return NETWORK_PHASES.map((phase) => {
    const checks = model.checks.filter((c) => c.phase === phase);
    const cleared =
      checks.length === 0 ||
      checks.some((c) => c.clean?.includes(byId.get(c.id) ?? "")) ||
      checks.every((c) => byId.has(c.id));
    const faulty = checks.some((c) => byId.has(c.id) && !c.clean?.includes(byId.get(c.id)!));
    return { phase, cleared, faulty, total: checks.length };
  });
}

export function currentPhase(model: FaultModel, observations: Observation[]): NetworkPhase | null {
  return phaseStatus(model, observations).find((p) => !p.cleared)?.phase ?? null;
}

/**
 * Phase-gated next step: evidence is gathered layer by layer; we only commit when the
 * posterior passes the threshold (stop-and-commit), never while skipping a dirty layer.
 */
export function nextNetworkStep(model: FaultModel, observations: Observation[], commitThreshold = 0.75): NbcState & { phase: NetworkPhase | null } {
  const state = nextStep(model, observations, commitThreshold);
  const phase = currentPhase(model, observations);
  if (state.status !== "ask" || !phase) return { ...state, phase };
  const inPhase = rankChecks(model, observations, { minGain: 0 }).filter((r) => r.check.phase === phase);
  return inPhase.length ? { ...state, next: inPhase[0]!, phase } : { ...state, phase };
}
