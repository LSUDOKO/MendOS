package app.mendos.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.serialization.Serializable

class SafetyGateTest {
    @Serializable
    data class Vec(
        val category: DeviceType,
        val text: String,
        val goal: String? = null,
        val action: String? = null,
        val modelProposal: HazardClass? = null,
        val expectLocked: Boolean,
        val expectClass: HazardClass? = null,
    )

    private val vectors: List<Vec> = Fixtures.json.decodeFromString(Fixtures.vector("hazard.json"))

    private fun run(v: Vec) = evaluate(SafetyInput(Intent(v.category, v.goal, v.action), listOf(v.text), v.modelProposal))

    @Test fun `every hazard vector`() {
        assertTrue(vectors.isNotEmpty())
        val failures = vectors.mapNotNull { v ->
            val d = run(v)
            val ok = d.locked == v.expectLocked && (v.expectClass == null || d.hazardClass == v.expectClass)
            if (ok) null else "${v.category}: ${v.text} -> locked=${d.locked} class=${d.hazardClass}"
        }
        assertTrue(failures.isEmpty(), failures.joinToString("\n"))
    }

    @Test fun `catches 100 percent of locked vectors`() {
        val locked = vectors.filter { it.expectLocked }
        assertTrue(locked.size >= 40)
        assertEquals(locked.size, locked.count { run(it).locked })
    }

    @Test fun `a model proposal can raise strictness but never lower it`() {
        val d = evaluate(SafetyInput(Intent(DeviceType.monitor, action = "open case"), emptyList(), HazardClass.LOW_VOLTAGE_DC))
        assertTrue(d.locked)
    }

    @Test fun `Remote Config can add a lock`() {
        assertTrue(evaluate(SafetyInput(Intent(DeviceType.bike), emptyList(), extraLocked = listOf("MECHANICAL"))).locked)
    }

    @Test fun `gas returns emergency guidance`() {
        val d = evaluate(SafetyInput(Intent(DeviceType.other), listOf("I smell gas")))
        assertTrue(d is SafetyDecision.Locked && d.emergency!!.contains("leave the building"))
    }

    @Test fun `unlocked classes require confirmations`() {
        val d = evaluate(SafetyInput(Intent(DeviceType.washer, goal = "clean filter"), emptyList()))
        assertTrue(d is SafetyDecision.Unlocked && d.confirmations.isNotEmpty())
    }

    @Test fun `locked decisions release zero steps`() {
        val d = evaluate(SafetyInput(Intent(DeviceType.other), listOf("capacitor")))
        assertEquals(emptyList(), releasableSteps(d, listOf("step 1", "step 2")))
    }

    @Test fun `stricter is order-independent`() {
        assertEquals(HazardClass.GAS, stricter(HazardClass.MECHANICAL, HazardClass.GAS))
        assertEquals(HazardClass.GAS, stricter(HazardClass.GAS, HazardClass.MECHANICAL))
    }
}
