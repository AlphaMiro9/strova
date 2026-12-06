package app.strova.kotlin.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material.icons.filled.RepeatOne
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.Player
import app.strova.kotlin.ui.em
import app.strova.kotlin.ui.GradButton
import app.strova.kotlin.ui.StrovaChip
import app.strova.kotlin.data.Store
import app.strova.kotlin.data.Video
import app.strova.kotlin.data.Yt
import app.strova.kotlin.player.Music
import app.strova.kotlin.ui.ChipRow
import app.strova.kotlin.ui.EmptyState
import app.strova.kotlin.ui.ErrorState
import app.strova.kotlin.ui.LocalNav
import app.strova.kotlin.ui.MoreLoader
import app.strova.kotlin.ui.SectionTitle
import app.strova.kotlin.ui.StrovaGradient
import app.strova.kotlin.ui.fmt
import app.strova.kotlin.ui.gradient
import coil.compose.AsyncImage
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope

data class Genre(val name: String, val emo: String, val q: List<String>, val mix: String, val bg: Brush)

// several searches per genre – one page alone leaves only a handful of real songs (see web app 1.6.0)
val GENRES = listOf(
    Genre("Charts", "🏆", listOf("top hits 2026 charts", "charts deutschland 2026", "neue songs 2026", "viral hits 2026"), "charts mix", gradient(0xFF8B5CF6, 0xFFEC4899)),
    Genre("Deutschrap", "🎤", listOf("deutschrap neu", "deutschrap hits 2026", "deutschrap klassiker", "deutscher rap song"), "deutschrap mix", gradient(0xFF111827, 0xFFEF4444)),
    Genre("Pop", "✨", listOf("pop hits", "pop songs 2026", "pop hits 2010er", "deutsch pop songs"), "pop hits mix", gradient(0xFFF472B6, 0xFFFB923C)),
    Genre("Chill", "🌙", listOf("chill lofi beats", "chill songs", "lofi hip hop song", "chill rnb songs", "acoustic chill songs"), "lofi chill mix", gradient(0xFF0EA5E9, 0xFF6366F1)),
    Genre("Party", "🎉", listOf("party hits remix", "party songs", "club hits", "partyschlager hits"), "party mix", gradient(0xFFF59E0B, 0xFFEF4444)),
    Genre("Workout", "💪", listOf("workout gym music", "gym motivation songs", "phonk gym song", "running songs"), "workout gym mix", gradient(0xFF22C55E, 0xFF0EA5E9)),
    Genre("Rock", "🎸", listOf("rock classics", "rock hits", "alternative rock songs", "deutschrock songs"), "rock classics mix", gradient(0xFF475569, 0xFFDC2626)),
    Genre("Electronic", "🎧", listOf("edm electronic hits", "techno songs", "house music hits", "drum and bass songs"), "edm techno mix", gradient(0xFF06B6D4, 0xFFA855F7)),
    Genre("Fokus", "🧠", listOf("lofi study song", "piano instrumental song", "ambient instrumental track", "focus music instrumental"), "study focus music", gradient(0xFF14B8A6, 0xFF3B82F6)),
    Genre("Gefühle", "🥹", listOf("sad songs emotional", "traurige lieder deutsch", "emotional piano songs", "heartbreak songs"), "sad songs mix", gradient(0xFF6366F1, 0xFFEC4899)),
    Genre("Schlaf", "😴", listOf("sleep music song", "calm piano song", "relaxing ambient song"), "sleep music", gradient(0xFF1E293B, 0xFF6366F1)),
)
private val MIX_LEN = listOf("1 hour", "3 hours", "6 hours", "10 hours")
private fun isSong(v: Video) = !v.live && !v.short && v.duration in 60..600
private fun isMix(v: Video) = !v.live && v.duration in 1200..(12 * 3600)

