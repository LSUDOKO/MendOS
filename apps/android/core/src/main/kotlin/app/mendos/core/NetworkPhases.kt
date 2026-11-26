package app.mendos.core

/** R4: classic bottom-up network triage order. */
val NETWORK_PHASES: List<String> = listOf("power", "link", "wan", "ip", "dns", "wifi")
typealias NetworkPhase = String

val PHASE_LABELS: Map<NetworkPhase, String> = mapOf(
    "power" to "Power",
    "link" to "Cable / link",
    "wan" to "Internet (WAN / ISP)",
    "ip" to "IP address (DHCP)",
    "dns" to "Name lookup (DNS)",
    "wifi" to "Wi-Fi radio",
)

data class PhaseStatus(val phase: NetworkPhase, val cleared: Boolean, val faulty: Boolean, val total: Int)

/** A phase is cleared when one of its checks returned a clean result, or all its checks are done. */
fun phaseStatus(model: FaultModel, observations: List<Observation>): List<PhaseStatus> {
    val byId = observations.associate { it.checkId to it.result }
    return NETWORK_PHASES.map { phase ->
        val checks = model.checks.filter { it.phase == phase }
        val cleared = checks.isEmpty() ||
            checks.any { it.clean?.contains(byId[it.id] ?: "") == true } ||
            checks.all { it.id in byId }
        val faulty = checks.any { it.id in byId && it.clean?.contains(byId.getValue(it.id)) != true }
        PhaseStatus(phase, cleared, faulty, checks.size)
    }
}

fun currentPhase(model: FaultModel, observations: List<Observation>): NetworkPhase? =
    phaseStatus(model, observations).find { !it.cleared }?.phase

/** TS returns `NbcState & { phase }`; here the state and the phase travel side by side. */
data class NetworkStep(val state: NbcState, val phase: NetworkPhase?)

/**
 * Phase-gated next step: evidence is gathered layer by layer; we only commit when the
 * posterior passes the threshold (stop-and-commit), never while skipping a dirty layer.
 */
fun nextNetworkStep(model: FaultModel, observations: List<Observation>, commitThreshold: Double = 0.75): NetworkStep {
    val state = nextStep(model, observations, commitThreshold)
    val phase = currentPhase(model, observations)
    if (state !is NbcState.Ask || phase == null) return NetworkStep(state, phase)
    val inPhase = rankChecks(model, observations, NbcOptions(minGain = 0.0)).filter { it.check.phase == phase }
    return NetworkStep(if (inPhase.isNotEmpty()) state.copy(next = inPhase[0]) else state, phase)
}
