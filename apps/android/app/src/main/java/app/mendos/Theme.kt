package app.mendos

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Same look as the web app: warm paper, pastel aurora light, white cards, black pill buttons.
object Mend {
    val Paper = Color(0xFFF2EFEB)
    val Paper2 = Color(0xFFE9E5DF)
    val Ink = Color(0xFF000000)
    val Stone = Color(0xFF8C8781)
    val Butter = Color(0xFFFFF06A)
    val Mist = Color(0xFFC9E7EE)
    val Lime = Color(0xFFE4EC93)
    val Blush = Color(0xFFFBD3DD)
    val Lilac = Color(0xFFE5DBF7)
    val Danger = Color(0xFFD1281E)
    val Ok = Color(0xFF4F8A2A)
    val Card = Color(0xD9FFFFFF)
}

@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
private fun variable(res: Int, w: Int) =
    Font(res, FontWeight(w), variationSettings = FontVariation.Settings(FontVariation.weight(w)))

private val Display = FontFamily(variable(R.font.bricolage, 400), variable(R.font.bricolage, 500), variable(R.font.bricolage, 600), variable(R.font.bricolage, 800))
private val Body = FontFamily(variable(R.font.instrument_sans, 400), variable(R.font.instrument_sans, 500), variable(R.font.instrument_sans, 600), variable(R.font.instrument_sans, 700))
val SerifFamily = FontFamily(Font(R.font.instrument_serif))

private val Type = Typography().let { t ->
    fun TextStyle.body() = copy(fontFamily = Body)
    t.copy(
        displaySmall = t.displaySmall.copy(fontFamily = Display, fontWeight = FontWeight.Medium, letterSpacing = (-1).sp),
        headlineMedium = t.headlineMedium.copy(fontFamily = Display, fontWeight = FontWeight.Medium, letterSpacing = (-0.6).sp),
        headlineSmall = t.headlineSmall.copy(fontFamily = Display, fontWeight = FontWeight.Medium, letterSpacing = (-0.4).sp),
        titleLarge = t.titleLarge.copy(fontFamily = Display, fontWeight = FontWeight.Medium),
        titleMedium = t.titleMedium.body(), titleSmall = t.titleSmall.body(),
        bodyLarge = t.bodyLarge.body(), bodyMedium = t.bodyMedium.body(), bodySmall = t.bodySmall.body(),
        labelLarge = t.labelLarge.body(), labelMedium = t.labelMedium.body(), labelSmall = t.labelSmall.body(),
    )
}

@Composable
fun MendTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Mend.Ink, onPrimary = Color.White,
            secondaryContainer = Mend.Butter, onSecondaryContainer = Mend.Ink,
            background = Mend.Paper, surface = Mend.Paper, onSurface = Mend.Ink, onSurfaceVariant = Mend.Stone,
            surfaceContainer = Mend.Card, surfaceContainerHighest = Mend.Card, surfaceContainerHigh = Color.White,
            outline = Mend.Ink, outlineVariant = Color(0xFFE1DDD6), error = Mend.Danger,
        ),
        typography = Type,
        shapes = Shapes(small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(24.dp), large = RoundedCornerShape(32.dp)),
        content = content,
    )
}

/** Soft colour light behind the whole screen. */
@Composable
fun Aurora(modifier: Modifier = Modifier) {
    Canvas(modifier.fillMaxSize().background(Mend.Paper).blur(90.dp)) {
        fun blob(c: Color, x: Float, y: Float, r: Float) =
            drawCircle(Brush.radialGradient(listOf(c, c.copy(alpha = 0f)), Offset(size.width * x, size.height * y), size.maxDimension * r), size.maxDimension * r, Offset(size.width * x, size.height * y))
        blob(Color(0xFFFFE455), 0.05f, 0.45f, 0.45f)
        blob(Color(0xFFF8C6DD), 1.0f, 0.05f, 0.4f)
        blob(Color(0xFFC8E4F4), 0.55f, 0.0f, 0.35f)
        blob(Color(0xFFE2D6FB), 0.9f, 0.95f, 0.35f)
    }
}

/** MendOS mark: four pastel petals closing into a black plus. */
@Composable
fun Mark(size: Dp = 36.dp) {
    Canvas(Modifier.size(size)) {
        val u = this.size.width / 64f
        fun petal(x: Float, y: Float, w: Float, h: Float, a: Color, b: Color) = drawRoundRect(
            Brush.linearGradient(listOf(a, b), Offset(x * u, y * u), Offset((x + w) * u, (y + h) * u)),
            Offset(x * u, y * u), Size(w * u, h * u), CornerRadius(10 * u),
        )
        petal(22f, 3f, 20f, 27f, Color(0xFFFFE455), Color(0xFFFFC46B))
        petal(34f, 22f, 27f, 20f, Color(0xFFF8C6DD), Color(0xFFE9A9D6))
        petal(22f, 34f, 20f, 27f, Color(0xFFC8E4F4), Color(0xFFA8C8F0))
        petal(3f, 22f, 27f, 20f, Color(0xFFE4EC93), Color(0xFFBFE0A0))
        drawRoundRect(Mend.Ink, Offset(27 * u, 17 * u), Size(10 * u, 30 * u), CornerRadius(5 * u))
        drawRoundRect(Mend.Ink, Offset(17 * u, 27 * u), Size(30 * u, 10 * u), CornerRadius(5 * u))
    }
}

