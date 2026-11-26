import type { Check, FaultModel } from "../schemas/faultModel";

export type Posterior = Record<string, number>;
export type Observation = { checkId: string; result: string };

const EPS = 1e-6;

export function prior(model: FaultModel): Posterior {
  const total = model.faults.reduce((s, f) => s + f.prior, 0);
  return Object.fromEntries(model.faults.map((f) => [f.id, f.prior / total]));
}

function likelihood(check: Check, faultId: string, result: string): number {
  const row = check.likelihoods[faultId];
  if (!row) return 1 / check.results.length;
  return Math.max(row[result] ?? 0, EPS); // never fully zero: users make mistakes
}

/** Bayes update. */
export function update(model: FaultModel, post: Posterior, obs: Observation): Posterior {
  const check = model.checks.find((c) => c.id === obs.checkId);
  if (!check) throw new Error(`unknown check ${obs.checkId}`);
  if (!check.results.includes(obs.result)) throw new Error(`unknown result ${obs.result} for ${obs.checkId}`);
  const next: Posterior = {};
  let z = 0;
  for (const [f, p] of Object.entries(post)) {
    next[f] = p * likelihood(check, f, obs.result);
    z += next[f]!;
  }
  for (const f of Object.keys(next)) next[f] = next[f]! / z;
  return next;
}

export function posteriorAfter(model: FaultModel, observations: Observation[]): Posterior {
  return observations.reduce((p, o) => update(model, p, o), prior(model));
}

export function entropy(p: Posterior): number {
  return -Object.values(p).reduce((s, x) => (x > 0 ? s + x * Math.log2(x) : s), 0);
}

/** Expected reduction in entropy from running a check. */
export function expectedInfoGain(model: FaultModel, post: Posterior, check: Check): number {
  const h = entropy(post);
  let expected = 0;
  for (const r of check.results) {
    const pr = Object.entries(post).reduce((s, [f, p]) => s + p * likelihood(check, f, r), 0);
    if (pr < EPS) continue;
    expected += pr * entropy(update(model, post, { checkId: check.id, result: r }));
  }
  return h - expected;
}

export type Ranked = { check: Check; gain: number; score: number };

export type NbcOptions = { riskPenaltySec?: number; minGain?: number };

/** Rank remaining checks by information gain per (effort + risk penalty). */
export function rankChecks(model: FaultModel, observations: Observation[], opts: NbcOptions = {}): Ranked[] {
  const { riskPenaltySec = 120, minGain = 0.02 } = opts;
  const done = new Set(observations.map((o) => o.checkId));
  const post = posteriorAfter(model, observations);
  return model.checks
    .filter((c) => !done.has(c.id))
    .map((check) => {
      const gain = expectedInfoGain(model, post, check);
      return { check, gain, score: gain / (check.effortSec + 10 + check.risk * riskPenaltySec) };
    })
    .filter((r) => r.gain >= minGain)
    .sort((a, b) => b.score - a.score);
}

export type NbcState =
  | { status: "commit"; faultId: string; probability: number; posterior: Posterior }
  | { status: "ask"; next: Ranked; remaining: Array<{ faultId: string; probability: number }>; posterior: Posterior }
  | { status: "exhausted"; posterior: Posterior; remaining: Array<{ faultId: string; probability: number }> };

/** Stop-and-commit rule: commit when the top fault reaches the threshold or no check helps. */
export function nextStep(model: FaultModel, observations: Observation[], commitThreshold = 0.75, opts?: NbcOptions): NbcState {
  const posterior = posteriorAfter(model, observations);
  const sorted = Object.entries(posterior)
    .sort((a, b) => b[1] - a[1])
    .map(([faultId, probability]) => ({ faultId, probability }));
  const top = sorted[0]!;
  if (top.probability >= commitThreshold) return { status: "commit", ...top, posterior };
  const remaining = sorted.filter((s) => s.probability >= 0.02);
  const ranked = rankChecks(model, observations, opts);
  if (!ranked.length) return { status: "exhausted", posterior, remaining };
  return { status: "ask", next: ranked[0]!, remaining, posterior };
}
