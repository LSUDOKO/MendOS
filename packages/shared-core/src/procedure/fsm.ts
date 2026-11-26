import type { Procedure, ProcedureStep } from "../schemas/repairPack";

export type StepStatus = "locked" | "ready" | "waiting" | "needs_verify" | "done";

export type FsmState = {
  procedureId: string;
  done: Record<string, number>; // stepId → completed at (ms)
  pendingVerify: string | null;
  confirmationsAccepted: boolean;
};

export function start(proc: Procedure, confirmationsRequired: boolean): FsmState {
  return { procedureId: proc.id, done: {}, pendingVerify: null, confirmationsAccepted: !confirmationsRequired };
}

const lastDoneAt = (state: FsmState, step: ProcedureStep) =>
  Math.max(0, ...step.requires.map((r) => state.done[r] ?? 0));

export function status(_proc: Procedure, state: FsmState, step: ProcedureStep, now: number): StepStatus {
  if (state.done[step.id] !== undefined) return "done";
  if (state.pendingVerify === step.id) return "needs_verify";
  if (!state.confirmationsAccepted) return "locked";
  if (!step.requires.every((r) => state.done[r] !== undefined)) return "locked";
  if (step.waitSec && now - lastDoneAt(state, step) < step.waitSec * 1000) return "waiting";
  return "ready";
}

export function secondsLeft(state: FsmState, step: ProcedureStep, now: number): number {
  if (!step.waitSec) return 0;
  return Math.max(0, Math.ceil((step.waitSec * 1000 - (now - lastDoneAt(state, step))) / 1000));
}

export type Transition =
  | { type: "accept_confirmations" }
  | { type: "complete"; stepId: string }
  | { type: "verify_result"; stepId: string; matches: boolean; userOverride?: boolean };

export type TransitionResult = { state: FsmState; error?: string; ask?: string };

/** R5: guarded transitions; photo verification only for steps flagged `verify`. */
export function transition(proc: Procedure, state: FsmState, t: Transition, now: number): TransitionResult {
  if (t.type === "accept_confirmations") return { state: { ...state, confirmationsAccepted: true } };

  const step = proc.steps.find((s) => s.id === (t as { stepId: string }).stepId);
  if (!step) return { state, error: "Unknown step." };

  if (t.type === "complete") {
    const s = status(proc, state, step, now);
    if (s === "locked") return { state, error: "Finish the earlier steps first." };
    if (s === "waiting") return { state, error: `Wait ${secondsLeft(state, step, now)} more seconds.` };
    if (s === "done") return { state };
    if (step.verify !== "none") return { state: { ...state, pendingVerify: step.id } };
    return { state: { ...state, done: { ...state.done, [step.id]: now } } };
  }

  // verify_result
  if (state.pendingVerify !== step.id) return { state, error: "This step is not waiting for a check." };
  if (t.matches || t.userOverride) {
    return { state: { ...state, pendingVerify: null, done: { ...state.done, [step.id]: now } } };
  }
  // Perception and task model disagree: ask the user rather than asserting an error.
  return {
    state,
    ask: `It doesn't look like "${step.expect ?? "the expected state"}" yet. Is that right?`,
  };
}

export function isComplete(proc: Procedure, state: FsmState): boolean {
  return proc.steps.every((s) => state.done[s.id] !== undefined);
}
