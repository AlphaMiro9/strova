package app.strova.kotlin.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Colours of the Strova web app (www/styles.css)
val Violet = Color(0xFF8B5CF6)
val Pink = Color(0xFFF472B6)
val Orange = Color(0xFFFB923C)
/** --grad: violet → pink → orange, 135° */
val StrovaGradient = Brush.linearGradient(0f to Violet, .55f to Pink, 1f to Orange)

private val Dark = darkColorScheme(
    primary = Violet, onPrimary = Color.White, secondary = Pink, tertiary = Orange,
    background = Color(0xFF0C0B12), surface = Color(0xFF0C0B12), onBackground = Color(0xFFF3F1FA), onSurface = Color(0xFFF3F1FA),
    surfaceVariant = Color(0xFF1A1924), onSurfaceVariant = Color(0xFFA9A5BD), surfaceContainer = Color(0xFF13121B),
    surfaceContainerLow = Color(0xFF13121B), surfaceContainerHigh = Color(0xFF1A1924), surfaceContainerHighest = Color(0xFF221F2E),
    secondaryContainer = Color(0x338B5CF6), onSecondaryContainer = Color(0xFFF3F1FA),
    outline = Color(0xFF2A2833), outlineVariant = Color(0xFF22202B), error = Color(0xFFF87171),
)
private val Light = lightColorScheme(
    primary = Violet, onPrimary = Color.White, secondary = Pink, tertiary = Orange,
    background = Color(0xFFF7F5FC), surface = Color(0xFFF7F5FC), onBackground = Color(0xFF17142A), onSurface = Color(0xFF17142A),
    surfaceVariant = Color(0xFFEDEAF5), onSurfaceVariant = Color(0xFF5A5570), surfaceContainer = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFFFFFFF), surfaceContainerHigh = Color(0xFFF0EDF7), surfaceContainerHighest = Color(0xFFE8E4F1),
    secondaryContainer = Color(0x248B5CF6), onSecondaryContainer = Color(0xFF17142A),
    outline = Color(0xFFDCD8E6), outlineVariant = Color(0xFFE6E2EF), error = Color(0xFFDC2626),
)

/** true while the dark design is shown */
val LocalDark = staticCompositionLocalOf { true }

@Composable
fun StrovaTheme(mode: String, content: @Composable () -> Unit) {
    val dark = when (mode) { "dark" -> true; "light" -> false; else -> isSystemInDarkTheme() }
    val base = Typography()
    CompositionLocalProvider(LocalDark provides dark) {
        MaterialTheme(
            colorScheme = if (dark) Dark else Light,
            typography = base.copy(
                headlineMedium = TextStyle(fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.5).sp),
                titleLarge = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.2).sp),
                titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold),
            ),
            content = content,
        )
    }
}

/** The Strova logo (www/icons/icon.svg): gradient tile with play symbol and sound arc. */
@Composable
fun StrovaLogo(size: Dp, modifier: Modifier = Modifier) {
    Canvas(modifier.size(size)) {
        val s = this.size.width / 512f
        drawRoundRect(Color(0xFF0C0B12), cornerRadius = CornerRadius(120 * s))
        drawRoundRect(
            Brush.linearGradient(0f to Violet, .55f to Pink, 1f to Orange, start = Offset(40 * s, 40 * s), end = Offset(472 * s, 472 * s)),
            topLeft = Offset(40 * s, 40 * s), size = Size(432 * s, 432 * s), cornerRadius = CornerRadius(100 * s),
        )
        val play = Path().apply {
            moveTo(206 * s, 160 * s)
            cubicTo(197 * s, 155 * s, 186 * s, 161 * s, 186 * s, 172 * s)
            lineTo(186 * s, 340 * s)
            cubicTo(186 * s, 351 * s, 197 * s, 357 * s, 206 * s, 352 * s)
            lineTo(350 * s, 268 * s)
            cubicTo(359 * s, 263 * s, 359 * s, 249 * s, 350 * s, 244 * s)
            close()
        }
        drawPath(play, Color.White)
        drawArc(
            Color.White.copy(alpha = .55f), startAngle = 138.2f, sweepAngle = 83.6f, useCenter = false,
            topLeft = Offset(105.4f * s, 136 * s), size = Size(240 * s, 240 * s),
            style = Stroke(22 * s, cap = StrokeCap.Round),
        )
    }
}

/** „Strova“ in the brand gradient, next to the logo – like the web app's top bar. */
@Composable
fun Brand(modifier: Modifier = Modifier) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        StrovaLogo(30.dp)
        Text("Strova", style = TextStyle(brush = StrovaGradient, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.5).sp))
    }
}

/** .btn.primary – pill with the brand gradient. */
@Composable
fun GradButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    contentPadding: PaddingValues = PaddingValues(horizontal = 18.dp),
    onGradient: Boolean = false, // on a gradient card: white pill with violet text
    content: @Composable RowScope.() -> Unit,
) {
    Row(
        modifier.heightIn(min = 42.dp).clip(CircleShape).then(if (onGradient) Modifier.background(Color.White) else Modifier.background(StrovaGradient)).alpha(if (enabled) 1f else .5f)
            .clickable(enabled = enabled, onClick = onClick).padding(contentPadding),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center,
    ) {
        CompositionLocalProvider(LocalContentColor provides if (onGradient) Color(0xFF5B21B6) else Color.White) {
            androidx.compose.material3.ProvideTextStyle(TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 14.sp)) { content() }
        }
    }
}

/** .chip / .chip.active */
@Composable
fun StrovaChip(label: String, selected: Boolean, onClick: () -> Unit) {
    val c = MaterialTheme.colorScheme
    val dark = LocalDark.current
    val surface = if (dark) Color.White.copy(alpha = .055f) else Color(0xFF1E143C).copy(alpha = .045f)
    val border = if (dark) Color.White.copy(alpha = .09f) else Color(0xFF1E143C).copy(alpha = .1f)
    Box(
        Modifier.clip(CircleShape)
            .then(if (selected) Modifier.background(StrovaGradient) else Modifier.background(surface).border(1.dp, border, CircleShape))
            .clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp),
    ) {
        Text(label, color = if (selected) Color.White else c.onSurface, fontWeight = FontWeight.Medium, fontSize = 14.sp, maxLines = 1)
    }
}

/** .bg-glow – soft violet/pink light in the top right corner. */
fun Modifier.strovaGlow(dark: Boolean): Modifier = drawBehind {
    val a = if (dark) 1f else .6f
    val w = size.width
    drawCircle(Brush.radialGradient(listOf(Violet.copy(alpha = .22f * a), Color.Transparent), center = Offset(w * .85f, 0f), radius = w * .75f), radius = w * .75f, center = Offset(w * .85f, 0f))
    drawCircle(Brush.radialGradient(listOf(Pink.copy(alpha = .13f * a), Color.Transparent), center = Offset(w * .55f, w * .35f), radius = w * .55f), radius = w * .55f, center = Offset(w * .55f, w * .35f))
}

@Composable
fun GlowBackground(content: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).strovaGlow(LocalDark.current)) { content() }
}

/** Gradients of the moods and music genres (from the web app). */
fun gradient(a: Long, b: Long) = Brush.linearGradient(listOf(Color(a), Color(b)))
