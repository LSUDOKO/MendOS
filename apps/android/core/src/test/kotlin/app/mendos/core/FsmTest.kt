package app.mendos.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class FsmTest {
    private val restart = Fixtures.pack(DeviceType.router).procedures.first { it.id == "p_restart" }
    private fun step(id: String) = restart.steps.first { it.id == id }

    @Test fun `blocks steps until confirmations are accepted`() {
        val s = start(restart, true)
        assertEquals(StepStatus.locked, status(restart, s, step("s1"), 0))
        val r = transition(restart, s, Transition.AcceptConfirmations, 0)
        assertEquals(StepStatus.ready, status(restart, r.state, step("s1"), 0))
    }

    @Test fun `guards prerequisites`() {
        val r = transition(restart, start(restart, false), Transition.Complete("s2"), 0)
        assertEquals("Finish the earlier steps first.", r.error)
    }

    @Test fun `enforces wait times (power back only after 30 s)`() {
        var s = start(restart, false)
        s = transition(restart, s, Transition.Complete("s1"), 0).state
        assertEquals("Wait 20 more seconds.", transition(restart, s, Transition.Complete("s2"), 10_000).error)
        s = transition(restart, s, Transition.Complete("s2"), 30_000).state
        assertEquals(StepStatus.done, status(restart, s, step("s2"), 30_000))
    }

    @Test fun `asks for a photo only on flagged steps and asks the user on mismatch`() {
        var s = start(restart, false)
        var t = 0L
        for (id in listOf("s1", "s2", "s3")) {
            t += 200_000
            s = transition(restart, s, Transition.Complete(id), t).state
        }
        assertNull(s.pendingVerify)
        s = transition(restart, s, Transition.Complete("s4"), t).state
        assertEquals("s4", s.pendingVerify)
        val miss = transition(restart, s, Transition.VerifyResult("s4", matches = false), t)
        assertTrue(miss.ask!!.endsWith("Is that right?"))
        assertFalse(isComplete(restart, miss.state))
        val ok = transition(restart, s, Transition.VerifyResult("s4", matches = false, userOverride = true), t)
        assertTrue(isComplete(restart, ok.state))
    }

    @Test fun `unknown steps and stray verify results are errors`() {
        val s = start(restart, false)
        assertEquals("Unknown step.", transition(restart, s, Transition.Complete("nope"), 0).error)
        assertEquals("This step is not waiting for a check.", transition(restart, s, Transition.VerifyResult("s1", true), 0).error)
    }
}
