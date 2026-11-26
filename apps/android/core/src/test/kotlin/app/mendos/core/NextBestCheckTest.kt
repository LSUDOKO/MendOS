package app.mendos.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class NextBestCheckTest {
    private val model = parseFaultModel(Fixtures.vector("faultModel.toy.json"))
    private fun close(expected: Double, actual: Double) = assertEquals(expected, actual, 0.005) // vitest toBeCloseTo

    @Test fun `normalises priors`() = close(1.0, prior(model).values.sum())

    @Test fun `posterior sums to 1 after any observations`() {
        val p = posteriorAfter(model, listOf(Observation("power_led", "on"), Observation("wan_led", "amber")))
        close(1.0, p.values.sum())
        assertEquals("isp", p.maxBy { it.value }.key)
    }

    @Test fun `a check with no information has zero gain`() =
        close(0.0, expectedInfoGain(model, prior(model), model.checks.first { it.id == "useless" }))

    @Test fun `picks the cheap informative LED check first, not the slow phone call`() {
        val ranked = rankChecks(model, emptyList())
        assertEquals("wan_led", ranked[0].check.id)
        assertFalse("useless" in ranked.map { it.check.id })
    }

    @Test fun `does not repeat a check`() =
        assertFalse("wan_led" in rankChecks(model, listOf(Observation("wan_led", "off"))).map { it.check.id })

    @Test fun `commits when the top fault passes the threshold`() {
        val s = nextStep(model, listOf(Observation("wan_led", "green")))
        assertTrue(s is NbcState.Commit && s.faultId == "fine", "$s")
    }

    @Test fun `asks while uncertain and lists remaining possibilities`() {
        val s = nextStep(model, listOf(Observation("wan_led", "off")))
        assertTrue(s is NbcState.Ask, "$s")
        assertEquals("power_led", s.next.check.id)
        assertTrue(s.remaining.map { it.faultId }.containsAll(listOf("power", "cable")))
    }

    @Test fun `entropy of a uniform 4-way distribution is 2 bits`() = close(2.0, entropy(prior(model)))

    @Test fun `rejects unknown results`() {
        assertFailsWith<IllegalArgumentException> { posteriorAfter(model, listOf(Observation("wan_led", "purple"))) }
    }
}
