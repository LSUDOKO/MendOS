package app.mendos.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.serialization.Serializable

class CadenceTest {
    @Serializable data class Vec(val name: String, val taps: List<Double>, val heldMs: Double? = null, val expect: Cadence)

    private val vectors: List<Vec> = Fixtures.json.decodeFromString(Fixtures.vector("cadence.json"))

    @Test fun `every cadence vector`() {
        assertTrue(vectors.isNotEmpty())
        val failures = vectors.mapNotNull { v ->
            val r = classifyCadence(TapInput(v.taps, v.heldMs ?: 0.0))
            if (r.cadence == v.expect) null else "${v.name}: expected ${v.expect}, got $r"
        }
        assertTrue(failures.isEmpty(), failures.joinToString("\n"))
    }

    @Test fun `reports the blink rate`() {
        assertEquals(1.0, classifyCadence(TapInput(listOf(0.0, 1000.0, 2000.0, 3000.0))).hz)
        assertEquals(3.03, classifyCadence(TapInput(listOf(0.0, 330.0, 340.0, 660.0, 990.0, 1330.0, 1660.0))).hz)
    }
}
