package app.mendos.core

import kotlin.math.ln
import kotlin.math.max

/** Insertion-ordered (fault order), like the TS Record. */
typealias Posterior = Map<String, Double>

data class Observation(val checkId: String, val result: String)

private const val EPS = 1e-6
private val LN2 = ln(2.0)

fun prior(model: FaultModel): Posterior {
    val total = model.faults.fold(0.0) { s, f -> s + f.prior }
    return model.faults.associate { it.id to it.prior / total }
}

private fun likelihood(check: Check, faultId: String, result: String): Double {
    val row = check.likelihoods[faultId] ?: return 1.0 / check.results.size
    return max(row[result] ?: 0.0, EPS) // never fully zero: users make mistakes
}

/** Bayes update. */
fun update(model: FaultModel, post: Posterior, obs: Observation): Posterior {
    val check = model.checks.find { it.id == obs.checkId } ?: throw IllegalArgumentException("unknown check ${obs.checkId}")
    if (obs.result !in check.results) throw IllegalArgumentException("unknown result ${obs.result} for ${obs.checkId}")
    val next = LinkedHashMap<String, Double>()
    var z = 0.0
    for ((f, p) in post) {
        val v = p * likelihood(check, f, obs.result)
        next[f] = v
        z += v
    }
    for (f in next.keys) next[f] = next.getValue(f) / z
    return next
}

fun posteriorAfter(model: FaultModel, observations: List<Observation>): Posterior =
    observations.fold(prior(model)) { p, o -> update(model, p, o) }

// ponytail: ln(x)/ln(2) can differ from V8's Math.log2 in the last bit; gains match TS to ~1e-15.
fun entropy(p: Posterior): Double = -p.values.fold(0.0) { s, x -> if (x > 0) s + x * (ln(x) / LN2) else s }

/** Expected reduction in entropy from running a check. */
fun expectedInfoGain(model: FaultModel, post: Posterior, check: Check): Double {
    val h = entropy(post)
    var expected = 0.0
    for (r in check.results) {
        val pr = post.entries.fold(0.0) { s, (f, p) -> s + p * likelihood(check, f, r) }
        if (pr < EPS) continue
        expected += pr * entropy(update(model, post, Observation(check.id, r)))
    }
    return h - expected
}

data class Ranked(val check: Check, val gain: Double, val score: Double)

data class NbcOptions(val riskPenaltySec: Double = 120.0, val minGain: Double = 0.02)

/** Rank remaining checks by information gain per (effort + risk penalty). */
fun rankChecks(model: FaultModel, observations: List<Observation>, opts: NbcOptions = NbcOptions()): List<Ranked> {
    val done = observations.map { it.checkId }.toSet()
    val post = posteriorAfter(model, observations)
    return model.checks
        .filter { it.id !in done }
        .map { check ->
            val gain = expectedInfoGain(model, post, check)
            Ranked(check, gain, gain / (check.effortSec + 10 + check.risk * opts.riskPenaltySec))
        }
        .filter { it.gain >= opts.minGain }
        .sortedByDescending { it.score } // stable, like Array.prototype.sort
}

data class FaultProbability(val faultId: String, val probability: Double)

sealed class NbcState {
    abstract val posterior: Posterior

    data class Commit(val faultId: String, val probability: Double, override val posterior: Posterior) : NbcState()
    data class Ask(val next: Ranked, val remaining: List<FaultProbability>, override val posterior: Posterior) : NbcState()
    data class Exhausted(override val posterior: Posterior, val remaining: List<FaultProbability>) : NbcState()
}

/** Stop-and-commit rule: commit when the top fault reaches the threshold or no check helps. */
fun nextStep(model: FaultModel, observations: List<Observation>, commitThreshold: Double = 0.75, opts: NbcOptions = NbcOptions()): NbcState {
    val posterior = posteriorAfter(model, observations)
    val sorted = posterior.entries.sortedByDescending { it.value }.map { FaultProbability(it.key, it.value) }
    val top = sorted[0]
    if (top.probability >= commitThreshold) return NbcState.Commit(top.faultId, top.probability, posterior)
    val remaining = sorted.filter { it.probability >= 0.02 }
    val ranked = rankChecks(model, observations, opts)
    if (ranked.isEmpty()) return NbcState.Exhausted(posterior, remaining)
    return NbcState.Ask(ranked[0], remaining, posterior)
}
