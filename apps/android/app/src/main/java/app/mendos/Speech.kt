package app.mendos

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

/** Reads steps aloud with the on-device TextToSpeech engine; works offline. */
class Speech(ctx: Context) {
    private var ready = false
    private lateinit var tts: TextToSpeech
    // The language can only be set once the engine is bound, so it is set in the init callback.
    init { tts = TextToSpeech(ctx) { status -> ready = status == TextToSpeech.SUCCESS; if (ready) tts.language = Locale.US } }
    fun say(text: String) { if (ready) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "mendos") }
    fun close() = tts.shutdown()
}
