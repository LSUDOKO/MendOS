package app.mendos.core

import kotlinx.serialization.Serializable

/** R1 fault model: faults with priors; checks with effort, risk and P(result | fault). */
@Serializable
data class FaultModel(val faults: List<Fault>, val checks: List<Check>) {
    init {
        require(faults.isNotEmpty()) { "faults: at least 1" }
        require(checks.isNotEmpty()) { "checks: at least 1" }
    }
}

@Serializable
data class Fault(val id: String, val label: String, val prior: Double, val healthy: Boolean? = null) {
    init { require(prior > 0) { "fault $id: prior must be positive" } }
}

@Serializable
data class Check(
    val id: String,
    val question: String,
    val phase: String? = null,
    val effortSec: Double,
    val risk: Double,
    val results: List<String>,
    /** Results that show this check's layer is healthy (R4 phase gates). */
    val clean: List<String>? = null,
    /** likelihoods[faultId][result] = P(result | fault); missing faults use a uniform distribution. */
    val likelihoods: Map<String, Map<String, Double>>,
) {
    init {
        require(effortSec >= 0) { "check $id: effortSec must be >= 0" }
        require(risk in 0.0..1.0) { "check $id: risk must be in 0..1" }
        require(results.size >= 2) { "check $id: at least 2 results" }
        require(likelihoods.values.all { row -> row.values.all { it in 0.0..1.0 } }) { "check $id: likelihoods must be in 0..1" }
    }
}