/** White rounded card used for every section. */
@Composable
fun Panel(modifier: Modifier = Modifier, color: Color = Mend.Card, content: @Composable ColumnScope.() -> Unit) {
    Surface(modifier.fillMaxWidth(), shape = RoundedCornerShape(28.dp), color = color, shadowElevation = 0.dp) {
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
    }
}

/** Pastel icon tile, as in the web app. */
@Composable
fun Tile(tone: Color, size: Dp = 44.dp, content: @Composable BoxScope.() -> Unit) {
    Box(Modifier.size(size).background(tone, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center, content = content)
}

val FieldShape = RoundedCornerShape(18.dp)

@Composable
fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedContainerColor = Color.White, unfocusedContainerColor = Color(0xD9FFFFFF),
    focusedBorderColor = Mend.Ink, unfocusedBorderColor = Color(0xFFE1DDD6),
    focusedLabelColor = Mend.Ink, unfocusedLabelColor = Mend.Stone, cursorColor = Mend.Ink,
)

/** Small white status pill, as in the web app's top row. */
@Composable
fun Chip(text: String, dot: Color? = null, muted: Boolean = false) {
    Row(Modifier.background(Color(0xE6FFFFFF), RoundedCornerShape(50)).padding(horizontal = 12.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        if (dot != null) { Box(Modifier.size(8.dp).background(dot, RoundedCornerShape(50))); Spacer(Modifier.width(7.dp)) }
        Text(text, fontSize = 13.sp, color = if (muted) Mend.Stone else Mend.Ink, fontWeight = if (dot != null && !muted) FontWeight.SemiBold else FontWeight.Normal)
    }
}

/** Line icon for a device tile, drawn in code so no icon library is needed. */
@Composable
fun DeviceGlyph(kind: String, size: Dp = 20.dp) {
    Canvas(Modifier.size(size)) {
        val w = this.size.width
        val st = androidx.compose.ui.graphics.drawscope.Stroke(w * 0.09f, cap = androidx.compose.ui.graphics.StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round)
        fun line(x1: Float, y1: Float, x2: Float, y2: Float) = drawLine(Mend.Ink, Offset(x1 * w, y1 * w), Offset(x2 * w, y2 * w), st.width, androidx.compose.ui.graphics.StrokeCap.Round)
        when (kind) {
            "router" -> {
                for ((i, r) in listOf(0.46f, 0.30f, 0.14f).withIndex()) drawArc(Mend.Ink, 225f, 90f, false, Offset((0.5f - r) * w, (0.82f - r) * w - i * 0f), Size(2 * r * w, 2 * r * w), style = st)
                drawCircle(Mend.Ink, w * 0.06f, Offset(0.5f * w, 0.82f * w))
            }
            "washer" -> {
                drawRoundRect(Mend.Ink, Offset(0.14f * w, 0.08f * w), Size(0.72f * w, 0.84f * w), CornerRadius(0.12f * w), style = st)
                drawCircle(Mend.Ink, 0.2f * w, Offset(0.5f * w, 0.58f * w), style = st)
                drawCircle(Mend.Ink, 0.035f * w, Offset(0.3f * w, 0.24f * w))
            }
            "monitor" -> {
                drawRoundRect(Mend.Ink, Offset(0.08f * w, 0.14f * w), Size(0.84f * w, 0.56f * w), CornerRadius(0.08f * w), style = st)
                line(0.5f, 0.70f, 0.5f, 0.88f); line(0.32f, 0.88f, 0.68f, 0.88f)
            }
            "bike" -> {
                drawCircle(Mend.Ink, 0.17f * w, Offset(0.22f * w, 0.66f * w), style = st)
                drawCircle(Mend.Ink, 0.17f * w, Offset(0.78f * w, 0.66f * w), style = st)
                line(0.22f, 0.66f, 0.42f, 0.36f); line(0.42f, 0.36f, 0.66f, 0.36f); line(0.66f, 0.36f, 0.78f, 0.66f); line(0.42f, 0.36f, 0.52f, 0.66f); line(0.22f, 0.66f, 0.52f, 0.66f); line(0.34f, 0.28f, 0.46f, 0.28f)
            }
            else -> { line(0.5f, 0.2f, 0.5f, 0.8f); line(0.2f, 0.5f, 0.8f, 0.5f) }
        }
    }
}
