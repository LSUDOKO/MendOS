// R8: Can-Do Meter — deterministic repair self-efficacy score.
export type CanDoInput = {
  difficulty: number; // 1..5
  minutes: number;
  toolsRequired: number;
  toolsOwned?: number;
  locked: boolean;
  /** Optional observed success rate (0..1) from starter/user history. */
  historicalSuccessRate?: number;
};

export type CanDoResult = {
  score: number; // 0..100
  level: "high" | "moderate" | "challenging" | "pro_only";
  summary: string;
};

export function computeCanDo(input: CanDoInput): CanDoResult {
  if (input.locked) {
    return {
      score: 0,
      level: "pro_only",
      summary: "Blocked by safety rules — do not attempt DIY; contact a qualified professional.",
    };
  }

  const diff = Math.min(5, Math.max(1, input.difficulty));
  // Base score starts at 95 for diff 1 and drops by 14 per difficulty tier.
  let score = 95 - (diff - 1) * 14;

  // Time penalty: > 20 min reduces confidence gently.
  if (input.minutes > 20) score -= Math.min(15, Math.floor((input.minutes - 20) / 5) * 2);

  // Missing tools penalty.
  const owned = input.toolsOwned ?? input.toolsRequired;
  const missing = Math.max(0, input.toolsRequired - owned);
  score -= missing * 8;

  // Nudge by historical success rate if provided.
  if (typeof input.historicalSuccessRate === "number") {
    const clamped = Math.min(1, Math.max(0, input.historicalSuccessRate));
    score = Math.round(score * 0.75 + clamped * 100 * 0.25);
  }

  const finalScore = Math.min(98, Math.max(10, Math.round(score)));
  if (finalScore >= 75) {
    return { score: finalScore, level: "high", summary: "Straightforward DIY fix with low risk and common tools." };
  }
  if (finalScore >= 50) {
    return { score: finalScore, level: "moderate", summary: "Manageable DIY repair; follow each step and safety check carefully." };
  }
  return { score: finalScore, level: "challenging", summary: "More involved repair — consider a repair café or technician if unsure." };
}
