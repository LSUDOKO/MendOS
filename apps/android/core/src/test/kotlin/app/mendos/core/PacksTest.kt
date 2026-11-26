package app.mendos.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

class PacksTest {
    private val packs = Fixtures.packs

    @Test fun `ships four valid packs`() =
        assertEquals(listOf("bike", "monitor", "router", "washer"), packs.map { it.device.category.name }.sorted())

    @Test fun `every procedure targets a known fault`() {
        for (pack in packs) {
            val ids = pack.faultModel.faults.map { it.id }.toSet()
            for (p in pack.procedures) assertTrue(p.faultId in ids, "${pack.packId}/${p.id}")
        }
    }

    @Test fun `step guards reference existing steps`() {
        for (pack in packs) for (p in pack.procedures) {
            val steps = p.steps.map { it.id }.toSet()
            for (s in p.steps) for (r in s.requires) assertTrue(r in steps, "${pack.packId}/${p.id}/${s.id} requires $r")
        }
    }

    @Test fun `no procedure step trips the safety gate`() {
        for (pack in packs) for (p in pack.procedures) {
            val d = evaluate(SafetyInput(Intent(pack.device.category), p.steps.map { it.text }))
            assertEquals(false, d.locked, "${pack.packId}/${p.id}: $d")
        }
    }

    @Test fun `the engine can start a diagnosis`() {
        for (pack in packs) {
            val s = nextStep(pack.faultModel, emptyList())
            assertTrue(s is NbcState.Ask || s is NbcState.Commit, "${pack.packId}: $s")
        }
    }

    @Test fun `finds washer error codes regardless of case and spacing`() {
        val washer = Fixtures.pack(DeviceType.washer)
        assertTrue("drain_filter" in lookupErrorCode(washer, "oe")!!.faultHints)
        assertEquals(lookupErrorCode(washer, "OE"), lookupErrorCode(washer, " o-E "))
        assertNull(lookupErrorCode(washer, "ZZ9"))
    }

    @Test fun `modems use the router pack`() = assertEquals("starter-router-generic", packFor(DeviceType.modem, packs)?.packId)

    @Test fun `parsePack applies zod defaults and rejects invalid packs`() {
        val min = """{"packId":"x","version":1,"title":"t","device":{"category":"pc"},"reviewStatus":"needs_sources","sources":[],
            "disclaimer":"d","faultModel":{"faults":[{"id":"f","label":"F","prior":1}],"checks":[{"id":"c","question":"q","effortSec":1,"risk":0,
            "results":["a","b"],"likelihoods":{}}]},"ledTable":[],"errorCodes":[],"procedures":[{"id":"p","faultId":"f","title":"t","hazardClass":"MECHANICAL","difficulty":1,"minutes":5,
            "tools":[],"steps":[{"id":"s1","text":"go"}]}],"parts":[],"extra":true}"""
        val p = parsePack(min)
        assertEquals(Device(DeviceType.pc, "generic", "*"), p.device)
        assertEquals(ProcedureStep("s1", "go", emptyList(), null, Verify.none, null), p.procedures[0].steps[0])
        assertFailsWith<IllegalArgumentException> { parsePack(min.replace("\"version\":1", "\"version\":0")) }
        assertFailsWith<IllegalArgumentException> { parsePack(min.replace("\"category\":\"pc\"", "\"category\":\"toaster\"")) }
    }
}
