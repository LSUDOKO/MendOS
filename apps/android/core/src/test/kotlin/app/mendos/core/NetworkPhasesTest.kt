package app.mendos.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class NetworkPhasesTest {
    private val model = Fixtures.pack(DeviceType.router).faultModel
    private fun obs(vararg p: Pair<String, String>) = p.map { Observation(it.first, it.second) }

    @Test fun `starts at the power layer`() {
        assertEquals("power", currentPhase(model, emptyList()))
        assertTrue(nextNetworkStep(model, emptyList()).state is NbcState.Ask)
    }

    @Test fun `moves to the link layer once power is clean`() =
        assertEquals("link", currentPhase(model, obs("power_led" to "on")))

    @Test fun `amber WAN light with power on leads to WAN-layer checks`() {
        val s = nextNetworkStep(model, obs("power_led" to "on", "wan_port" to "yes", "wan_led" to "amber_or_red"))
        assertEquals("wan", s.phase)
        val st = s.state
        if (st is NbcState.Ask) assertEquals("wan", st.next.check.phase)
    }

    @Test fun `commits to the ISP outage when the provider confirms it`() {
        val s = nextNetworkStep(model, obs("power_led" to "on", "wan_port" to "yes", "wan_led" to "amber_or_red", "isp_status" to "outage")).state
        assertTrue(s is NbcState.Commit && s.faultId == "isp_outage", "$s")
    }

    @Test fun `it's actually fine - keeps proving the symptom, then commits`() {
        val base = obs("power_led" to "on", "other_devices" to "yes", "wan_port" to "yes", "wan_led" to "green")
        assertTrue(nextNetworkStep(model, base).state is NbcState.Ask)
        val done = nextNetworkStep(model, base + obs("got_ip" to "yes", "wifi_list" to "yes")).state
        assertTrue(done is NbcState.Commit && done.faultId == "client_only", "$done")
    }

    @Test fun `no power commits immediately to the power fault`() {
        val s = nextNetworkStep(model, obs("power_led" to "off")).state
        assertTrue(s is NbcState.Commit && s.faultId == "power", "$s")
    }
}
