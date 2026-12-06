package app.strova.kotlin.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.strova.kotlin.BuildConfig
import app.strova.kotlin.data.Settings
import app.strova.kotlin.data.Store
import app.strova.kotlin.ui.Avatar
import app.strova.kotlin.ui.LocalNav
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.localization.ContentCountry
import org.schabi.newpipe.extractor.localization.Localization
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val REGIONS = linkedMapOf(
    "DE" to "Deutschland", "AT" to "Österreich", "CH" to "Schweiz", "US" to "USA", "GB" to "Großbritannien", "FR" to "Frankreich",
    "IT" to "Italien", "ES" to "Spanien", "NL" to "Niederlande", "PL" to "Polen", "TR" to "Türkei", "JP" to "Japan", "BR" to "Brasilien", "IN" to "Indien",
)

@Composable
fun SettingsScreen() {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val s by Store.settings.collectAsState()
    val hidden by Store.hidden.collectAsState()

    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        try {
            ctx.contentResolver.openOutputStream(uri)?.use { it.write(Store.exportAll().toByteArray()) }
            nav.toast("Gesichert")
        } catch (e: Exception) { nav.toast("Sichern fehlgeschlagen: ${e.message}") }
    }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        try {
            val text = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes().toString(Charsets.UTF_8) } ?: ""
            nav.toast(Store.importAll(text))
        } catch (e: Exception) { nav.toast("Datei konnte nicht gelesen werden") }
    }

    LazyColumn(Modifier.fillMaxWidth()) {
        item { Text("Einstellungen", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(16.dp)) }

        item { Group("🎨 Aussehen") }
        item {
            Choice("Design", mapOf("system" to "Wie das System", "dark" to "Dunkel", "light" to "Hell"), s.theme) { v -> Store.update { it.copy(theme = v) } }
        }
        item {
            Choice("Region für Trends", REGIONS, s.region) { v ->
                Store.update { it.copy(region = v) }
                NewPipe.setupLocalization(Localization("de", v), ContentCountry(v))
            }
        }

        item { Group("▶ Wiedergabe") }
        item {
            Choice("Standardqualität", mapOf("auto" to "Automatisch (bis 720p)", "1080" to "1080p", "720" to "720p", "480" to "480p", "360" to "360p"), s.defaultQuality) { v -> Store.update { it.copy(defaultQuality = v) } }
        }
        item {
            Choice("Geschwindigkeit", mapOf("0.75" to "0,75×", "1.0" to "Normal", "1.25" to "1,25×", "1.5" to "1,5×", "2.0" to "2×"), s.defaultSpeed.toString()) { v -> Store.update { it.copy(defaultSpeed = v.toFloat()) } }
        }
        item { Toggle("Weiterschauen", "Videos starten dort, wo du aufgehört hast", s.resume) { v -> Store.update { it.copy(resume = v) } } }
        item { Toggle("Automatisch weiter", "Nach dem Video startet das nächste", s.autoplayNext) { v -> Store.update { it.copy(autoplayNext = v) } } }
        item { Toggle("Untertitel automatisch", "Wenn vorhanden – Deutsch bevorzugt", s.captions) { v -> Store.update { it.copy(captions = v) } } }

        item { Group("🧹 Inhalte") }
        item { Toggle("Shorts ausblenden", "Kurze Hochkant-Videos nicht anzeigen", s.hideShorts) { v -> Store.update { it.copy(hideShorts = v) } } }
        item { Toggle("Livestreams ausblenden", null, s.hideLive) { v -> Store.update { it.copy(hideLive = v) } } }
        item { Toggle("Verlauf speichern", "Nur auf diesem Gerät", s.saveHistory) { v -> Store.update { it.copy(saveHistory = v) } } }
        if (hidden.isNotEmpty()) {
            item { Text("Ausgeblendete Kanäle", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(16.dp, 12.dp, 16.dp, 4.dp)) }
            hidden.forEach { c ->
                item {
                    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Avatar(c.avatar, c.name, 32)
                        Text(c.name.ifEmpty { c.id }, Modifier.weight(1f).padding(start = 12.dp))
                        TextButton(onClick = { Store.unhideChannel(c.id) }) { Text("Wieder zeigen") }
                    }
                }
            }
        }

        item { Group("💾 Daten") }
        item {
            Column(Modifier.padding(horizontal = 16.dp)) {
                Text("Abos, Verlauf, Likes, Playlists und Einstellungen als Datei sichern – dieselbe Datei versteht auch die Strova-Web- und Desktop-App. Importiert auch Abos aus NewPipe und LibreTube.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(Modifier.padding(top = 10.dp)) {
                    OutlinedButton(onClick = { exportLauncher.launch("strova-sicherung-" + SimpleDateFormat("yyyy-MM-dd", Locale.GERMANY).format(Date()) + ".json") }) { Text("📤 Sichern") }
                    Spacer(Modifier.padding(4.dp))
                    OutlinedButton(onClick = { importLauncher.launch(arrayOf("application/json", "text/plain", "*/*")) }) { Text("📥 Importieren") }
                }
            }
        }

        item { Group("ℹ️ Strova") }
        item { Row(Modifier.fillMaxWidth().clickable { nav.go("about") }.padding(16.dp)) { Text("Über Strova", Modifier.weight(1f)); Text("›") } }
        item {
            Row(Modifier.fillMaxWidth().clickable { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/AlphaMiro9/strova/issues"))) }.padding(16.dp)) {
                Text("Fehler melden / Idee", Modifier.weight(1f)); Text("↗")
            }
        }
        item { Text("Strova Kotlin ${BuildConfig.VERSION_NAME}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp)) }
        item { Spacer(Modifier.height(24.dp)) }
    }
}

@Composable
private fun Group(title: String) {
    HorizontalDivider(Modifier.padding(top = 12.dp))
    Text(title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(16.dp, 14.dp, 16.dp, 4.dp))
}

@Composable
private fun Toggle(title: String, sub: String?, value: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().clickable { onChange(!value) }.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title)
            if (sub != null) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(value, onChange)
    }
}

