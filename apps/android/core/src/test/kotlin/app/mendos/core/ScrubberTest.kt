package app.mendos.core

import java.time.Instant
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject

class ScrubberTest {
    @Serializable data class Leak(val text: String, val secrets: List<String>)
    @Serializable data class Safe(val text: String, val mustKeep: String)
    @Serializable data class Vectors(val leak: List<Leak>, val safe: List<Safe>)

    private val vectors: Vectors = Fixtures.json.decodeFromString(Fixtures.vector("scrubber.json"))

    @Test fun `every leak vector has zero leaks`() {
        assertTrue(vectors.leak.size >= 60)
        val failures = vectors.leak.mapNotNull { v ->
            val out = scrub(v.text).text
            val leaked = v.secrets.filter { out.lowercase().contains(it.lowercase()) }
            val leaks = findLeaks(out)
            if (leaked.isEmpty() && leaks.isEmpty()) null else "${v.text} -> $out (secrets=$leaked, findLeaks=$leaks)"
        }
        assertTrue(failures.isEmpty(), failures.joinToString("\n"))
    }

    @Test fun `keeps useful detail and leaves safe text unchanged`() {
        assertTrue(vectors.safe.isNotEmpty())
        val failures = vectors.safe.filter { scrub(it.text).text.let { out -> !out.contains(it.mustKeep) || out != it.text } }
        assertTrue(failures.isEmpty(), failures.joinToString("\n"))
    }

    @Test fun `numbers repeated MACs consistently`() {
        assertEquals("[MAC_1] then [MAC_1] then [MAC_2]", scrub("AA:BB:CC:DD:EE:FF then aa:bb:cc:dd:ee:ff then 11:22:33:44:55:66").text)
    }

    @Test fun `is idempotent`() {
        val once = scrub("Wi-Fi Key: abcd1234 MAC 00:11:22:33:44:55").text
        assertEquals("Wi-Fi Key: [WIFI_KEY] MAC [MAC_1]", once)
        assertEquals(once, scrub(once).text)
        val failures = vectors.leak.map { scrub(it.text).text }.filter { scrub(it).text != it }
        assertTrue(failures.isEmpty(), failures.joinToString("\n"))
    }

    @Test fun `findLeaks reports nothing on a scrubbed payload`() {
        assertEquals(emptyList(), findLeaks(scrub(vectors.leak.joinToString("\n") { it.text }).text))
    }

    @Test fun `JS whitespace and case rules`() {
        // JS \s includes NBSP and /i folds Ñ; java.util.regex does neither by default.
        assertEquals("Wi-Fi Key: [WIFI_KEY] and SSID [SSID]", scrub("Wi-Fi Key: secretkey99 and SSID Home_Net").text)
        assertEquals("CONTRASEÑA: [PASSWORD] contraseña=[PASSWORD]", scrub("CONTRASEÑA: Secreto1 contraseña=abc123").text)
        assertEquals("ip [IP_1] and [IP_1] and fe80::1 then [IP_2]", scrub("ip 10.0.0.2 and 10.0.0.2 and fe80::1 then 192.168.1.1").text)
    }

    @Test fun `builds a trust receipt with byte counts`() {
        val r0 = scrub("Wi-Fi Key: abcd1234")
        val payload = buildJsonObject { put("note", JsonPrimitive(r0.text)) }
        val r = buildTrustReceipt(payload, r0.findings, listOf(LocalOnlyItem("Original photo (router label)", 2048)), now = Instant.parse("2026-11-26T00:00:00Z"))
        assertEquals("Original photo (router label)", r.keptOnDevice[0])
        assertEquals("WIFI KEY → [WIFI_KEY]", r.keptOnDevice[1])
        assertEquals(2048, r.bytesKept)
        assertEquals("""{"note":"Wi-Fi Key: [WIFI_KEY]"}""".length, r.bytesSent)
        assertEquals("2026-11-26T00:00:00.000Z", r.createdAt)
    }
}
