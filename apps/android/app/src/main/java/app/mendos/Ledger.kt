package app.mendos

import androidx.compose.runtime.mutableStateListOf

/** F6 Routing Ledger. `source` is only ever the SDK's inferenceSource, or OFFLINE_PACK / DETERMINISTIC when no SDK call ran. */
data class LedgerEntry(
    val ts: Long,
    val feature: String,
    val route: String,
    val requestedMode: String?,
    val source: String, // ON_DEVICE | IN_CLOUD | OFFLINE_PACK | DETERMINISTIC
    val reason: String,
    val bytesKept: Int,
    val bytesSent: Int,
    val latencyMs: Long,
    val schemaValid: Boolean?,
    val model: String?,
)

object Ledger {
    val entries = mutableStateListOf<LedgerEntry>()
    fun record(e: LedgerEntry) {
        entries.add(0, e)
        android.util.Log.i("MendOS.Ledger", "${e.source} ${e.feature} ${e.route} ${e.requestedMode ?: "-"} sent=${e.bytesSent}B ${e.latencyMs}ms valid=${e.schemaValid} :: ${e.reason}")
    }
}
