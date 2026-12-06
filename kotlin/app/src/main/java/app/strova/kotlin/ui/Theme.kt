package app.strova.kotlin.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val Violet = Color(0xFF8B5CF6)
val Pink = Color(0xFFEC4899)
val StrovaGradient = Brush.linearGradient(listOf(Violet, Pink))

private val Dark = darkColorScheme(
    primary = Violet, onPrimary = Color.White, secondary = Pink,
    background = Color(0xFF0C0B12), surface = Color(0xFF0C0B12), onBackground = Color(0xFFF4F3F8), onSurface = Color(0xFFF4F3F8),
    surfaceVariant = Color(0xFF1A1825), onSurfaceVariant = Color(0xFFA19DB3), surfaceContainer = Color(0xFF15131E),
    surfaceContainerHigh = Color(0xFF1E1B2A), outline = Color(0xFF2E2A3D), error = Color(0xFFF43F5E),
)
private val Light = lightColorScheme(
    primary = Violet, onPrimary = Color.White, secondary = Pink,
    background = Color(0xFFFAF9FD), surface = Color(0xFFFAF9FD), onBackground = Color(0xFF16141F), onSurface = Color(0xFF16141F),
    surfaceVariant = Color(0xFFEEEBF6), onSurfaceVariant = Color(0xFF615C73), surfaceContainer = Color(0xFFF2F0F8),
    surfaceContainerHigh = Color(0xFFE9E6F2), outline = Color(0xFFDCD8E8), error = Color(0xFFE11D48),
)

@Composable
fun StrovaTheme(mode: String, content: @Composable () -> Unit) {
    val dark = when (mode) { "dark" -> true; "light" -> false; else -> isSystemInDarkTheme() }
    val base = Typography()
    MaterialTheme(
        colorScheme = if (dark) Dark else Light,
        typography = base.copy(
            headlineMedium = TextStyle(fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.5).sp),
            titleLarge = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold),
            titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold),
        ),
        content = content,
    )
}

/** Gradients of the moods and music genres (from the web app). */
fun gradient(a: Long, b: Long) = Brush.linearGradient(listOf(Color(a), Color(b)))
