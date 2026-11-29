package app.mendos

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mendos.core.*
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.remoteconfig.remoteConfig
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray

private val Accent = Mend.Ok
private val BadgeColors = mapOf(
    "ON_DEVICE" to Mend.Lime, "IN_CLOUD" to Mend.Mist, "OFFLINE_PACK" to Mend.Lilac, "DETERMINISTIC" to Mend.Paper2,
)
private val DEVICES = listOf(
    DeviceType.router to "Wi-Fi or internet", DeviceType.washer to "Washing machine", DeviceType.monitor to "Screen won't turn on",
    DeviceType.bike to "Bike brakes or gears", DeviceType.other to "Something else",
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val packs = assets.list("").orEmpty().filter { it.endsWith(".json") }
            .map { parsePack(assets.open(it).bufferedReader().readText()) }
        val speech = Speech(this)
        setContent { MendTheme { Box(Modifier.fillMaxSize()) { Aurora(); App(packs, speech) } } }
    }
}

private fun isOnline(ctx: Context): Boolean {
    val cm = ctx.getSystemService(ConnectivityManager::class.java)
    return cm.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
}

/** What the user typed; immutable once Diagnose is pressed. */
data class Form(val device: DeviceType, val symptom: String, val errorCode: String, val goal: String)

/** One diagnosis attempt: either a model card with its real source, or the offline pack. */
data class Outcome(val card: DiagnosisCard?, val source: String, val reason: String)

