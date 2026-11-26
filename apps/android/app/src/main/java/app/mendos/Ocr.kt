package app.mendos

import android.graphics.Bitmap
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.tasks.await

/** ML Kit Text Recognition v2 (bundled model): reads error codes with no network. */
object Ocr {
    // Display codes like E24, OE, F21, 4E, UE, dE. Longest plausible token wins.
    private val CODE = Regex("""\b([A-Z]{1,2}\d{1,3}|\d[A-Z]|[A-Z]{2})\b""")

    suspend fun read(bitmap: Bitmap, known: Set<String>): String? {
        val text = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            .process(InputImage.fromBitmap(bitmap, 0)).await().text
        android.util.Log.i("MendOS.Ocr", "read ${text.length} chars")
        return findCode(text, known)
    }

    /** Prefers a code the repair pack knows; OCR often reads the letter O as zero ("0E" for "OE"). */
    fun findCode(text: String, known: Set<String> = emptySet()): String? {
        val tokens = Regex("""\b[A-Z0-9]{2,4}\b""").findAll(text.uppercase()).map { it.value }.toList()
        for (t in tokens) {
            if (t in known) return t
            val asLetter = t.replace('0', 'O')
            if (asLetter in known) return asLetter
        }
        return tokens.firstOrNull { CODE.matches(it) }
    }
}