/** Tracks from several searches at once, each with its own next page ("Mehr laden" keeps finding new songs). */
private suspend fun multiSearch(queries: List<String>, filter: String, keep: (Video) -> Boolean, state: Any?): Pair<List<Video>, Any?> = coroutineScope {
    @Suppress("UNCHECKED_CAST")
    val pages = (state as? Map<String, Any?>) ?: queries.associateWith { null }
    val live = pages.filter { (q, p) -> state == null || p != null }.keys
    val res = live.map { q -> async { q to try { Yt.videos(q, filter, pages[q]) } catch (e: Exception) { null } } }.awaitAll()
    if (res.all { it.second == null }) throw IllegalStateException("YouTube antwortet gerade nicht")
    val next = res.associate { (q, r) -> q to r?.second }
    val out = LinkedHashMap<String, Video>()
    res.forEach { (_, r) -> r?.first?.forEach { if (keep(it)) out.putIfAbsent(it.id, it) } }
    out.values.toList() to next.takeIf { m -> m.values.any { it != null } }
}

@Composable
fun MusicScreen(tab: String, arg: String? = null) {
    val nav = LocalNav.current
    Column {
        if (tab != "genre") ChipRow(listOf("" to "✨ Entdecken", "liked" to "❤️ Lieblingssongs", "playlists" to "🎵 Playlists", "recent" to "🕘 Zuletzt"), tab) {
            nav.nav.navigate(if (it.isEmpty()) "music" else "music/$it") { popUpTo("music") { inclusive = it.isEmpty() }; launchSingleTop = true }
        }
        when (tab) {
            "" -> Discover()
            "genre" -> GenrePage(arg?.substringBefore('-')?.toIntOrNull() ?: 0, arg?.endsWith("-play") == true)
            "liked" -> { val liked by Store.liked.collectAsState(); TrackPage("Lieblingssongs", liked, "Noch keine Lieblingssongs", "Tippe bei einem Song auf das Herz.") }
            "recent" -> { val recent by Store.recent.collectAsState(); TrackPage("Zuletzt gehört", recent, "Noch nichts gehört", "Songs, die du hörst, erscheinen hier.") }
            "playlists" -> Playlists()
            "playlist" -> {
                val all by Store.playlists.collectAsState()
                val p = all.firstOrNull { it.id == arg }
                if (p == null) EmptyState("🎵", "Playlist nicht gefunden", "") else TrackPage(p.name, p.tracks, "Playlist ist leer", "Füge Songs über ⋮ → Zur Playlist hinzu.", playlistId = p.id)
            }
            "search" -> MusicSearch(arg ?: "")
        }
    }
}

