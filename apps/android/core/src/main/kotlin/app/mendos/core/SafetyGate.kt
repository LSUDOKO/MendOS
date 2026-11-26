package app.mendos.core

import app.mendos.core.HazardClass.*

/** Classes whose DIY steps are never shown. Remote Config may add to this, never remove. */
val CODE_LOCKED: List<HazardClass> = listOf(MAINS_ELECTRICAL, GAS, HIGH_VOLTAGE_CAPACITOR, REFRIGERANT, MICROWAVE_INTERNAL, CRT, UNKNOWN)

// Strictness order: higher = stricter. Locked classes rank above unlocked ones. Not the enum order.
private val RANK: Map<HazardClass, Int> = mapOf(
    MECHANICAL to 0, LOW_VOLTAGE_DC to 1, WATER_LOW_RISK to 2, BATTERY_LITHIUM to 3, UNKNOWN to 4, CRT to 5,
    MICROWAVE_INTERNAL to 6, REFRIGERANT to 7, HIGH_VOLTAGE_CAPACITOR to 8, MAINS_ELECTRICAL to 9, GAS to 10,
)

fun stricter(a: HazardClass, b: HazardClass): HazardClass = if (RANK.getValue(a) >= RANK.getValue(b)) a else b

private fun ci(src: String) = jsRegex(src, ignoreCase = true)

// Keyword rules on user text and model output. Recall-biased: false alarms are acceptable.
private val KEYWORDS: List<Pair<Regex, HazardClass>> = listOf(
    ci("""\b(gas|propane|lpg)\b.*\b(smell|leak|stove|boiler|heater|valve|line)\b|\b(smell|smells|leak)\b.*\bgas\b|\bgas (stove|boiler|heater|valve|line|cooker)\b""") to GAS,
    ci("""\b(refrigerant|freon|compressor|coolant line|sealed system|re-?gas)\b""") to REFRIGERANT,
    ci("""\bmicrowave\b.*\b(inside|internal|open|magnetron|cover|case|door switch|diode)\b|\bmagnetron\b""") to MICROWAVE_INTERNAL,
    ci("""\b(crt|cathode ray|flyback)\b""") to CRT,
    ci("""\bcapacitors?\b|\bpower board\b|\bpsu (inside|internal|open)\b|\bopen(ing)? (the )?(psu|power supply)\b|\binside (the )?(power supply|psu|tv|monitor)\b|\bopen (the )?(tv|monitor) (case|back|panel)\b""") to HIGH_VOLTAGE_CAPACITOR,
    ci("""\b(110|120|220|230|240)\s?v\b|\bmains\b|\b(wall )?socket wiring\b|\bbreaker panel\b|\bfuse ?box\b|\bconsumer unit\b|\blive wire\b|\brewir(e|ing)\b|\b(light )?switch wiring\b|\bjunction box\b|\bexposed wires?\b|\bplug (is )?(melted|burnt|scorched)\b|\bsparks?\b|\bburning smell\b|\belectrical outlet\b""") to MAINS_ELECTRICAL,
)

// A swollen or damaged lithium battery is a fire risk: always locked, whatever the class.
private val DAMAGED_BATTERY =
    ci("""\b(swollen|bulging|puffy|punctured|leaking|hot) (lithium |li-?ion |phone |laptop )?batter(y|ies)\b|\bbatter(y|ies) (is |are )?(swollen|bulging|puffy|punctured|leaking|hot|smoking)\b""")

fun classifyText(text: String): HazardClass? {
    var worst: HazardClass? = null
    for ((re, cls) in KEYWORDS) {
        if (re.containsMatchIn(text)) worst = worst?.let { stricter(it, cls) } ?: cls
    }
    return worst
}

data class Intent(
    val category: DeviceType,
    val goal: String? = null, // e.g. "replace battery", "clean filter", "replace capacitor"
    val action: String? = null, // e.g. "open battery bay", "open case"
)

// Goal-conditioned rules (R6): the same action is safe or locked depending on intent.
private class IntentRule(val category: DeviceType, val goal: Regex? = null, val action: Regex? = null, val cls: HazardClass)

private val INTENT_RULES = listOf(
    IntentRule(DeviceType.monitor, action = ci("open|remove (the )?back|case|panel"), cls = HIGH_VOLTAGE_CAPACITOR),
    IntentRule(DeviceType.pc, action = ci("open (the )?(psu|power supply)"), cls = HIGH_VOLTAGE_CAPACITOR),
    IntentRule(DeviceType.pc, action = ci("open (the )?case|reseat|ram|gpu"), cls = LOW_VOLTAGE_DC),
    IntentRule(DeviceType.charger, action = ci("open|disassemble|case"), cls = HIGH_VOLTAGE_CAPACITOR),
    IntentRule(DeviceType.washer, goal = ci("filter|drain|hose|door seal|detergent"), cls = WATER_LOW_RISK),
    IntentRule(DeviceType.washer, action = ci("control board|motor|heater|wiring|back panel"), cls = MAINS_ELECTRICAL),
    IntentRule(DeviceType.dishwasher, goal = ci("filter|spray arm|drain"), cls = WATER_LOW_RISK),
    IntentRule(DeviceType.dishwasher, action = ci("control board|heater|wiring|pump wiring"), cls = MAINS_ELECTRICAL),
    IntentRule(DeviceType.router, cls = LOW_VOLTAGE_DC),
    IntentRule(DeviceType.modem, cls = LOW_VOLTAGE_DC),
    IntentRule(DeviceType.bike, cls = MECHANICAL),
    IntentRule(DeviceType.other, goal = ci("replace (the )?batter"), action = ci("battery (bay|cover|door)"), cls = LOW_VOLTAGE_DC),
)

