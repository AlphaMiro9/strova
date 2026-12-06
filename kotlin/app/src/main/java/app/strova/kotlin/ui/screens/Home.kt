package app.strova.kotlin.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AssistChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.strova.kotlin.ui.em
import app.strova.kotlin.ui.videoGrid
import app.strova.kotlin.ui.GradButton
import app.strova.kotlin.ui.StrovaChip
import app.strova.kotlin.data.Item
import app.strova.kotlin.data.Store
import app.strova.kotlin.data.Video
import app.strova.kotlin.data.Yt
import app.strova.kotlin.ui.ChannelRow
import app.strova.kotlin.ui.ChipRow
import app.strova.kotlin.ui.EmptyState
import app.strova.kotlin.ui.ErrorState
import app.strova.kotlin.ui.LocalNav
import app.strova.kotlin.ui.MoreLoader
import app.strova.kotlin.ui.SectionTitle
import app.strova.kotlin.ui.VideoCard
import app.strova.kotlin.ui.gradient
import app.strova.kotlin.ui.skeletons
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import java.util.Calendar

data class Mood(val key: String, val emo: String, val name: String, val hint: String, val q: String, val bg: Brush)

val MOODS = listOf(
    Mood("lachen", "😂", "Lachen", "Comedy & Fails", "lustige videos comedy", gradient(0xFFF59E0B, 0xFFEF4444)),
    Mood("chill", "🌙", "Chillen", "Lofi & Ruhe", "lofi chill music", gradient(0xFF6366F1, 0xFF0EA5E9)),
    Mood("energie", "⚡", "Energie", "Workout & Beats", "workout motivation music", gradient(0xFFF43F5E, 0xFFA855F7)),
    Mood("staunen", "🤯", "Staunen", "Wissen & Natur", "wissenschaft doku erklärt", gradient(0xFF10B981, 0xFF0891B2)),
    Mood("gaming", "🎮", "Zocken", "Let's Plays", "gaming highlights deutsch", gradient(0xFF8B5CF6, 0xFFEC4899)),
    Mood("kochen", "🍜", "Hunger", "Rezepte", "einfache rezepte kochen", gradient(0xFFFB923C, 0xFFFACC15)),
    Mood("gefuehl", "🥹", "Gefühle", "Berührende Momente", "heartwarming moments", gradient(0xFFEC4899, 0xFFF97316)),
    Mood("lernen", "🧠", "Lernen", "Tutorials", "tutorial deutsch lernen", gradient(0xFF0EA5E9, 0xFF22C55E)),
)

val REACTIONS = listOf("😍" to "Liebe ich", "😂" to "Lustig", "🤯" to "Krass", "🥹" to "Berührend", "😴" to "Langweilig", "🔥" to "Hype")

/** A list that loads page by page ("Mehr laden"). */
class Paged<T>(private val scope: CoroutineScope, private val load: suspend (Any?) -> Pair<List<T>, Any?>) {
    var items by mutableStateOf(listOf<T>()); private set
    var loading by mutableStateOf(false); private set
    var error by mutableStateOf<Throwable?>(null); private set
    var done by mutableStateOf(false); private set
    private var next: Any? = null
    private var started = false

    fun start() { if (!started) { started = true; more() } }
    fun refresh() { items = emptyList(); next = null; done = false; error = null; started = true; more() }
    fun more() {
        if (loading || done) return
        loading = true
        val first = items.isEmpty()
        scope.launch {
            try {
                val (list, n) = load(if (first) null else next)
                items = items + list
                next = n
                done = n == null || list.isEmpty()
                error = null
            } catch (e: CancellationException) { throw e } catch (e: Exception) {
                error = e
                if (!first) done = true
            } finally { loading = false }
        }
    }
}

@Composable
fun <T> rememberPaged(vararg keys: Any?, load: suspend (Any?) -> Pair<List<T>, Any?>): Paged<T> {
    val scope = rememberCoroutineScope()
    val p = remember(*keys) { Paged(scope, load) }
    LaunchedEffect(p) { p.start() }
    return p
}