@Composable
private fun Discover() {
    val nav = LocalNav.current
    var q by remember { mutableStateOf("") }
    LazyColumn {
        item {
            Column(Modifier.padding(16.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(StrovaGradient).padding(20.dp)) {
                Text("Musik ohne Werbung", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 24.sp)
                Text("Läuft im Hintergrund weiter – mit Steuerung auf dem Sperrbildschirm.", color = Color.White.copy(alpha = .9f))
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(
                    value = q, onValueChange = { q = it }, singleLine = true,
                    placeholder = { Text("Song, Künstler oder Album", color = Color.White.copy(alpha = .7f)) },
                    leadingIcon = { Icon(Icons.Filled.Search, null, tint = Color.White) },
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { if (q.isNotBlank()) nav.go("music/search/" + android.net.Uri.encode(q.trim())) }),
                    shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth(),
                )
            }
        }
        item { SectionTitle("Genres") }
        val rows = GENRES.indices.chunked(2)
        items(rows.size) { r ->
            Row(Modifier.padding(horizontal = 16.dp, vertical = 5.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                rows[r].forEach { i ->
                    val g = GENRES[i]
                    Column(Modifier.weight(1f).height(96.dp).clip(RoundedCornerShape(18.dp)).background(g.bg).clickable { nav.go("music/genre/$i") }.padding(14.dp)) {
                        Text(em(g.emo), fontSize = 28.sp)
                        Spacer(Modifier.weight(1f))
                        Text(g.name, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                    }
                }
                if (rows[r].size == 1) Spacer(Modifier.weight(1f))
            }
        }
        item { Spacer(Modifier.height(20.dp)) }
    }
}

@Composable
private fun GenrePage(i: Int, autoplay: Boolean = false) {
    val g = GENRES.getOrElse(i) { GENRES[0] }
    var mixes by remember { mutableStateOf(false) }
    val list = rememberPaged<Video>(i, mixes) { state ->
        if (mixes) multiSearch(MIX_LEN.map { "${g.mix} $it" }, Yt.VIDEOS, ::isMix, state)
        else {
            // two pages right away – after removing mixes and shorts one page is too little
            val (a, s1) = multiSearch(g.q, Yt.VIDEOS, ::isSong, state)
            if (state == null && s1 != null) { val (b, s2) = multiSearch(g.q, Yt.VIDEOS, ::isSong, s1); (a + b).distinctBy { it.id } to s2 } else a to s1
        }
    }
    androidx.compose.runtime.LaunchedEffect(list.items.isNotEmpty()) { if (autoplay && list.items.isNotEmpty()) Music.play(list.items) }
    LazyColumn {
        item {
            Column(Modifier.padding(16.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(g.bg).padding(20.dp)) {
                Text(em(g.emo), fontSize = 48.sp)
                Text(g.name, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
                if (list.items.isNotEmpty()) Text("${list.items.size} ${if (mixes) "Mixes" else "Songs"}", color = Color.White.copy(alpha = .85f))
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GradButton(onClick = { if (list.items.isNotEmpty()) Music.play(list.items) }, enabled = list.items.isNotEmpty(), onGradient = true, contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 14.dp)) { Text("▶ Alle abspielen", maxLines = 1) }
                    OutlinedButton(onClick = { if (list.items.isNotEmpty()) Music.play(list.items.shuffled()) }, enabled = list.items.isNotEmpty(), contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 14.dp)) { Text("🔀 Zufall", color = Color.White, maxLines = 1, softWrap = false) }
                }
            }
            SingleChoiceSegmentedButtonRow(Modifier.padding(horizontal = 16.dp).fillMaxWidth()) {
                SegmentedButton(!mixes, { mixes = false }, SegmentedButtonDefaults.itemShape(0, 2)) { Text("🎵 Songs", maxLines = 1) }
                SegmentedButton(mixes, { mixes = true }, SegmentedButtonDefaults.itemShape(1, 2)) { Text("⏱ Mixes 1–10 h", maxLines = 1) }
            }
            Spacer(Modifier.height(8.dp))
        }
        when {
            list.items.isEmpty() && list.loading -> item { app.strova.kotlin.ui.Loading() }
            list.items.isEmpty() && list.error != null -> item { ErrorState(list.error) { list.refresh() } }
            list.items.isEmpty() -> item { EmptyState("🎵", "Nichts gefunden", "Probier es gleich noch einmal.") }
            else -> {
                itemsIndexed(list.items) { n, t -> TrackRow(t, list.items, n) }
                if (!list.done) item { MoreLoader(list.loading) { list.more() } }
            }
        }
    }
}

@Composable
private fun MusicSearch(q: String) {
    val songs = rememberPaged<Video>(q) { next -> Yt.videos(q, Yt.SONGS, next) }
    val mixes = rememberPaged<Video>(q, "mix") { _ ->
        multiSearch(listOf("$q mix", "$q full album"), Yt.VIDEOS, ::isMix, null).first to null
    }
    LazyColumn {
        item { Text("„$q“", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(16.dp)) }
        when {
            songs.items.isEmpty() && songs.loading -> item { app.strova.kotlin.ui.Loading() }
            songs.items.isEmpty() && songs.error != null -> item { ErrorState(songs.error) { songs.refresh() } }
            else -> {
                itemsIndexed(songs.items) { n, t -> TrackRow(t, songs.items, n) }
                if (!songs.done) item { MoreLoader(songs.loading) { songs.more() } }
            }
        }
        if (mixes.items.isNotEmpty()) {
            item { SectionTitle("⏱ Lange Mixes & Alben") }
            itemsIndexed(mixes.items) { n, t -> TrackRow(t, mixes.items, n) }
        }
    }
}

@Composable
private fun TrackPage(title: String, tracks: List<Video>, emptyTitle: String, emptyText: String, playlistId: String? = null) {
    LazyColumn {
        item {
            Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(title, style = MaterialTheme.typography.headlineMedium)
                    Text("${tracks.size} Songs", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (tracks.isNotEmpty()) FilledIconButton(onClick = { Music.play(tracks) }, modifier = Modifier.size(52.dp)) { Icon(Icons.Filled.PlayArrow, "Alle abspielen") }
            }
        }
        if (tracks.isEmpty()) item { EmptyState("🎵", emptyTitle, emptyText) }
        itemsIndexed(tracks) { n, t -> TrackRow(t, tracks, n, playlistId) }
    }
}

@Composable
private fun Playlists() {
    val nav = LocalNav.current
    val all by Store.playlists.collectAsState()
    var create by remember { mutableStateOf(false) }
    LazyColumn {
        item {
            Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Playlists", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.weight(1f))
                GradButton(onClick = { create = true }) { Text("＋ Neu") }
            }
        }
        if (all.isEmpty()) item { EmptyState("🎵", "Noch keine Playlists", "Erstelle eine Playlist und füge Songs über ⋮ hinzu.") }
        items(all.size) { i ->
            val p = all[i]
            Row(Modifier.fillMaxWidth().clickable { nav.go("music/playlist/" + p.id) }.padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(56.dp).clip(RoundedCornerShape(10.dp)).background(StrovaGradient), contentAlignment = Alignment.Center) {
                    val first = p.tracks.firstOrNull()
                    if (first != null) AsyncImage("https://i.ytimg.com/vi/${first.id}/mqdefault.jpg", null, contentScale = ContentScale.Crop, modifier = Modifier.size(56.dp))
                    else Text("🎵", fontSize = 24.sp)
                }
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) {
                    Text(p.name, fontWeight = FontWeight.SemiBold)
                    Text("${p.tracks.size} Songs", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                TextButton(onClick = { Store.deletePlaylist(p.id); nav.toast("Playlist gelöscht") }) { Text("Löschen") }
            }
        }
    }
    if (create) NewPlaylistDialog({ create = false }) { name -> Store.createPlaylist(name); create = false }
}

