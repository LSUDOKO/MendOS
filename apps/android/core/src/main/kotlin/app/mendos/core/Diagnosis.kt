@file:Suppress("EnumEntryName")

package app.mendos.core

import kotlinx.serialization.Serializable

// Entry names are the exact TypeScript/JSON strings, so `name` and serialization map 1:1.
@Serializable
enum class DeviceType { router, modem, washer, dishwasher, monitor, pc, bike, charger, other }

@Serializable
enum class HazardClass {
    LOW_VOLTAGE_DC, BATTERY_LITHIUM, WATER_LOW_RISK, MECHANICAL, MAINS_ELECTRICAL, GAS,
    HIGH_VOLTAGE_CAPACITOR, REFRIGERANT, MICROWAVE_INTERNAL, CRT, UNKNOWN,
}

val DEVICE_TYPES: List<DeviceType> = DeviceType.entries
val HAZARD_CLASSES: List<HazardClass> = HazardClass.entries

@Serializable
enum class Confidence { low, medium, high }

@Serializable
data class CardObservation(val key: String, val value: String)

@Serializable
data class Hypothesis(val faultId: String, val probability: Double)

/** Port of the DiagnosisCard type (zod validation and JSON-schema export stay in TypeScript). */
@Serializable
data class DiagnosisCard(
    val deviceType: DeviceType,
    val component: String,
    val symptomSummary: String,
    val observations: List<CardObservation>,
    val hypotheses: List<Hypothesis>,
    val hazardProposal: HazardClass,
    val confidence: Confidence,
    val missingInfo: List<String>,
    val healthyPossible: Boolean,
)
