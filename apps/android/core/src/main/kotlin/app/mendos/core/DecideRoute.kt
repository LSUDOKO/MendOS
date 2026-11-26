@file:Suppress("EnumEntryName")

package app.mendos.core

import kotlinx.serialization.Serializable

@Serializable enum class Feature { diagnose, verify, explain, manual, finder, voice, packCompile }
@Serializable enum class OnDeviceStatus { available, downloadable, downloading, unavailable }
@Serializable enum class HybridMode { ONLY_ON_DEVICE, PREFER_ON_DEVICE, PREFER_IN_CLOUD, ONLY_IN_CLOUD }
@Serializable enum class Sensitivity { raw_photo_sensitive, scrubbed, `public` }
@Serializable enum class InputKind { text, image, pdf, audio }
@Serializable enum class Pipeline { hybrid, cloud_template, cloud_grounded, cloud_live, cloud_pdf, offline_pack, deterministic, defer_to_pro }

@Serializable
data class RouteCtx(
    val feature: Feature,
    val sensitivity: Sensitivity,
    val online: Boolean,
    val onDevice: OnDeviceStatus,
    val inputs: List<InputKind>,
    val needsTools: Boolean,
    val needsLive: Boolean,
    val language: String, // BCP-47
    val approxTokens: Int,
    val uncertainty: Double? = null, // 0..1, from R2
    val userConsentCloud: Boolean,
)

/** `mode` is set only (and always) for the `hybrid` pipeline. */
data class Route(val pipeline: Pipeline, val mode: HybridMode? = null, val reason: String)

data class RouterConfig(
    val onDeviceLanguages: List<String>,
    val onDeviceMaxTokens: Int,
    val uncertaintyEscalateThreshold: Double,
    val cloudKillSwitch: Boolean,
)

val DEFAULT_ROUTER_CONFIG = RouterConfig(
    onDeviceLanguages = listOf("en", "es", "ja", "de", "fr"), // Chrome on-device; Android validates en, ko
    onDeviceMaxTokens = 3000,
    uncertaintyEscalateThreshold = 0.6,
    cloudKillSwitch = false,
)

private fun base(lang: String) = lang.lowercase().split("-")[0]

private fun hybrid(mode: HybridMode, reason: String) = Route(Pipeline.hybrid, mode, reason)

/** Pure hybrid router. First matching rule wins; reasons are shown verbatim in the ledger. */
fun decideRoute(ctx: RouteCtx, cfg: RouterConfig = DEFAULT_ROUTER_CONFIG): Route {
    val online = ctx.online && !cfg.cloudKillSwitch
    val cloudOk = online && ctx.userConsentCloud
    val nano = ctx.onDevice == OnDeviceStatus.available

    // 1. Live voice coaching is cloud-only.
    if (ctx.needsLive) {
        return if (online) Route(Pipeline.cloud_live, reason = "Voice coaching uses the Gemini Live API, which runs in the cloud.")
        else Route(Pipeline.deterministic, reason = "Voice coach needs internet; reading steps aloud instead.")
    }

    // 2. PDFs, audio and tools are never on-device.
    if (InputKind.pdf in ctx.inputs || InputKind.audio in ctx.inputs || ctx.needsTools) {
        if (cloudOk) {
            if (InputKind.pdf in ctx.inputs) return Route(Pipeline.cloud_pdf, reason = "Manuals (PDF) can only be read by the cloud model.")
            if (ctx.feature == Feature.packCompile) return Route(Pipeline.cloud_template, reason = "Repair packs are compiled in the cloud from a server prompt template.")
            return Route(Pipeline.cloud_grounded, reason = "This needs live search or map data, which only the cloud has.")
        }
        return if (online) Route(Pipeline.deterministic, reason = "This needs the cloud, and you have not approved sending data.")
        else Route(Pipeline.offline_pack, reason = "No internet: using the offline repair pack instead.")
    }

    // 3. Sensitive raw photos never leave the device.
    if (ctx.sensitivity == Sensitivity.raw_photo_sensitive) {
        return if (nano) hybrid(HybridMode.ONLY_ON_DEVICE, "Photo contains private details; it never leaves this device.")
        else Route(Pipeline.offline_pack, reason = "Photo contains private details and on-device AI is not ready; using the offline pack.")
    }

    // 4. Offline.
    if (!online) {
        return if (nano) hybrid(HybridMode.ONLY_ON_DEVICE, "No internet: answering with on-device Gemini Nano.")
        else Route(Pipeline.offline_pack, reason = "No internet and no on-device model: using the offline repair pack.")
    }

    // 5. Language not supported on-device.
    if (base(ctx.language) !in cfg.onDeviceLanguages.map(::base)) {
        return hybrid(HybridMode.PREFER_IN_CLOUD, "On-device AI does not support \"${ctx.language}\"; using the cloud with scrubbed data.")
    }

    // 6. Too large for the on-device context window.
    if (ctx.approxTokens > cfg.onDeviceMaxTokens) {
        return hybrid(HybridMode.ONLY_IN_CLOUD, "Request is about ${ctx.approxTokens} tokens, above the on-device limit of ${cfg.onDeviceMaxTokens}.")
    }

    // 7. High uncertainty from on-device sampling.
    val u = ctx.uncertainty
    if (u != null && u >= cfg.uncertaintyEscalateThreshold) {
        return if (cloudOk) hybrid(HybridMode.PREFER_IN_CLOUD, "On-device answers disagreed (uncertainty ${toFixed2(u)}); asking the cloud with scrubbed data.")
        else Route(Pipeline.defer_to_pro, reason = "On-device answers disagreed (uncertainty ${toFixed2(u)}) and the cloud is not available; a professional can help.")
    }

    // 8. Default.
    return hybrid(
        HybridMode.PREFER_ON_DEVICE,
        if (nano) "On-device Gemini Nano is available." else "On-device AI is not available here; the SDK falls back to the cloud.",
    )
}