@Composable
private fun Choice(title: String, options: Map<String, String>, value: String, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        Row(Modifier.fillMaxWidth().clickable { open = true }.padding(horizontal = 16.dp, vertical = 14.dp)) {
            Text(title, Modifier.weight(1f))
            Text(options[value] ?: value, color = MaterialTheme.colorScheme.primary)
        }
        DropdownMenu(open, { open = false }) {
            options.forEach { (k, label) -> DropdownMenuItem({ Text(label) }, { open = false; onPick(k) }) }
        }
    }
}

@Composable
fun AboutScreen() {
    LazyColumn(Modifier.padding(16.dp)) {
        item {
            Text("Über Strova", style = MaterialTheme.typography.headlineMedium)
            Text("Strova Kotlin ${BuildConfig.VERSION_NAME}", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(16.dp))
            Text("Strova ist ein unabhängiges Projekt aus Deutschland: ein Player, der schön ist, Spaß macht und deine Daten in Ruhe lässt – kein Konto, keine Werbung, kein Tracking.")
        }
        listOf(
            "🔒 Deine Daten bleiben bei dir" to "Abos, Likes, Verlauf und Playlists liegen nur auf deinem Gerät. Es gibt keinen Strova-Server, der etwas sammelt.",
            "🌐 Welche Dienste Strova anfragt" to "Videos und Musik kommen direkt von YouTube (über die freie NewPipe-Extractor-Bibliothek). Übertragen wird nur, was für das jeweilige Video nötig ist – nie deine Abos oder dein Verlauf.",
            "⚙️ Diese App" to "Die native Android-Version von Strova, geschrieben in Kotlin mit Jetpack Compose und Media3. Musik läuft im Hintergrund weiter, mit Steuerung auf dem Sperrbildschirm.",
            "💜 Kostenlos & Open Source" to "Strova kostet nichts und ist quelloffen unter der GNU GPL 3.0. Videos und Musik holt die App über die freie NewPipe-Extractor-Bibliothek (ebenfalls GPL 3.0).",
        ).forEach { (t, b) ->
            item {
                Column(Modifier.padding(top = 18.dp)) {
                    Text(t, style = MaterialTheme.typography.titleMedium)
                    Text(b, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        item { Text("Strova ist nicht mit YouTube oder Google verbunden. Alle Videos, Bilder und Musik gehören ihren Urhebern.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 24.dp)) }
    }
}