@Composable
fun HomeScreen() {
    val nav = LocalNav.current
    val history by Store.history.collectAsState()
    val positions by Store.positions.collectAsState()
    val trends = rememberPaged<Video>("trends") { _ -> Yt.trending() to null }
    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    val greet = when { hour < 5 -> "Gute Nacht"; hour < 11 -> "Guten Morgen"; hour < 17 -> "Hallo"; hour < 22 -> "Guten Abend"; else -> "Gute Nacht" }
    val cont = history.filter { positions[it.id] != null }.take(6)
    LazyColumn {
        item {
            Column(Modifier.padding(16.dp)) {
                Text(java.text.SimpleDateFormat("EEEE, d. MMMM yyyy", java.util.Locale.GERMANY).format(java.util.Date()).uppercase(java.util.Locale.GERMANY),
                    style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary, letterSpacing = 1.sp)
                Text("$greet 👋", style = MaterialTheme.typography.headlineMedium)
                Text("Worauf hast du Lust? Wähle eine Stimmung oder schau, was gerade angesagt ist.",
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        item {
            LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(MOODS) { m -> StrovaChip("${em(m.emo)} ${m.name}", false) { nav.go("mood/" + m.key) } }
            }
        }
        if (cont.isNotEmpty()) {
            item { SectionTitle("Weiterschauen") }
            item {
                LazyRow(contentPadding = PaddingValues(horizontal = 8.dp)) {
                    items(cont) { v ->
                        Box(Modifier.width(280.dp)) { VideoCard(v, { nav.video(it.id) }, nav::channel) }
                    }
                }
            }
        }
        item { SectionTitle("Angesagt") }
        when {
            trends.items.isEmpty() && trends.loading -> skeletons()
            trends.items.isEmpty() && trends.error != null -> item { ErrorState(trends.error) { trends.refresh() } }
            else -> videoGrid(trends.items, { nav.video(it.id) }, nav::channel)
        }
        item { Spacer(Modifier.height(24.dp)) }
    }
}

@Composable
fun MoodsScreen() {
    val nav = LocalNav.current
    val reactions by Store.reactions.collectAsState()
    LazyVerticalGrid(GridCells.Adaptive(160.dp), contentPadding = PaddingValues(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item(span = { GridItemSpan(maxLineSpan) }) {
            Column(Modifier.padding(4.dp)) {
                Text("Stimmungen", style = MaterialTheme.typography.headlineMedium)
                Text("Videos passend zu deinem Gefühl – und alles, worauf du reagiert hast.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        items(MOODS) { m ->
            Column(Modifier.clip(RoundedCornerShape(20.dp)).background(m.bg).clickable { nav.go("mood/" + m.key) }.padding(18.dp).height(110.dp)) {
                Text(em(m.emo), fontSize = 38.sp)
                Spacer(Modifier.weight(1f))
                Text(m.name, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
                Text(m.hint, color = Color.White.copy(alpha = .85f), fontSize = 13.sp)
            }
        }
        item(span = { GridItemSpan(maxLineSpan) }) {
            Column {
                Text("Deine Reaktionen", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 18.dp, bottom = 8.dp, start = 4.dp))
                if (reactions.isEmpty()) EmptyState("💫", "Noch keine Reaktionen", "Reagiere unter einem Video mit einem Emoji – es landet hier.")
                else Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(start = 4.dp)) {
                    REACTIONS.forEach { (e, _) ->
                        val n = reactions.values.count { it.emoji == e }
                        if (n > 0) StrovaChip("${em(e)} $n", false) { nav.go("library/reactions") }
                    }
                }
            }
        }
    }
}

@Composable
fun MoodScreen(key: String) {
    val nav = LocalNav.current
    val m = MOODS.firstOrNull { it.key == key } ?: return MoodsScreen()
    val list = rememberPaged<Video>(key) { next -> Yt.videos(m.q, Yt.VIDEOS, next) }
    LazyColumn {
        item {
            Column(Modifier.padding(16.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(m.bg).padding(22.dp)) {
                Text(em(m.emo), fontSize = 64.sp)
                Text(m.name, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
                Text(m.hint, color = Color.White.copy(alpha = .85f))
            }
        }
        videoList(list, nav::video, nav::channel)
    }
}

/** Videos of a [Paged] list incl. loading, error and "Mehr laden". */
fun androidx.compose.foundation.lazy.LazyListScope.videoList(list: Paged<Video>, open: (String, Long?) -> Unit, channel: (String) -> Unit) {
    when {
        list.items.isEmpty() && list.loading -> skeletons()
        list.items.isEmpty() && list.error != null -> item { ErrorState(list.error) { list.refresh() } }
        list.items.isEmpty() && list.done -> item { EmptyState("🔍", "Nichts gefunden", "Versuche einen anderen Suchbegriff.") }
        else -> {
            videoGrid(list.items, { open(it.id, null) }, channel)
            if (!list.done) item { MoreLoader(list.loading) { list.more() } }
        }
    }
}

@Composable
fun SearchScreen(q: String, filter: String) {
    val nav = LocalNav.current
    var f by remember { mutableStateOf(filter) }
    val list = rememberPaged<Item>(q, f) { next -> Yt.search(q, f, next).let { it.items to it.next } }
    LazyColumn {
        item {
            Text("„$q“", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(16.dp))
            ChipRow(listOf(Yt.ALL to "Alles", Yt.VIDEOS to "Videos", Yt.CHANNELS to "Kanäle", Yt.SONGS to "Musik"), f) { f = it }
            Spacer(Modifier.height(8.dp))
        }
        when {
            list.items.isEmpty() && list.loading -> skeletons()
            list.items.isEmpty() && list.error != null -> item { ErrorState(list.error) { list.refresh() } }
            list.items.isEmpty() && list.done -> item { EmptyState("🔍", "Nichts gefunden", "Versuche einen anderen Suchbegriff.") }
            else -> {
                items(list.items) { it ->
                    when (it) {
                        is Item.V -> if (f == Yt.SONGS) TrackRow(it.v, list.items.filterIsInstance<Item.V>().map { x -> x.v })
                            else VideoCard(it.v, { v -> nav.video(v.id) }, nav::channel)
                        is Item.C -> ChannelRow(it.c, nav::channel)
                    }
                }
                if (!list.done) item { MoreLoader(list.loading) { list.more() } }
            }
        }
    }
}
