package app.mendos.core

import app.mendos.core.SecretKind.*
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlinx.serialization.json.JsonElement

/**
 * Deterministic credential scrubber. Runs before every cloud call.
 * Masks keep the type of the secret (`[WIFI_KEY]`, `[MAC_1]`) so the model can still reason.
 */
enum class SecretKind { WIFI_KEY, PASSWORD, PIN, SSID, MAC, SERIAL, IMEI, IP, EMAIL, PHONE }

data class Finding(val kind: SecretKind, val token: String)

private class Rule(val kind: SecretKind, val re: Regex, val numbered: Boolean = false, val group: Int = 0)

private fun gi(src: String) = jsRegex(src, ignoreCase = true)

// Order matters: labelled values first, then free-floating patterns.
private val RULES = listOf(
    // "Wi-Fi Key: abc123", "WPA2 Key = ...", "Network Key", "PSK", "Passphrase"
    Rule(WIFI_KEY, gi("""\b((?:wi-?fi|wireless|wlan|wpa2?|wpa3|network|security)\s*(?:key|password|passphrase|pass)|psk|pre-?shared key|passphrase)\s*[:=#-]?\s*([^\s,;]{4,})"""), group = 2),
    Rule(PASSWORD, gi("""\b((?:admin\s*)?(?:password|passwd|pwd|kennwort|mot de passe|contraseña))\s*[:=#-]?\s*([^\s,;]{3,})"""), group = 2),
    Rule(PIN, gi("""\b((?:wps\s*)?pin(?:\s*code)?)\s*[:=#-]?\s*(\d{4,8})\b"""), group = 2),
    Rule(SSID, gi("""\b((?:ssid|network name|wi-?fi name)(?:\s*\(?(?:2\.4|5)\s*ghz\)?)?)\s*[:=#-]?\s*([^\s,;]{2,})"""), group = 2),
    Rule(SERIAL, gi("""\b(s\/n|sn|serial(?:\s*(?:no\.?|number))?)\s*[:=#-]?\s*((?=[a-z-]*\d)[a-z0-9-]{5,})"""), group = 2),
    Rule(IMEI, gi("""\b(imei\s*[:=#-]?\s*)?(\d{15})\b"""), group = 2),
    Rule(MAC, gi("""\b([0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b"""), numbered = true),
    Rule(MAC, gi("""\b[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}\b"""), numbered = true),
    // Labelled bare MAC: "MAC 001A2B3C4D5E"
    Rule(MAC, gi("""\b(mac(?:\s*address)?|hw addr|bssid)\s*[:=#-]?\s*([0-9a-f]{12})\b"""), group = 2, numbered = true),
    Rule(EMAIL, gi("""\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b""")),
    Rule(IP, jsRegex("""\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b"""), numbered = true),
    Rule(IP, gi("""\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b"""), numbered = true),
    Rule(PHONE, jsRegex("""(?<![\w./-])\+?\d[\d\s().-]{7,}\d(?![\w.])""")),
)

private val MASK = jsRegex("""^\[[A-Z_]+(?:_\d+)?\]$""")
private fun isMask(s: String) = MASK.containsMatchIn(s)

data class ScrubResult(val text: String, val findings: List<Finding>)

fun scrub(input: String): ScrubResult {
    val findings = mutableListOf<Finding>()
    val counters = mutableMapOf<SecretKind, MutableMap<String, Int>>()
    var text = input

    fun maskFor(kind: SecretKind, value: String, numbered: Boolean): String {
        if (!numbered) return "[$kind]"
        val seen = counters.getOrPut(kind) { mutableMapOf() }
        val n = seen.getOrPut(value.lowercase()) { seen.size + 1 }
        return "[${kind}_$n]"
    }

    for (rule in RULES) {
        text = rule.re.replace(text) { m ->
            val match = m.value
            val secret = if (rule.group != 0) m.groups[rule.group]?.value else match
            if (secret.isNullOrEmpty() || isMask(secret)) return@replace match
            val mask = maskFor(rule.kind, secret, rule.numbered)
            findings += Finding(rule.kind, mask)
            if (rule.group != 0) {
                val at = match.lastIndexOf(secret)
                match.substring(0, at) + mask + match.substring(at + secret.length)
            } else mask
        }
    }
    return ScrubResult(text, findings)
}

/** Returns the secret patterns still present in a payload. Used as a leak check in dev/test. */
fun findLeaks(payload: String): List<SecretKind> = scrub(payload).findings.map { it.kind }.distinct()

data class LocalOnlyItem(val label: String, val bytes: Long)

data class TrustReceipt(
    val createdAt: String,
    val destination: String,
    val keptOnDevice: List<String>,
    val willSend: JsonElement,
    val bytesSent: Int,
    val bytesKept: Long,
)

private val ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC) // = JS toISOString()
private val BRACKETS = jsRegex("""[[\]]""")
private val COUNTER = jsRegex("""_\d+$""")

/** `payload` is the already-scrubbed JSON that will be sent. */
fun buildTrustReceipt(
    payload: JsonElement,
    findings: List<Finding>,
    localOnlyItems: List<LocalOnlyItem>,
    destination: String = "Gemini (cloud) via Firebase AI Logic",
    now: Instant = Instant.now(),
): TrustReceipt {
    val json = payload.toString()
    val kept = localOnlyItems.map { it.label } +
        findings.map { it.token }.distinct().map { t -> "${COUNTER.replace(BRACKETS.replace(t, ""), "").replaceFirst("_", " ")} → $t" }
    return TrustReceipt(
        createdAt = ISO.format(now),
        destination = destination,
        keptOnDevice = kept,
        willSend = payload,
        bytesSent = json.toByteArray(Charsets.UTF_8).size,
        bytesKept = localOnlyItems.sumOf { it.bytes },
    )
}
