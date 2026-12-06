package app.strova.kotlin.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import app.strova.kotlin.ui.GradButton
import app.strova.kotlin.ui.StrovaChip
import app.strova.kotlin.data.Channel
import app.strova.kotlin.data.ChannelPage
import app.strova.kotlin.data.Store
import app.strova.kotlin.data.Video
import app.strova.kotlin.data.Yt
import app.strova.kotlin.ui.Avatar
import app.strova.kotlin.ui.EmptyState
import app.strova.kotlin.ui.ErrorState
import app.strova.kotlin.ui.LocalNav
import app.strova.kotlin.ui.MoreLoader
import app.strova.kotlin.ui.SectionTitle
import app.strova.kotlin.ui.VideoCard
import app.strova.kotlin.ui.num
import app.strova.kotlin.ui.skeletons
import coil.compose.AsyncImage
import kotlinx.coroutines.CancellationException

@Composable
fun ChannelScreen(id: String) {
    val nav = LocalNav.current
    var head by remember(id) { mutableStateOf<ChannelPage?>(null) }
    var error by remember(id) { mutableStateOf<Throwable?>(null) }
    var attempt by remember(id) { mutableIntStateOf(0) }
    val subs by Store.subs.collectAsState()
    val hidden by Store.hidden.collectAsState()
    LaunchedEffect(id, attempt) {
        error = null
        try { head = Yt.channel(id) } catch (e: CancellationException) { throw e } catch (e: Exception) { error = e }
    }
    val h = head
    val more = rememberPaged<Video>(id, h?.next != null) { next ->
        val n = next ?: h?.next ?: return@rememberPaged emptyList<Video>() to null
        Yt.channelMore(id, n)
    }
    LazyColumn {
        if (h == null) {
            if (error != null) item { ErrorState(error) { attempt++ } } else skeletons()
            return@LazyColumn
        }
        val c = h.channel
        item {
            if (h.banner.isNotEmpty()) AsyncImage(h.banner, null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxWidth().aspectRatio(6.2f))
            Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Avatar(c.avatar, c.name, 64)
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) {
                    Text(c.name + if (c.verified) " ✓" else "", style = MaterialTheme.typography.titleLarge)
                    if (c.subscribers > 0) Text(num(c.subscribers) + " Abonnenten", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val on = subs.any { it.id == c.id }
                if (on) OutlinedButton(onClick = { Store.toggleSub(c); nav.toast("Abo entfernt") }) { Text("Abonniert ✓") }
                else GradButton(onClick = { Store.toggleSub(c); nav.toast("${c.name} abonniert") }) { Text("Abonnieren") }
                val isHidden = hidden.any { it.id == c.id }
                OutlinedButton(onClick = {
                    if (isHidden) { Store.unhideChannel(c.id); nav.toast("Kanal wird wieder angezeigt") } else { Store.hideChannel(c); nav.toast("Kanal ausgeblendet") }
                }) { Text(if (isHidden) "👁 Wieder zeigen" else "🚫 Ausblenden") }
            }
            Spacer(Modifier.height(8.dp))
        }
        if (h.videos.isEmpty()) item { EmptyState("📭", "Keine Videos", "Dieser Kanal hat (noch) keine Videos.") }
        items(h.videos) { v -> VideoCard(v, { nav.video(it.id) }, {}) }
        items(more.items) { v -> VideoCard(v, { nav.video(it.id) }, {}) }
        if (h.next != null && !more.done) item { MoreLoader(more.loading) { more.more() } }
    }
}

@Composable
fun FeedScreen() {
    val nav = LocalNav.current
    val subs by Store.subs.collectAsState()
    if (subs.isEmpty()) {
        Column {
            Text("Abos", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(16.dp))
            EmptyState("📺", "Noch keine Abos", "Abonniere Kanäle – ganz ohne Konto. Abos aus der Strova-Web-App, NewPipe oder LibreTube holst du dir unter Einstellungen → Daten importieren.") {
                GradButton(onClick = { nav.go("home") }) { Text("Entdecken") }
            }
        }
        return
    }
    val feed = rememberPaged<Video>(subs.size) { _ -> Yt.feed(subs).take(150) to null }
    LazyColumn {
        item { Text("Abos", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(16.dp, 16.dp, 16.dp, 8.dp)) }
        item {
            LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(subs) { s ->
                    AssistChip(onClick = { nav.channel(s.id) }, label = { Text(s.name.ifEmpty { s.id }) },
                        leadingIcon = { Avatar(s.avatar, s.name, 22) })
                }
            }
        }
        item { SectionTitle("Neueste Videos") }
        when {
            feed.items.isEmpty() && feed.loading -> skeletons()
            feed.items.isEmpty() && feed.error != null -> item { ErrorState(feed.error) { feed.refresh() } }
            feed.items.isEmpty() -> item { EmptyState("🌱", "Noch nichts Neues", "Deine Kanäle haben keine neuen Videos.") }
            else -> items(feed.items) { v -> VideoCard(v, { nav.video(it.id) }, nav::channel) }
        }
    }
}