@Composable
private fun App(packs: List<RepairPack>, speech: Speech) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var online by remember { mutableStateOf(isOnline(ctx)) }
    var nano by remember { mutableStateOf("checking") }
    var uid by remember { mutableStateOf<String?>(null) }
    var history by remember { mutableStateOf<List<Repairs.Row>>(emptyList()) }
    var device by remember { mutableStateOf(DeviceType.router) }
    var symptom by remember { mutableStateOf("") }
    var errorCode by remember { mutableStateOf("") }
    var goal by remember { mutableStateOf("") }
    var receipt by remember { mutableStateOf<Pair<Form, TrustReceipt>?>(null) }
    var busy by remember { mutableStateOf(false) }
    var form by remember { mutableStateOf<Form?>(null) }
    var outcome by remember { mutableStateOf<Outcome?>(null) }
    var showLedger by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        nano = Ai.status()
        android.util.Log.i("MendOS", "FirebaseAIOnDevice.checkStatus() = $nano")
        while (true) {
            online = isOnline(ctx)
            // Sign-in retries until it works, so a phone that starts offline still syncs later.
            if (uid == null && online) uid = runCatching { (Firebase.auth.currentUser ?: Firebase.auth.signInAnonymously().await().user)?.uid }
                .onFailure { android.util.Log.w("MendOS", "Anonymous sign-in failed: ${it.message}") }.getOrNull()
            delay(3000)
        }
    }
    DisposableEffect(uid) { val stop = Repairs.watch { history = it }; onDispose { stop?.invoke() } }

    val pack = packs.firstOrNull { it.device.category == device } ?: packFor(device, packs)
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bmp ->
        if (bmp != null) scope.launch {
            val known = pack?.errorCodes?.map { it.code }?.toSet().orEmpty()
            val code = runCatching { Ocr.read(bmp, known) }
                .onFailure { android.util.Log.w("MendOS.Ocr", "OCR failed: ${it.message}") }.getOrNull()
            code?.let { errorCode = it }
            val reason = if (code != null) "Error code $code read on this phone with ML Kit; the photo never left the device."
                else "No error code found in the photo (ML Kit on this phone); the photo never left the device."
            Ledger.record(LedgerEntry(System.currentTimeMillis(), "ocr", "deterministic", null, "DETERMINISTIC",
                reason, bmp.byteCount, 0, 0, null, null))
        }
    }

    fun facts(f: Form, p: RepairPack?) = buildJsonObject {
        put("symptom", f.symptom); put("device", f.device.name); put("ledCadence", "not given")
        put("errorCode", f.errorCode.ifBlank { "none" })
        p?.let { pk -> putJsonArray("useFaultIdsFrom") { pk.faultModel.faults.forEach { add(JsonPrimitive(it.id)) } } }
    }

    fun offline(f: Form, why: String) {
        form = f; outcome = Outcome(null, "OFFLINE_PACK", why)
        Ledger.record(LedgerEntry(System.currentTimeMillis(), "diagnose", "offline_pack", null, "OFFLINE_PACK", why, 0, 0, 0, null, null))
    }

    fun runModel(f: Form, mode: HybridMode, reason: String) = scope.launch {
        busy = true
        val payload = scrub(facts(f, pack).toString())
        val t0 = System.currentTimeMillis()
        val res = runCatching { Ai.diagnose(mode.name, payload.text) }
            .onFailure { android.util.Log.e("MendOS.Ai", "diagnose failed", it) }.getOrNull()
        val ms = System.currentTimeMillis() - t0
        busy = false
        if (res == null) return@launch offline(f, "AI did not return a valid answer; using the offline repair pack.")
        form = f; outcome = Outcome(res.card, res.source, reason)
        Ledger.record(LedgerEntry(System.currentTimeMillis(), "diagnose", "hybrid", mode.name, res.source, reason,
            0, payload.text.toByteArray().size, ms, true, res.model))
    }

    fun diagnose() {
        val f = Form(device, symptom.trim(), errorCode.trim(), goal.trim())
        val text = facts(f, pack).toString()
        val route = decideRoute(RouteCtx(
            Feature.diagnose, Sensitivity.scrubbed, online && !Firebase.remoteConfig.getBoolean("cloud_kill_switch"),
            OnDeviceStatus.entries.firstOrNull { it.name == nano } ?: OnDeviceStatus.unavailable,
            listOf(InputKind.text), false, false, "en", text.length / 4, null, true,
        ))
        when {
            route.pipeline != Pipeline.hybrid -> offline(f, route.reason)
            route.mode == HybridMode.ONLY_ON_DEVICE -> runModel(f, HybridMode.ONLY_ON_DEVICE, route.reason)
            else -> { // may reach the cloud: show the Trust Receipt first
                val s = scrub(text)
                receipt = f to buildTrustReceipt(kotlinx.serialization.json.Json.parseToJsonElement(s.text), s.findings, emptyList())
                pendingRoute = route
            }
        }
    }

    Column(Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Mark(30.dp)
            Spacer(Modifier.width(10.dp))
            Text("MendOS", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, modifier = Modifier.semantics { heading() })
        }
        @OptIn(ExperimentalLayoutApi::class)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Chip(if (online) "Online" else "Offline", dot = if (online) Accent else Color(0xFFE0A000))
            Chip("Gemini Nano on this phone: $nano", dot = if (nano == "available") Accent else Color(0xFFE0A000), muted = true)
            Chip("Cloud model: ${Firebase.remoteConfig.getString("cloud_model_fast")}", muted = true)
        }

        if (outcome == null) {
            Text("What needs fixing?", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.semantics { heading() })
            Text("MendOS works on your phone, even when the Wi-Fi is the broken thing.", style = MaterialTheme.typography.titleLarge, color = Mend.Stone)
            val tones = listOf(Mend.Butter, Mend.Mist, Mend.Lime, Mend.Blush, Mend.Lilac)
            DEVICES.chunked(2).forEachIndexed { row, pair ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    pair.forEachIndexed { i, (d, label) ->
                        val sel = device == d
                        Surface({ device = d }, Modifier.weight(1f).height(76.dp), shape = RoundedCornerShape(20.dp), color = Color.White,
                            border = if (sel) androidx.compose.foundation.BorderStroke(1.5.dp, Mend.Ink) else null) {
                            Row(Modifier.padding(horizontal = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text(label, Modifier.weight(1f), fontSize = 15.sp, lineHeight = 18.sp)
                                Tile(tones[(row * 2 + i) % tones.size], 40.dp) { DeviceGlyph(d.name) }
                            }
                        }
                    }
                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                }
            }
            OutlinedTextField(symptom, { symptom = it }, Modifier.fillMaxWidth(), shape = FieldShape, colors = fieldColors(), label = { Text("What is happening?") }, minLines = 3)
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(errorCode, { errorCode = it }, Modifier.weight(1f), shape = FieldShape, colors = fieldColors(), label = { Text("Error code (optional)") },
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters), singleLine = true)
                Spacer(Modifier.width(8.dp))
                OutlinedButton({ camera.launch(null) }) { Text("Scan code") }
            }
            OutlinedTextField(goal, { goal = it }, Modifier.fillMaxWidth(), shape = FieldShape, colors = fieldColors(), label = { Text("What do you want to do? (optional)") }, singleLine = true)
            Button({ diagnose() }, Modifier.fillMaxWidth().height(56.dp), enabled = symptom.isNotBlank() && !busy) {
                Text(if (busy) "Asking Gemini…" else "Diagnose", fontSize = 18.sp)
            }
        } else {
            Result(form!!, outcome!!, pack, speech, onLogged = { faultId, fixed ->
                val p = pack ?: return@Result
                Repairs.log(form!!.device.name, faultId, p.faultModel.faults.first { it.id == faultId }.label, form!!.symptom, fixed, p.replacementPriceUsd)
            })
            OutlinedButton({ outcome = null; form = null }) { Text("New repair") }
        }

        TextButton({ showLedger = !showLedger }) { Text(if (showLedger) "Hide how answers were made" else "How answers were made (${Ledger.entries.size})") }
        if (showLedger) Ledger.entries.forEach { e ->
            Panel {
                Row(verticalAlignment = Alignment.CenterVertically) { Badge(e.source); Spacer(Modifier.width(8.dp)); Text("${e.feature} · ${e.route}${e.requestedMode?.let { " · $it" } ?: ""}", fontSize = 13.sp) }
                Text(e.reason, fontSize = 13.sp)
                Text("sent ${e.bytesSent} B · ${e.latencyMs} ms${e.model?.let { " · $it" } ?: ""}${e.schemaValid?.let { if (it) " · schema valid" else "" } ?: ""}", color = Color.Gray, fontSize = 12.sp)
            }
        }

        Text("Repair history", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
        if (history.isEmpty()) Text("No repairs logged yet.", color = Color.Gray)
        history.take(10).forEach { Text("${it.label} · ${it.category} · ${it.outcome.replace('_', ' ')} · ${it.platform} · ${if (it.synced) "synced" else "pending sync"}", fontSize = 14.sp) }
        Text("MendOS gives general guidance for low-risk repairs. It is not a substitute for a qualified technician.", color = Color.Gray, fontSize = 12.sp)
    }

    receipt?.let { (f, r) ->
        AlertDialog(
            onDismissRequest = { receipt = null },
            title = { Text("Before anything leaves this phone") },
            text = { Column(Modifier.verticalScroll(rememberScrollState())) {
                Text("Destination: ${r.destination}")
                Text("Kept on this phone: ${r.keptOnDevice.ifEmpty { listOf("nothing secret found") }.joinToString("; ")}")
                Spacer(Modifier.height(8.dp))
                Text("Will send (${r.bytesSent} bytes):", fontWeight = FontWeight.SemiBold)
                Text(r.willSend.toString(), fontSize = 12.sp)
            } },
            confirmButton = { Button({ receipt = null; runModel(f, pendingRoute!!.mode!!, pendingRoute!!.reason) }) { Text("Send") } },
            dismissButton = { TextButton({ receipt = null; offline(f, "You chose not to send anything to the cloud; using the offline repair pack.") }) { Text("Cancel") } },
        )
    }
}

