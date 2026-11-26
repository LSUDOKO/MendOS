@file:Suppress("EnumEntryName")

package app.mendos.core

import kotlinx.serialization.Serializable

@Serializable
enum class Verify { none, photo, cadence }

@Serializable
enum class ReviewStatus { hand_checked, generated_unreviewed, needs_sources }

@Serializable
data class ProcedureStep(
    val id: String,
    val text: String,
    /** FSM guards: step ids that must be done first. */
    val requires: List<String> = emptyList(),
    /** Must wait this long after the previous step. */
    val waitSec: Double? = null,
    val verify: Verify = Verify.none,
    /** Expected state for verification, e.g. "WAN LED solid green". */
    val expect: String? = null,
) {
    init { require(waitSec == null || waitSec >= 0) { "step $id: waitSec must be >= 0" } }
}

@Serializable
data class Procedure(
    val id: String,
    val faultId: String,
    val title: String,
    val hazardClass: HazardClass,
    val difficulty: Int,
    val minutes: Double,
    val tools: List<String>,
    val steps: List<ProcedureStep>,
) {
    init {
        require(difficulty in 1..5) { "procedure $id: difficulty must be 1..5" }
        require(minutes > 0) { "procedure $id: minutes must be positive" }
        require(steps.isNotEmpty()) { "procedure $id: at least 1 step" }
    }
}

@Serializable
data class Device(val category: DeviceType, val brand: String = "generic", val modelPattern: String = "*")

@Serializable
data class Source(val title: String, val url: String) {
    init { require(runCatching { java.net.URI(url).isAbsolute }.getOrDefault(false)) { "invalid url: $url" } }
}

@Serializable
data class LedEntry(val led: String, val color: String, val cadence: String, val meaning: String, val faultHints: List<String>)

@Serializable
data class ErrorCode(val code: String, val meaning: String, val faultHints: List<String>)

@Serializable
data class Part(val name: String, val priceRangeUsd: List<Double>? = null) {
    init { require(priceRangeUsd == null || priceRangeUsd.size == 2) { "part $name: priceRangeUsd is [min, max]" } }
}

@Serializable
data class RepairPack(
    val packId: String,
    val version: Int,
    val title: String,
    val device: Device,
    val reviewStatus: ReviewStatus,
    val sources: List<Source>,
    val disclaimer: String,
    val faultModel: FaultModel,
    val ledTable: List<LedEntry>,
    val errorCodes: List<ErrorCode>,
    val procedures: List<Procedure>,
    val parts: List<Part>,
    val replacementPriceUsd: List<Double>? = null,
) {
    init {
        require(version > 0) { "pack $packId: version must be positive" }
        require(replacementPriceUsd == null || replacementPriceUsd.size == 2) { "pack $packId: replacementPriceUsd is [min, max]" }
    }
}
