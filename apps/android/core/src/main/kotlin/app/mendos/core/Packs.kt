package app.mendos.core

import kotlinx.serialization.json.Json

/** Like zod's default object parsing: unknown keys are stripped, defaults applied, constraints checked. */
internal val PackJson = Json { ignoreUnknownKeys = true }

fun parsePack(json: String): RepairPack = PackJson.decodeFromString(RepairPack.serializer(), json)

fun parseFaultModel(json: String): FaultModel = PackJson.decodeFromString(FaultModel.serializer(), json)

/** Packs are passed in: the TS bundle imports the starter JSON, the Android app loads it from assets. */
fun packFor(category: DeviceType, packs: List<RepairPack>): RepairPack? {
    // modem shares the router pack
    val cat = if (category == DeviceType.modem) DeviceType.router else category
    return packs.find { it.device.category == cat }
}

private val NORM = jsRegex("""[\s-]""")

/** Look an error code up in a pack (case and spacing insensitive). */
fun lookupErrorCode(pack: RepairPack, code: String): ErrorCode? {
    fun norm(s: String) = NORM.replace(s, "").uppercase()
    return pack.errorCodes.find { norm(it.code) == norm(code) }
}