private var pendingRoute: Route? = null

@Composable
private fun Badge(source: String) {
    val label = when (source) { "ON_DEVICE" -> "ON-DEVICE · Nano"; "IN_CLOUD" -> "CLOUD · Gemini"; "OFFLINE_PACK" -> "OFFLINE PACK"; else -> "RULES" }
    Text(label, color = Mend.Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
        modifier = Modifier.background(BadgeColors[source] ?: Color.Gray, RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 2.dp))
}

/** Blend the model's hypotheses into the pack priors as soft evidence, as the web app does. */
private fun withModelPrior(model: FaultModel, card: DiagnosisCard?): FaultModel {
    if (card == null) return model
    val p = card.hypotheses.associate { it.faultId to it.probability }
    return model.copy(faults = model.faults.map { it.copy(prior = it.prior * (0.5 + (p[it.id] ?: 0.0))) })
}

@Composable
private fun Result(form: Form, outcome: Outcome, pack: RepairPack?, speech: Speech, onLogged: (String, Boolean) -> Unit) {
    val card = outcome.card
    val safety = remember(form, card) {
        val extra = runCatching { kotlinx.serialization.json.Json.decodeFromString<List<String>>(Firebase.remoteConfig.getString("hazard_locked_classes")) }.getOrDefault(emptyList())
        evaluate(SafetyInput(Intent(form.device, form.goal.ifBlank { null }, form.goal.ifBlank { null }),
            listOf(form.symptom, form.goal, card?.symptomSummary.orEmpty(), card?.component.orEmpty()), card?.hazardProposal, extra))
    }
    var obs by remember { mutableStateOf(listOf<Observation>()) }
    val threshold = Firebase.remoteConfig.getDouble("commit_threshold").takeIf { it > 0 } ?: 0.75
    val model = remember(pack, card) { pack?.let { withModelPrior(it.faultModel, card) } }
    val state = model?.let { if (pack!!.device.category == DeviceType.router) nextNetworkStep(it, obs, threshold).state else nextStep(it, obs, threshold) }
    val label = { id: String -> pack?.faultModel?.faults?.firstOrNull { it.id == id }?.label ?: id }
    val code = pack?.let { p -> form.errorCode.takeIf { it.isNotBlank() }?.let { lookupErrorCode(p, it) } }

    Panel {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(card?.symptomSummary ?: "Diagnosis from the offline repair pack", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
            Badge(outcome.source)
        }
        Text(outcome.reason, color = Color.Gray, fontSize = 13.sp)
        code?.let { Text("Error ${it.code}: ${it.meaning}", fontWeight = FontWeight.Medium) }
        card?.hypotheses?.forEach { h ->
            Text(label(h.faultId), fontSize = 14.sp)
            LinearProgressIndicator(progress = { h.probability.toFloat() }, Modifier.fillMaxWidth().height(8.dp), color = Mend.Ink, trackColor = Color(0x12000000), strokeCap = androidx.compose.ui.graphics.StrokeCap.Round, gapSize = 0.dp, drawStopIndicator = {})
        }
    }

    when {
        safety is SafetyDecision.Locked -> Panel(color = Color(0xFFFFE6E4)) {
            Column {
                Text("Stop — call a qualified professional", color = Color(0xFFA3241A), fontWeight = FontWeight.Bold, fontSize = 18.sp)
                Text(safety.reason)
                safety.emergency?.let { Text(it, fontWeight = FontWeight.Bold) }
                Text("MendOS does not show DIY steps for this. Locked by rule (${safety.hazardClass}).", color = Color.Gray, fontSize = 12.sp)
            }
        }
        pack == null || model == null -> Text("No repair pack for this device yet.")
        state is NbcState.Ask -> Panel {
            Text("Next check", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
            Text(state.next.check.question, fontSize = 17.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton({ speech.say(state.next.check.question) }) { Text("Read aloud") }
            }
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                state.next.check.results.forEach { r -> Button({ obs = obs + Observation(state.next.check.id, r) }) { Text(r.replace('_', ' ')) } }
            }
            Text("Still possible: " + state.remaining.take(3).joinToString { "${label(it.faultId)} ${(it.probability * 100).toInt()}%" }, color = Color.Gray, fontSize = 13.sp)
        }
        else -> {
            val top = when (state) { is NbcState.Commit -> state.faultId; is NbcState.Exhausted -> state.remaining.first().faultId; else -> null }!!
            Steps(top, label(top), pack, safety as SafetyDecision.Unlocked, speech, onLogged)
        }
    }
}

