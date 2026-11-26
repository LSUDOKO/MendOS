@file:Suppress("EnumEntryName")

package app.mendos.core

import kotlin.math.ceil
import kotlin.math.max

enum class StepStatus { locked, ready, waiting, needs_verify, done }

data class FsmState(
    val procedureId: String,
    val done: Map<String, Long>, // stepId → completed at (ms)
    val pendingVerify: String?,
    val confirmationsAccepted: Boolean,
)

fun start(proc: Procedure, confirmationsRequired: Boolean): FsmState =
    FsmState(proc.id, emptyMap(), null, !confirmationsRequired)

private fun lastDoneAt(state: FsmState, step: ProcedureStep): Long =
    step.requires.fold(0L) { m, r -> max(m, state.done[r] ?: 0L) }

/** A zero or missing wait means no wait (the TS check is truthy). */
private fun waitOf(step: ProcedureStep): Double? = step.waitSec?.takeIf { it != 0.0 }

@Suppress("UNUSED_PARAMETER")
fun status(proc: Procedure, state: FsmState, step: ProcedureStep, now: Long): StepStatus {
    if (step.id in state.done) return StepStatus.done
    if (state.pendingVerify == step.id) return StepStatus.needs_verify
    if (!state.confirmationsAccepted) return StepStatus.locked
    if (!step.requires.all { it in state.done }) return StepStatus.locked
    val w = waitOf(step)
    if (w != null && now - lastDoneAt(state, step) < w * 1000) return StepStatus.waiting
    return StepStatus.ready
}

fun secondsLeft(state: FsmState, step: ProcedureStep, now: Long): Int {
    val w = waitOf(step) ?: return 0
    return max(0.0, ceil((w * 1000 - (now - lastDoneAt(state, step))) / 1000)).toInt()
}

sealed class Transition {
    data object AcceptConfirmations : Transition()
    data class Complete(val stepId: String) : Transition()
    data class VerifyResult(val stepId: String, val matches: Boolean, val userOverride: Boolean = false) : Transition()
}

data class TransitionResult(val state: FsmState, val error: String? = null, val ask: String? = null)

/** R5: guarded transitions; photo verification only for steps flagged `verify`. */
fun transition(proc: Procedure, state: FsmState, t: Transition, now: Long): TransitionResult {
    val stepId = when (t) {
        Transition.AcceptConfirmations -> return TransitionResult(state.copy(confirmationsAccepted = true))
        is Transition.Complete -> t.stepId
        is Transition.VerifyResult -> t.stepId
    }
    val step = proc.steps.find { it.id == stepId } ?: return TransitionResult(state, error = "Unknown step.")

    if (t is Transition.Complete) {
        return when (status(proc, state, step, now)) {
            StepStatus.locked -> TransitionResult(state, error = "Finish the earlier steps first.")
            StepStatus.waiting -> TransitionResult(state, error = "Wait ${secondsLeft(state, step, now)} more seconds.")
            StepStatus.done -> TransitionResult(state)
            else ->
                if (step.verify != Verify.none) TransitionResult(state.copy(pendingVerify = step.id))
                else TransitionResult(state.copy(done = state.done + (step.id to now)))
        }
    }

    // verify_result
    t as Transition.VerifyResult
    if (state.pendingVerify != step.id) return TransitionResult(state, error = "This step is not waiting for a check.")
    if (t.matches || t.userOverride) {
        return TransitionResult(state.copy(pendingVerify = null, done = state.done + (step.id to now)))
    }
    // Perception and task model disagree: ask the user rather than asserting an error.
    return TransitionResult(state, ask = "It doesn't look like \"${step.expect ?: "the expected state"}\" yet. Is that right?")
}

fun isComplete(proc: Procedure, state: FsmState): Boolean = proc.steps.all { it.id in state.done }
