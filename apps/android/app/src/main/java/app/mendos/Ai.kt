package app.mendos

import app.mendos.core.DeviceType
import app.mendos.core.DiagnosisCard
import app.mendos.core.HazardClass
import com.google.firebase.Firebase
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.ai
import com.google.firebase.ai.ondevice.FirebaseAIOnDevice
import com.google.firebase.ai.ondevice.OnDeviceModelStatus
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.remoteconfig.remoteConfig
import kotlinx.serialization.json.Json

/** Firebase AI Logic hybrid inference. The badge comes only from response.inferenceSource. */
object Ai {
    private val json = Json { ignoreUnknownKeys = true }

    private const val PROMPT = """You help diagnose broken home electronics. Look at the inputs and reply ONLY with JSON matching the schema.
Use short faultIds in snake_case. Probabilities must sum to about 1. If the device may be working normally, set healthyPossible true.
Propose the hazard class honestly; when unsure use UNKNOWN."""

    private val DEVICES = DeviceType.entries.map { it.name }
    private val HAZARDS = HazardClass.entries.map { it.name }

    // Same shape as packages/shared-core/src/schemas/diagnosis.ts.
    private val schema = Schema.obj(
        mapOf(
            "deviceType" to Schema.enumeration(DEVICES),
            "component" to Schema.string(),
            "symptomSummary" to Schema.string(),
            "observations" to Schema.array(Schema.obj(mapOf("key" to Schema.string(), "value" to Schema.string())), maxItems = 8),
            "hypotheses" to Schema.array(
                Schema.obj(mapOf("faultId" to Schema.string(), "probability" to Schema.double(minimum = 0.0, maximum = 1.0))),
                minItems = 1, maxItems = 5,
            ),
            "hazardProposal" to Schema.enumeration(HAZARDS),
            "confidence" to Schema.enumeration(listOf("low", "medium", "high")),
            "missingInfo" to Schema.array(Schema.string(), maxItems = 4),
            "healthyPossible" to Schema.boolean(),
        ),
    )

    suspend fun status(): String = try {
        when (FirebaseAIOnDevice.checkStatus()) {
            OnDeviceModelStatus.AVAILABLE -> "available"
            OnDeviceModelStatus.DOWNLOADABLE -> "downloadable"
            OnDeviceModelStatus.DOWNLOADING -> "downloading"
            else -> "unavailable"
        }
    } catch (e: Exception) {
        android.util.Log.w("MendOS.Ai", "checkStatus failed", e); "unavailable"
    }

    data class Result(val card: DiagnosisCard, val source: String, val model: String?)

    /** One hybrid call; retries once on schema-invalid output, then returns null so the caller falls back. */
    suspend fun diagnose(mode: String, facts: String): Result? {
        val modelName = Firebase.remoteConfig.getString("cloud_model_fast").ifBlank { "gemini-3.5-flash-lite" }
        val model = Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = schema
                temperature = 0.2f
            },
            onDeviceConfig = OnDeviceConfig(mode = InferenceMode.valueOfMode(mode)),
        )
        repeat(2) { attempt ->
            val res = model.generateContent("$PROMPT\nFacts: $facts")
            val card = runCatching { json.decodeFromString<DiagnosisCard>(res.text.orEmpty()) }.getOrNull()
            if (card != null && valid(card)) {
                val src = if (res.inferenceSource == InferenceSource.ON_DEVICE) "ON_DEVICE" else "IN_CLOUD"
                return Result(card, src, if (src == "IN_CLOUD") modelName else "gemini-nano")
            }
            android.util.Log.w("MendOS.Ai", "Schema-invalid output (attempt ${attempt + 1})")
        }
        return null
    }

    private fun valid(c: DiagnosisCard) =
        // Enum fields (deviceType, hazardProposal, confidence) are already checked by decoding.
        c.hypotheses.size in 1..5 &&
            c.hypotheses.all { it.probability in 0.0..1.0 } && c.observations.size <= 8 && c.missingInfo.size <= 4 &&
            c.component.length <= 80 && c.symptomSummary.length <= 160

    private fun InferenceMode.Companion.valueOfMode(m: String) = when (m) {
        "ONLY_ON_DEVICE" -> InferenceMode.ONLY_ON_DEVICE
        "PREFER_IN_CLOUD" -> InferenceMode.PREFER_IN_CLOUD
        "ONLY_IN_CLOUD" -> InferenceMode.ONLY_IN_CLOUD
        else -> InferenceMode.PREFER_ON_DEVICE
    }
}
