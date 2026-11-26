package app.mendos.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import kotlinx.serialization.Serializable

class DecideRouteTest {
    @Serializable data class Want(val pipeline: Pipeline, val mode: HybridMode? = null)
    @Serializable data class Vec(val name: String, val ctx: RouteCtx, val expect: Want)

    private val vectors: List<Vec> = Fixtures.json.decodeFromString(Fixtures.vector("router.json"))
    private val ctx = vectors[0].ctx

    @Test fun `every router vector`() {
        assertTrue(vectors.isNotEmpty())
        val failures = vectors.mapNotNull { v ->
            val r = decideRoute(v.ctx)
            val ok = r.pipeline == v.expect.pipeline && (v.expect.mode == null || r.mode == v.expect.mode) && r.reason.length > 10
            if (ok) null else "${v.name}: got $r"
        }
        assertTrue(failures.isEmpty(), failures.joinToString("\n"))
    }

    @Test fun `the cloud kill switch behaves like being offline`() {
        val r = decideRoute(ctx.copy(needsLive = false), DEFAULT_ROUTER_CONFIG.copy(cloudKillSwitch = true))
        assertEquals(Route(Pipeline.hybrid, HybridMode.ONLY_ON_DEVICE, "No internet: answering with on-device Gemini Nano."), r)
    }

    @Test fun `never routes a sensitive photo to a cloud pipeline`() {
        for (onDevice in OnDeviceStatus.entries) for (online in listOf(true, false)) {
            val r = decideRoute(ctx.copy(needsLive = false, sensitivity = Sensitivity.raw_photo_sensitive, onDevice = onDevice, online = online))
            assertFalse(r.pipeline.name.startsWith("cloud"))
            if (r.pipeline == Pipeline.hybrid) assertEquals(HybridMode.ONLY_ON_DEVICE, r.mode)
        }
    }

    @Test fun `threshold comes from config`() {
        val r = decideRoute(ctx.copy(needsLive = false, uncertainty = 0.5), DEFAULT_ROUTER_CONFIG.copy(uncertaintyEscalateThreshold = 0.4))
        assertEquals(HybridMode.PREFER_IN_CLOUD, r.mode)
    }

    @Test fun `reason strings format numbers like JS`() {
        fun reason(u: Double) = decideRoute(ctx.copy(needsLive = false, uncertainty = u)).reason
        assertEquals("On-device answers disagreed (uncertainty 0.60); asking the cloud with scrubbed data.", reason(0.605)) // toFixed rounds the binary value
        assertEquals("On-device answers disagreed (uncertainty 0.61); asking the cloud with scrubbed data.", reason(0.615))
        assertEquals("On-device answers disagreed (uncertainty 1.00); asking the cloud with scrubbed data.", reason(1.0))
        assertEquals(
            "Request is about 4000 tokens, above the on-device limit of 3000.",
            decideRoute(ctx.copy(needsLive = false, approxTokens = 4000)).reason,
        )
        assertEquals(
            "On-device AI does not support \"pt-BR\"; using the cloud with scrubbed data.",
            decideRoute(ctx.copy(needsLive = false, language = "pt-BR")).reason,
        )
    }
}