@Composable
private fun Steps(faultId: String, faultLabel: String, pack: RepairPack, safety: SafetyDecision.Unlocked, speech: Speech, onLogged: (String, Boolean) -> Unit) {
    val proc = pack.procedures.firstOrNull { it.faultId == faultId }
    var fsm by remember(proc) { mutableStateOf(proc?.let { start(it, safety.confirmations.isNotEmpty()) }) }
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var logged by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { while (true) { now = System.currentTimeMillis(); delay(500) } }

    Panel {
        Text("Most likely:", color = Mend.Stone)
        Text(faultLabel, fontFamily = SerifFamily, fontSize = 30.sp, lineHeight = 32.sp, modifier = Modifier.semantics { heading() })
        if (proc == null || fsm == null) { Text("No guided steps for this cause; a repair café or professional can help."); return@Panel }
        val s = fsm!!
        if (!s.confirmationsAccepted) {
            Text("Before you start:", fontWeight = FontWeight.Medium)
            safety.confirmations.forEach { Text("• $it") }
            Button({ fsm = transition(proc, s, Transition.AcceptConfirmations, now).state }) { Text("I have done these — show the steps") }
            return@Panel
        }
        Text(proc.title, fontWeight = FontWeight.Medium)
        proc.steps.forEachIndexed { i, step ->
            val st = status(proc, s, step, now)
            Column(Modifier.fillMaxWidth().background(if (st == StepStatus.ready) Color.White else Color.Transparent, RoundedCornerShape(16.dp)).padding(8.dp)) {
                Text("${i + 1}. ${step.text}", color = if (st == StepStatus.done) Color.Gray else Color.Unspecified)
                when (st) {
                    StepStatus.ready -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button({ fsm = transition(proc, s, Transition.Complete(step.id), now).state }) { Text("Done") }
                        OutlinedButton({ speech.say(step.text) }) { Text("Read aloud") }
                    }
                    StepStatus.waiting -> Text("Wait ${secondsLeft(s, step, now)} s", color = Color(0xFF9A5B00))
                    StepStatus.needs_verify -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Does it look like: ${step.expect}?", Modifier.weight(1f))
                        Button({ fsm = transition(proc, s, Transition.VerifyResult(step.id, true), now).state }) { Text("Yes") }
                        OutlinedButton({ fsm = transition(proc, s, Transition.VerifyResult(step.id, false, userOverride = true), now).state }) { Text("No") }
                    }
                    StepStatus.done -> Text("done", color = Accent, fontSize = 12.sp)
                    StepStatus.locked -> {}
                }
            }
        }
        if (isComplete(proc, s)) {
            if (logged) Text("Saved to your repair history.", color = Accent)
            else {
                Text("Is it fixed?", fontWeight = FontWeight.SemiBold)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button({ onLogged(faultId, true); logged = true }) { Text("Yes, fixed") }
                    OutlinedButton({ onLogged(faultId, false); logged = true }) { Text("Not fixed") }
                }
            }
        }
    }
}