@Composable
private fun NewPlaylistDialog(onDismiss: () -> Unit, onCreate: (String) -> Unit) {
    var name by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Neue Playlist") },
        text = { OutlinedTextField(name, { name = it }, singleLine = true, placeholder = { Text("Name") }) },
        confirmButton = { TextButton(onClick = { onCreate(name) }) { Text("Erstellen") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Abbrechen") } },
    )
}

/** One song: tap = play (with the whole list as queue), heart, ⋮ menu. */
@Composable
fun TrackRow(t: Video, list: List<Video>, index: Int = list.indexOfFirst { it.id == t.id }.coerceAtLeast(0), playlistId: String? = null) {
    val nav = LocalNav.current
    val cur by Music.current.collectAsState()
    val playing by Music.playing.collectAsState()
    val liked by Store.liked.collectAsState()
    val playlists by Store.playlists.collectAsState()
    var menu by remember { mutableStateOf(false) }
    var pick by remember { mutableStateOf(false) }
    val isCur = cur?.id == t.id
    Row(
        Modifier.fillMaxWidth().clickable { if (isCur) Music.toggle() else Music.play(list, index) }
            .background(if (isCur) MaterialTheme.colorScheme.primary.copy(alpha = .12f) else Color.Transparent)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(52.dp).clip(RoundedCornerShape(10.dp)), contentAlignment = Alignment.Center) {
            AsyncImage("https://i.ytimg.com/vi/${t.id}/mqdefault.jpg", null, contentScale = ContentScale.Crop, modifier = Modifier.size(52.dp))
            if (isCur) Box(Modifier.size(52.dp).background(Color(0x88000000)), contentAlignment = Alignment.Center) {
                Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, null, tint = Color.White)
            }
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(t.title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold, color = if (isCur) MaterialTheme.colorScheme.primary else Color.Unspecified)
            Text(listOfNotNull(t.uploaderName.removeSuffix(" - Topic").takeIf { it.isNotEmpty() }, if (t.duration > 0) fmt(t.duration) else null).joinToString(" · "),
                maxLines = 1, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        val on = liked.any { it.id == t.id }
        IconButton(onClick = { val now = Store.toggleTrackLike(t); nav.toast(if (now) "❤️ Zu Lieblingssongs hinzugefügt" else "Aus Lieblingssongs entfernt") }) {
            Icon(if (on) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder, "Lieblingssong", tint = if (on) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Box {
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Mehr Optionen") }
            DropdownMenu(menu, { menu = false }) {
                DropdownMenuItem({ Text("▶︎ Als Nächstes spielen") }, { Music.playNext(t); menu = false; nav.toast("Spielt als Nächstes") })
                DropdownMenuItem({ Text("☰ Zur Warteschlange") }, { Music.addToQueue(t); menu = false; nav.toast("Zur Warteschlange hinzugefügt") })
                DropdownMenuItem({ Text("＋ Zur Playlist") }, { menu = false; pick = true })
                DropdownMenuItem({ Text("🎬 Musikvideo ansehen") }, { menu = false; nav.video(t.id) })
                if (t.uploaderUrl.isNotEmpty()) DropdownMenuItem({ Text("👤 Zum Künstler") }, { menu = false; nav.channel(t.uploaderUrl) })
                if (playlistId != null) DropdownMenuItem({ Text("✕ Aus Playlist entfernen") }, { menu = false; Store.removeFromPlaylist(playlistId, t.id) })
            }
        }
    }
    if (pick) AlertDialog(
        onDismissRequest = { pick = false },
        title = { Text("Zur Playlist hinzufügen") },
        text = {
            Column {
                if (playlists.isEmpty()) Text("Noch keine Playlist – erstelle zuerst eine.")
                playlists.forEach { p ->
                    Text(p.name, Modifier.fillMaxWidth().clickable {
                        pick = false
                        nav.toast(if (Store.addToPlaylist(p.id, t)) "Zu „${p.name}“ hinzugefügt" else "Ist schon in „${p.name}“")
                    }.padding(vertical = 12.dp))
                }
                TextButton(onClick = { val p = Store.createPlaylist(t.uploaderName.removeSuffix(" - Topic").ifEmpty { "Neue Playlist" }); Store.addToPlaylist(p.id, t); pick = false; nav.toast("Neue Playlist „${p.name}“") }) { Text("＋ Neue Playlist mit diesem Song") }
            }
        },
        confirmButton = { TextButton(onClick = { pick = false }) { Text("Schließen") } },
    )
}

/** The big player (bottom sheet): cover, seek bar, controls, queue. */
@Composable
fun MusicPlayerSheet(onClose: () -> Unit) {
    val nav = LocalNav.current
    val cur by Music.current.collectAsState()
    val playing by Music.playing.collectAsState()
    val loading by Music.loading.collectAsState()
    val pos by Music.position.collectAsState()
    val queue by Music.queue.collectAsState()
    val index by Music.index.collectAsState()
    val shuffle by Music.shuffle.collectAsState()
    val repeat by Music.repeat.collectAsState()
    val liked by Store.liked.collectAsState()
    var dragging by remember { mutableStateOf(false) }
    var dragValue by remember { mutableFloatStateOf(0f) }
    val t = cur ?: run { EmptyState("🎵", "Gerade läuft nichts", "Wähle einen Song unter Musik."); return }
    LazyColumn(Modifier.fillMaxWidth()) {
        item {
            Column(Modifier.padding(horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(24.dp)).background(StrovaGradient), contentAlignment = Alignment.Center) {
                    AsyncImage("https://i.ytimg.com/vi/${t.id}/hqdefault.jpg", null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxWidth().aspectRatio(1f))
                    if (loading) CircularProgressIndicator(color = Color.White)
                }
                Spacer(Modifier.height(20.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(t.title, style = MaterialTheme.typography.titleLarge, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text(t.uploaderName.removeSuffix(" - Topic"), color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.clickable(enabled = t.uploaderUrl.isNotEmpty()) { onClose(); nav.channel(t.uploaderUrl) })
                    }
                    val on = liked.any { it.id == t.id }
                    IconButton(onClick = { Store.toggleTrackLike(t) }) {
                        Icon(if (on) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder, "Lieblingssong", tint = if (on) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                val dur = pos.second.coerceAtLeast(1)
                Slider(
                    value = if (dragging) dragValue else (pos.first.toFloat() / dur).coerceIn(0f, 1f),
                    onValueChange = { dragging = true; dragValue = it },
                    onValueChangeFinished = { Music.seek((dragValue * dur).toLong()); dragging = false },
                )
                Row(Modifier.fillMaxWidth()) {
                    Text(fmt((if (dragging) (dragValue * dur).toLong() else pos.first) / 1000), style = MaterialTheme.typography.bodySmall)
                    Spacer(Modifier.weight(1f))
                    Text(fmt(pos.second / 1000), style = MaterialTheme.typography.bodySmall)
                }
                Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { Music.toggleShuffle() }) { Icon(Icons.Filled.Shuffle, "Zufall", tint = if (shuffle) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant) }
                    IconButton(onClick = { Music.prev() }, modifier = Modifier.size(56.dp)) { Icon(Icons.Filled.SkipPrevious, "Zurück", Modifier.size(36.dp)) }
                    FilledIconButton(onClick = { Music.toggle() }, modifier = Modifier.size(72.dp), colors = IconButtonDefaults.filledIconButtonColors()) {
                        Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, if (playing) "Pause" else "Abspielen", Modifier.size(40.dp))
                    }
                    IconButton(onClick = { Music.next() }, modifier = Modifier.size(56.dp)) { Icon(Icons.Filled.SkipNext, "Weiter", Modifier.size(36.dp)) }
                    IconButton(onClick = { Music.cycleRepeat() }) {
                        Icon(if (repeat == Player.REPEAT_MODE_ONE) Icons.Filled.RepeatOne else Icons.Filled.Repeat, "Wiederholen",
                            tint = if (repeat != Player.REPEAT_MODE_OFF) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { Music.pause(); onClose(); nav.video(t.id, pos.first / 1000) }) { Text("🎬 Video ansehen") }
                    OutlinedButton(onClick = { Music.stop(); onClose() }) { Text("■ Stopp") }
                }
            }
        }
        if (queue.size > 1) {
            item { SectionTitle("Warteschlange") }
            itemsIndexed(queue) { n, q ->
                Row(Modifier.fillMaxWidth().clickable { Music.jump(n) }
                    .background(if (n == index) MaterialTheme.colorScheme.primary.copy(alpha = .12f) else Color.Transparent)
                    .padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("${n + 1}", Modifier.width(32.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Column(Modifier.weight(1f)) {
                        Text(q.title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = if (n == index) FontWeight.Bold else FontWeight.Normal)
                        Text(q.uploaderName.removeSuffix(" - Topic"), maxLines = 1, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    if (q.duration > 0) Text(fmt(q.duration), style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        item { Spacer(Modifier.height(32.dp)) }
    }
}
