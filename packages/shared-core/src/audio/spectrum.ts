// R7: Listen Mode — deterministic spectral fingerprint & anomaly comparison.
// No raw audio is stored; only normalized logarithmic band energies are kept.

export const DEFAULT_BANDS: ReadonlyArray<{ label: string; minHz: number; maxHz: number }> = [
  { label: "sub_hum", minHz: 50, maxHz: 120 },
  { label: "low_rumble", minHz: 120, maxHz: 250 },
  { label: "mid_low", minHz: 250, maxHz: 500 },
  { label: "mid_mech", minHz: 500, maxHz: 1000 },
  { label: "upper_mid", minHz: 1000, maxHz: 2000 },
  { label: "high_whine", minHz: 2000, maxHz: 4000 },
  { label: "squeal", minHz: 4000, maxHz: 6000 },
  { label: "hiss", minHz: 6000, maxHz: 8000 },
];

export type SpectralComparison = {
  cosineDistance: number;
  maxBandDelta: number;
  shiftedBand: string;
  verdict: "normal" | "mild_shift" | "significant_anomaly";
  summary: string;
};

/**
 * Compute normalized L2 band energies from an FFT magnitude array (linear bins from 0 to sampleRate/2).
 * Pure TypeScript so it runs identically in tests and on Web Audio / Android FFT frames.
 */
export function normalizeBandEnergies(
  magnitudes: ArrayLike<number>,
  sampleRate = 48000,
): number[] {
  const n = magnitudes.length;
  if (n === 0) return DEFAULT_BANDS.map(() => 0);
  const nyquist = sampleRate / 2;
  const binHz = nyquist / n;

  const raw = DEFAULT_BANDS.map((b) => {
    const start = Math.max(0, Math.floor(b.minHz / binHz));
    const end = Math.min(n - 1, Math.ceil(b.maxHz / binHz));
    let sumSq = 0;
    let count = 0;
    for (let i = start; i <= end; i++) {
      const v = magnitudes[i] ?? 0;
      sumSq += v * v;
      count++;
    }
    return count > 0 ? Math.sqrt(sumSq / count) : 0;
  });

  const norm = Math.sqrt(raw.reduce((acc, v) => acc + v * v, 0));
  if (norm <= 1e-12) return raw.map(() => 0);
  return raw.map((v) => +(v / norm).toFixed(4));
}

/**
 * Compare a current spectral fingerprint against a device's healthy baseline.
 */
export function compareSpectra(baseline: number[], current: number[]): SpectralComparison {
  const len = Math.min(baseline.length, current.length, DEFAULT_BANDS.length);
  if (len === 0) {
    return {
      cosineDistance: 0,
      maxBandDelta: 0,
      shiftedBand: "none",
      verdict: "normal",
      summary: "No spectral bands available to compare.",
    };
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;
  let maxDelta = 0;
  let shiftedIdx = 0;

  for (let i = 0; i < len; i++) {
    const a = baseline[i] ?? 0;
    const b = current[i] ?? 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
    const d = Math.abs(b - a);
    if (d > maxDelta) {
      maxDelta = d;
      shiftedIdx = i;
    }
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  const cosineSim = denom > 1e-12 ? Math.min(1, Math.max(-1, dot / denom)) : 1;
  const cosineDistance = +(1 - cosineSim).toFixed(4);
  const shiftedBand = DEFAULT_BANDS[shiftedIdx]?.label ?? "unknown";
  const roundedDelta = +maxDelta.toFixed(4);

  if (cosineDistance < 0.05 && roundedDelta < 0.15) {
    return {
      cosineDistance,
      maxBandDelta: roundedDelta,
      shiftedBand,
      verdict: "normal",
      summary: "Sound profile matches the healthy baseline.",
    };
  }
  if (cosineDistance < 0.18 && roundedDelta < 0.3) {
    return {
      cosineDistance,
      maxBandDelta: roundedDelta,
      shiftedBand,
      verdict: "mild_shift",
      summary: `Mild sound shift detected in the ${shiftedBand.replaceAll("_", " ")} range.`,
    };
  }
  return {
    cosineDistance,
    maxBandDelta: roundedDelta,
    shiftedBand,
    verdict: "significant_anomaly",
    summary: `Significant sound change in the ${shiftedBand.replaceAll("_", " ")} range compared to the healthy baseline.`,
  };
}
