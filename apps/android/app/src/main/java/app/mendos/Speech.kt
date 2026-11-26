package app.mendos

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

/** Reads steps aloud with the on-device TextToSpeech engine; works offline. */
class Speech(ctx: Context) {
    private var ready = false
    private val tts = TextToSpeech(ctx) { ready = it == TextToSpeech.SUCCESS }.apply { language = Locale.US }
    fun say(text: String) { if (ready) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "mendos") }
    fun close() = tts.shutdown()
}