@Composable
fun LibraryScreen(tab: String) {
    val nav = LocalNav.current
    val history by Store.history.collectAsState()
    val likes by Store.likes.collectAsState()
    val saved by Store.saved.collectAsState()
    val reactions by Store.reactions.collectAsState()
    val subs by Store.subs.collectAsState()
    var filter by remember { mutableStateOf<String?>(null) }
    val tabs = listOf("history" to "🕘 Verlauf", "likes" to "❤️ Gefällt mir", "saved" to "🔖 Später", "reactions" to "💫 Reaktionen", "subs" to "📺 Abos")
    var confirm by remember { mutableStateOf(false) }
    LazyColumn {
        item {
            Text("Sammlung", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(16.dp, 16.dp, 16.dp, 8.dp))
            app.strova.kotlin.ui.ChipRow(tabs, tab) { nav.nav.navigate("library/$it") { popUpTo("library/{tab}") { inclusive = true } } }
            Spacer(Modifier.height(8.dp))
        }
        when (tab) {
            "history" -> {
                if (history.isEmpty()) item { EmptyState("🕘", "Verlauf ist leer", if (Store.settings.value.saveHistory) "Videos, die du schaust, erscheinen hier." else "Der Verlauf ist in den Einstellungen ausgeschaltet.") }
                else {
                    item {
                        Row(Modifier.padding(horizontal = 16.dp).fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Text("${history.size} Videos", Modifier.weight(1f), color = MaterialTheme.colorScheme.onSurfaceVariant)
                            OutlinedButton(onClick = { confirm = true }) { Text("Verlauf löschen") }
                        }
                    }
                    items(history) { v -> VideoCard(v, { nav.video(it.id) }, nav::channel) }
                }
            }
            "likes" -> if (likes.isEmpty()) item { EmptyState("🤍", "Noch nichts geliked", "Tippe unter einem Video auf „Gefällt mir“.") } else items(likes) { v -> VideoCard(v, { nav.video(it.id) }, nav::channel) }
            "saved" -> if (saved.isEmpty()) item { EmptyState("🔖", "Nichts gespeichert", "Tippe unter einem Video auf „Später“.") } else items(saved) { v -> VideoCard(v, { nav.video(it.id) }, nav::channel) }
            "reactions" -> {
                val all = reactions.values.sortedByDescending { it.at }
                item {
                    app.strova.kotlin.ui.ChipRow(listOf("" to "Alle · ${all.size}") + REACTIONS.map { (e, n) -> e to "$e $n · ${all.count { it.emoji == e }}" }, filter ?: "") { filter = it.ifEmpty { null } }
                }
                val list = if (filter == null) all else all.filter { it.emoji == filter }
                if (list.isEmpty()) item { EmptyState("💫", "Keine Reaktionen", "Reagiere unter Videos mit einem Emoji.") } else items(list) { v -> VideoCard(v, { nav.video(it.id) }, nav::channel) }
            }
            "subs" -> if (subs.isEmpty()) item { EmptyState("📺", "Keine Abos", "Abonnierte Kanäle erscheinen hier.") }
                else items(subs) { c -> app.strova.kotlin.ui.ChannelRow(Channel(c.id, c.name, c.avatar), nav::channel) }
        }
        item { Box(Modifier.height(24.dp)) }
    }
    if (confirm) androidx.compose.material3.AlertDialog(
        onDismissRequest = { confirm = false },
        title = { Text("Verlauf löschen?") },
        text = { Text("Verlauf und Wiedergabepositionen werden gelöscht.") },
        confirmButton = { androidx.compose.material3.TextButton(onClick = { confirm = false; Store.clearHistory(); nav.toast("Verlauf gelöscht") }) { Text("Löschen") } },
        dismissButton = { androidx.compose.material3.TextButton(onClick = { confirm = false }) { Text("Abbrechen") } },
    )
}
