package app.mendos.core

import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

enum class Cadence { OFF, SOLID, SLOW_BLINK, FAST_BLINK, DOUBLE_BLINK, IRREGULAR }

data class TapInput(
    /** Tap timestamps in ms (any origin), in order. */
    val taps: List<Double>,
    /** How long the "solid" button was held, in ms. */
    val heldMs: Double = 0.0,
)

data class CadenceResult(val cadence: Cadence, val hz: Double? = null, val taps: Int)

private fun median(xs: List<Double>): Double {
    val s = xs.sorted()
    val m = s.size / 2
    return if (s.size % 2 != 0) s[m] else (s[m - 1] + s[m]) / 2
}

private fun cv(xs: List<Double>): Double {
    val mean = xs.fold(0.0) { a, b -> a + b } / xs.size
    val sd = sqrt(xs.fold(0.0) { a, b -> a + (b - mean) * (b - mean) } / xs.size)
    return sd / mean
}

// Human tapping tops out near 4-5 Hz, so "fast" starts lower than the LED's real rate.
const val FAST_HZ = 2.2
const val SLOW_MAX_HZ = 1.7

/** Deterministic tap-interval classifier for LED blink patterns (F2). */
fun classifyCadence(input: TapInput): CadenceResult {
    val (taps, heldMs) = input
    if (heldMs >= 1500) return CadenceResult(Cadence.SOLID, taps = taps.size)
    if (taps.isEmpty()) return CadenceResult(Cadence.OFF, taps = 0)
    if (taps.size < 3) return CadenceResult(Cadence.IRREGULAR, taps = taps.size)

    val iv = taps.zipWithNext { a, b -> b - a }.filter { it > 40 } // drop double-registered taps
    if (iv.size < 2) return CadenceResult(Cadence.IRREGULAR, taps = taps.size)

    // Double blink: alternating short/long gaps, long ≥ 2.2× short.
    if (iv.size >= 3) {
        val short = iv.filterIndexed { i, _ -> i % 2 == 0 }
        val long = iv.filterIndexed { i, _ -> i % 2 == 1 }
        val a = median(short)
        val b = median(long)
        val (lo, hi) = if (a < b) short to long else long to short
        if (max(a, b) >= 2.2 * min(a, b) && cv(lo) < 0.35 && cv(hi) < 0.35) {
            return CadenceResult(Cadence.DOUBLE_BLINK, toFixed2(1000 / (a + b)).toDouble(), taps.size)
        }
    }

    if (cv(iv) > 0.35) return CadenceResult(Cadence.IRREGULAR, taps = taps.size)
    val hz = toFixed2(1000 / median(iv)).toDouble()
    if (hz >= FAST_HZ) return CadenceResult(Cadence.FAST_BLINK, hz, taps.size)
    if (hz <= SLOW_MAX_HZ && hz >= 0.3) return CadenceResult(Cadence.SLOW_BLINK, hz, taps.size)
    return CadenceResult(Cadence.IRREGULAR, hz, taps.size)
}
