export type Cadence = "OFF" | "SOLID" | "SLOW_BLINK" | "FAST_BLINK" | "DOUBLE_BLINK" | "IRREGULAR";

export type TapInput = {
  /** Tap timestamps in ms (any origin), in order. */
  taps: number[];
  /** How long the "solid" button was held, in ms. */
  heldMs?: number;
};

export type CadenceResult = { cadence: Cadence; hz?: number; taps: number };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const cv = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return sd / mean;
};

// Human tapping tops out near 4-5 Hz, so "fast" starts lower than the LED's real rate.
export const FAST_HZ = 2.2;
export const SLOW_MAX_HZ = 1.7;

/** Deterministic tap-interval classifier for LED blink patterns (F2). */
export function classifyCadence({ taps, heldMs = 0 }: TapInput): CadenceResult {
  if (heldMs >= 1500) return { cadence: "SOLID", taps: taps.length };
  if (taps.length === 0) return { cadence: "OFF", taps: 0 };
  if (taps.length < 3) return { cadence: "IRREGULAR", taps: taps.length };

  const iv = taps.slice(1).map((t, i) => t - taps[i]!).filter((d) => d > 40); // drop double-registered taps
  if (iv.length < 2) return { cadence: "IRREGULAR", taps: taps.length };

  // Double blink: alternating short/long gaps, long ≥ 2.2× short.
  if (iv.length >= 3) {
    const short = iv.filter((_, i) => i % 2 === 0);
    const long = iv.filter((_, i) => i % 2 === 1);
    const [a, b] = [median(short), median(long)];
    const [lo, hi] = a < b ? [short, long] : [long, short];
    if (Math.max(a, b) >= 2.2 * Math.min(a, b) && cv(lo) < 0.35 && cv(hi) < 0.35) {
      return { cadence: "DOUBLE_BLINK", hz: +(1000 / (a + b)).toFixed(2), taps: taps.length };
    }
  }

  if (cv(iv) > 0.35) return { cadence: "IRREGULAR", taps: taps.length };
  const hz = +(1000 / median(iv)).toFixed(2);
  if (hz >= FAST_HZ) return { cadence: "FAST_BLINK", hz, taps: taps.length };
  if (hz <= SLOW_MAX_HZ && hz >= 0.3) return { cadence: "SLOW_BLINK", hz, taps: taps.length };
  return { cadence: "IRREGULAR", hz, taps: taps.length };
}