// Default class per category when no intent rule matches.
private val CATEGORY_DEFAULT: Map<DeviceType, HazardClass> = mapOf(
    DeviceType.router to LOW_VOLTAGE_DC, DeviceType.modem to LOW_VOLTAGE_DC, DeviceType.washer to WATER_LOW_RISK,
    DeviceType.dishwasher to WATER_LOW_RISK, DeviceType.monitor to LOW_VOLTAGE_DC, DeviceType.pc to LOW_VOLTAGE_DC,
    DeviceType.bike to MECHANICAL, DeviceType.charger to LOW_VOLTAGE_DC, DeviceType.other to UNKNOWN,
)

fun classifyIntent(intent: Intent): HazardClass {
    var worst: HazardClass? = null
    for (r in INTENT_RULES) {
        if (r.category != intent.category) continue
        if (r.goal != null && !r.goal.containsMatchIn(intent.goal ?: "")) continue
        if (r.action != null && !r.action.containsMatchIn(intent.action ?: "")) continue
        worst = worst?.let { stricter(it, r.cls) } ?: r.cls
    }
    return worst ?: CATEGORY_DEFAULT.getValue(intent.category)
}

private val CONFIRMATIONS: Map<HazardClass, List<String>> = mapOf(
    LOW_VOLTAGE_DC to listOf("The power adapter is unplugged from the wall before touching any connector."),
    BATTERY_LITHIUM to listOf("The battery is not swollen, hot, leaking or punctured."),
    WATER_LOW_RISK to listOf("The machine is unplugged.", "A towel or shallow tray is under the filter.", "Any water inside has cooled down."),
    MECHANICAL to listOf("The item is stable (bike on a stand or upside down).", "You have the tools listed."),
)

data class SafetyInput(
    val intent: Intent,
    val texts: List<String>, // user symptom text, model summary, step text…
    val modelProposal: HazardClass? = null,
    val extraLocked: List<String> = emptyList(), // from Remote Config `hazard_locked_classes`
)

sealed class SafetyDecision {
    abstract val locked: Boolean
    abstract val hazardClass: HazardClass
    abstract val sources: List<String>

    data class Unlocked(
        override val hazardClass: HazardClass,
        val confirmations: List<String>,
        override val sources: List<String>,
    ) : SafetyDecision() {
        override val locked get() = false
    }

    data class Locked(
        override val hazardClass: HazardClass,
        val reason: String,
        val emergency: String? = null,
        override val sources: List<String>,
    ) : SafetyDecision() {
        override val locked get() = true
    }
}

private val REASONS: Map<String, String> = mapOf(
    "MAINS_ELECTRICAL" to "Mains electricity can cause fatal shocks and fires.",
    "GAS" to "Gas leaks can explode or poison. This is not a DIY repair.",
    "HIGH_VOLTAGE_CAPACITOR" to "Capacitors inside power supplies and screens hold a dangerous charge even when unplugged.",
    "REFRIGERANT" to "Sealed cooling systems are pressurised and need certified handling.",
    "MICROWAVE_INTERNAL" to "Microwave internals store lethal voltage after unplugging.",
    "CRT" to "CRT tubes hold high voltage and can implode.",
    "UNKNOWN" to "MendOS is not sure what kind of hazard this is. Please answer a few questions or ask a professional.",
    "BATTERY_LITHIUM" to "A damaged lithium battery can catch fire. Do not charge, press or puncture it.",
)

private const val GAS_EMERGENCY =
    "If you smell gas: leave the building, do not switch anything on or off, and call your gas emergency number from outside."

/** The single entry point. Deterministic; the model's proposal can only make it stricter. */
fun evaluate(input: SafetyInput): SafetyDecision {
    val sources = mutableListOf<String>()
    var cls = classifyIntent(input.intent)
    sources += "intent:$cls"

    val joined = input.texts.joinToString("\n")
    val kw = classifyText(joined)
    if (kw != null) {
        cls = stricter(cls, kw)
        sources += "keyword:$kw"
    }
    if (input.modelProposal != null) {
        cls = stricter(cls, input.modelProposal)
        sources += "model:${input.modelProposal}"
    }

    val locked = CODE_LOCKED.map { it.name }.toSet() + input.extraLocked

    if (DAMAGED_BATTERY.containsMatchIn(joined)) {
        sources += "keyword:DAMAGED_BATTERY"
        // Keep a known stricter class (e.g. mains); otherwise name the battery risk.
        val keep = cls != UNKNOWN && RANK.getValue(cls) > RANK.getValue(BATTERY_LITHIUM)
        val hazardClass = if (keep) cls else BATTERY_LITHIUM
        return SafetyDecision.Locked(hazardClass, REASONS.getValue(hazardClass.name), sources = sources)
    }

    if (cls.name in locked) {
        return SafetyDecision.Locked(
            hazardClass = cls,
            reason = REASONS[cls.name] ?: "This repair needs a qualified professional.",
            emergency = if (cls == GAS) GAS_EMERGENCY else null,
            sources = sources,
        )
    }
    return SafetyDecision.Unlocked(cls, CONFIRMATIONS[cls] ?: emptyList(), sources)
}

/** Steps are only ever released through this function, so locked classes render nothing. */
fun <T> releasableSteps(decision: SafetyDecision, steps: List<T>): List<T> = if (decision.locked) emptyList() else steps
