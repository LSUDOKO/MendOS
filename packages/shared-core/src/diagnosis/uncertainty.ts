import type { DiagnosisCard } from "../schemas/diagnosis";

export type SampleSet = {
  /** One entry per sample; null when the sample failed schema validation. */
  samples: Array<DiagnosisCard | null>;
  /** Top fault from the next-best-check posterior, if any. */
  posteriorTop?: string;
};

export type Uncertainty = {
  score: number; // 0 = all samples agree, 1 = maximal disagreement
  topEntropy: number; // normalised entropy of the top-hypothesis votes
  validRate: number;
  agreesWithPosterior: boolean | null;
  majority: string | null;
};

/** R2: black-box uncertainty from repeated on-device samples. */
export function measureUncertainty({ samples, posteriorTop }: SampleSet): Uncertainty {
  const valid = samples.filter((s): s is DiagnosisCard => s !== null);
  const validRate = samples.length ? valid.length / samples.length : 0;
  if (!valid.length) return { score: 1, topEntropy: 1, validRate, agreesWithPosterior: null, majority: null };

  const votes = new Map<string, number>();
  for (const s of valid) {
    const top = [...s.hypotheses].sort((a, b) => b.probability - a.probability)[0]!.faultId;
    votes.set(top, (votes.get(top) ?? 0) + 1);
  }
  const n = valid.length;
  let h = 0;
  for (const c of votes.values()) h -= (c / n) * Math.log2(c / n);
  const topEntropy = n > 1 ? h / Math.log2(n) : 0;
  const majority = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const agreesWithPosterior = posteriorTop === undefined ? null : posteriorTop === majority;

  // Weighted blend; invalid samples and posterior disagreement both add doubt.
  const score = Math.min(1, 0.6 * topEntropy + 0.25 * (1 - validRate) + (agreesWithPosterior === false ? 0.25 : 0));
  return { score: +score.toFixed(3), topEntropy: +topEntropy.toFixed(3), validRate, agreesWithPosterior, majority };
}

export type Escalation = "deliver" | "ask_more" | "escalate_cloud" | "defer_to_pro";

export function escalationFor(
  u: Uncertainty,
  opts: { threshold: number; online: boolean; consent: boolean; alreadyAskedMore: boolean },
): Escalation {
  if (u.score < opts.threshold / 2) return "deliver";
  if (u.score < opts.threshold && !opts.alreadyAskedMore) return "ask_more";
  if (u.score < opts.threshold) return "deliver";
  return opts.online && opts.consent ? "escalate_cloud" : "defer_to_pro";
}
