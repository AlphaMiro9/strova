package app.strova.kotlin.ui.screens

import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import app.strova.kotlin.ui.em
import app.strova.kotlin.ui.GradButton
import app.strova.kotlin.ui.StrovaChip
import app.strova.kotlin.MainActivity
import app.strova.kotlin.data.Channel
import app.strova.kotlin.data.StreamData
import app.strova.kotlin.data.Store
import app.strova.kotlin.data.Yt
import app.strova.kotlin.player.Music
import app.strova.kotlin.player.VideoPlayer
import app.strova.kotlin.ui.Avatar
import app.strova.kotlin.ui.EmptyState
import app.strova.kotlin.ui.LocalNav
import app.strova.kotlin.ui.VideoRow
import app.strova.kotlin.ui.fmt
import app.strova.kotlin.ui.germanDate
import app.strova.kotlin.ui.num
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay

@OptIn(UnstableApi::class)
@Composable
fun WatchScreen(id: String, startAt: Long?, activity: MainActivity, inPip: Boolean, onFullscreen: (Boolean) -> Unit) {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val settings by Store.settings.collectAsState()
    var data by remember(id) { mutableStateOf<StreamData?>(null) }
    var error by remember(id) { mutableStateOf<Throwable?>(null) }
    var attempt by remember(id) { mutableIntStateOf(0) }
    var fullscreen by remember { mutableStateOf(false) }
    var height by remember(id) { mutableIntStateOf(settings.defaultQuality.toIntOrNull() ?: 0) }
    var playError by remember(id) { mutableStateOf<String?>(null) }
    val player = remember { VideoPlayer.create(ctx) }

    LaunchedEffect(id, attempt) {
        error = null
        try {
            val d = Yt.streams(id)
            data = d
            Store.addHistory(d.video)
            var related = d.related
            if (related.isEmpty()) related = try { Yt.videos(d.video.title).first.filter { it.id != id }.take(15) } catch (e: Exception) { emptyList() }
            data = d.copy(related = related)
        } catch (e: CancellationException) { throw e } catch (e: Exception) { error = e }
    }

    // start playback once the streams are there (and again when the quality changes)
    LaunchedEffect(data?.video?.id, height) {
        val d = data ?: return@LaunchedEffect
        val src = VideoPlayer.source(d, height, settings.captions)
        if (src == null) { playError = "Für dieses Video gibt es keine abspielbare Quelle."; return@LaunchedEffect }
        val keep = player.currentPosition.takeIf { player.currentMediaItem != null && player.playbackState != Player.STATE_IDLE }
        val pos = if (settings.resume) Store.position(id) else null
        val start = keep ?: (startAt ?: pos?.t ?: 0L) * 1000
        Music.pause()
        player.setMediaSource(src, start)
        player.setPlaybackSpeed(settings.defaultSpeed)
        player.prepare()
        player.playWhenReady = true
        if (keep == null && startAt == null && pos != null) nav.toast("Weiter bei " + fmt(pos.t))
    }

    // remember the position, autoplay the next video, picture-in-picture while playing
    DisposableEffect(player) {
        val l = object : Player.Listener {
            override fun onPlaybackStateChanged(state: Int) {
                if (state == Player.STATE_ENDED) {
                    Store.setPosition(id, 0, 0)
                    val next = data?.related?.firstOrNull()
                    if (settings.autoplayNext && next != null) { nav.toast("Als Nächstes: " + next.title); nav.nav.navigate("watch/" + next.id) { popUpTo("watch/{id}?t={t}") { inclusive = true } } }
                }
            }
            var retries = 0
            override fun onPlayerError(e: PlaybackException) {
                // network hiccups: try again by itself (up to 2×) before showing an error
                if (e.errorCode in 2000..2999 && retries < 2) {
                    retries++
                    android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ player.prepare(); player.playWhenReady = true }, 1500L * retries)
                    return
                }
                playError = if (e.errorCode in 2000..2999) "Keine Verbindung zum Video-Server – prüfe dein Internet."
                    else "Wiedergabe fehlgeschlagen (${e.errorCodeName})"
            }
            override fun onIsPlayingChanged(isPlaying: Boolean) { activity.pipAllowed = isPlaying; if (isPlaying) retries = 0 }
        }
        player.addListener(l)
        onDispose {
            if (player.duration > 0) Store.setPosition(id, player.currentPosition / 1000, player.duration / 1000)
            player.removeListener(l)
            player.release()
            activity.pipAllowed = false
        }
    }
    LaunchedEffect(player) {
        while (true) {
            delay(5000)
            if (player.isPlaying && player.duration > 0) Store.setPosition(id, player.currentPosition / 1000, player.duration / 1000)
        }
    }

    // fullscreen: landscape, without system bars
    DisposableEffect(fullscreen) {
        val win = activity.window
        val ctl = WindowCompat.getInsetsController(win, win.decorView)
        if (fullscreen) {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            ctl.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            ctl.hide(WindowInsetsCompat.Type.systemBars())
        }
        onFullscreen(fullscreen)
        onDispose {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            ctl.show(WindowInsetsCompat.Type.systemBars())
            onFullscreen(false)
        }
    }
    BackHandler(enabled = fullscreen) { fullscreen = false }

    val playerView: @Composable (Modifier) -> Unit = { mod ->
        AndroidView(
            factory = { c ->
                PlayerView(c).apply {
                    this.player = player
                    setShowSubtitleButton(true)
                    setShowNextButton(false)
                    setShowPreviousButton(false)
                    setFullscreenButtonClickListener { fs -> fullscreen = fs }
                    resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                    setBackgroundColor(android.graphics.Color.BLACK)
                }
            },
            update = { it.useController = !inPip; it.setFullscreenButtonState(fullscreen) },
            modifier = mod,
        )
    }

    if (inPip || fullscreen) {
        Box(Modifier.fillMaxSize().background(Color.Black)) { playerView(Modifier.fillMaxSize()) }
        return
    }

    val d = data
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            Box(Modifier.statusBarsPadding().fillMaxWidth().aspectRatio(16f / 9f).background(Color.Black), contentAlignment = Alignment.Center) {
                when {
                    playError != null -> Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(16.dp)) {
                        Text(playError!!, color = Color.White)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 10.dp)) {
                            GradButton(onClick = { playError = null; data = null; attempt++ }) { Text("Erneut") }
                            OutlinedButton(onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=$id"))) }) { Text("Auf YouTube", color = Color.White) }
                        }
                    }
                    d != null -> playerView(Modifier.fillMaxSize())
                    error == null -> CircularProgressIndicator()
                }
            }
        }
        if (d == null) {
            val bot = error as? Yt.BotBlocked
            if (bot != null) item { BotNotice(bot.until, id) { error = null; attempt++ } }
            else if (error != null) item {
                EmptyState("🛰️", "Video konnte nicht geladen werden", error?.message?.take(200) ?: "") {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GradButton(onClick = { attempt++ }) { Text("Erneut versuchen") }
                        OutlinedButton(onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=$id"))) }) { Text("Auf YouTube") }
                    }
                }
            }
            return@LazyColumn
        }
        item { WatchInfo(d, height, onHeight = { height = it }, onPlayAsMusic = {
            player.pause()
            Music.play(listOf(d.video), 0, player.currentPosition / 1000)
            nav.openPlayer()
        }) }
        if (d.related.isNotEmpty()) item { Text("Als Nächstes", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(16.dp, 18.dp, 16.dp, 6.dp)) }
        items(d.related) { v -> VideoRow(v) { nav.nav.navigate("watch/" + it.id) } }
    }
}

@Composable
private fun WatchInfo(d: StreamData, height: Int, onHeight: (Int) -> Unit, onPlayAsMusic: () -> Unit) {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val v = d.video
    val subs by Store.subs.collectAsState()
    val likes by Store.likes.collectAsState()
    val saved by Store.saved.collectAsState()
    val reactions by Store.reactions.collectAsState()
    var descOpen by remember { mutableStateOf(false) }
    var qualityOpen by remember { mutableStateOf(false) }
    var confirmHide by remember { mutableStateOf(false) }
    val subbed = subs.any { it.id == v.uploaderUrl }
    val liked = likes.any { it.id == v.id }
    val isSaved = saved.any { it.id == v.id }
    val reaction = reactions[v.id]?.emoji

    Column(Modifier.padding(16.dp)) {
        Text(v.title, style = MaterialTheme.typography.titleLarge)
        val meta = listOfNotNull(
            if (v.views >= 0) num(v.views) + " Aufrufe" else null,
            germanDate(d.uploadDate).takeIf { it.isNotEmpty() },
            if (d.likes > 0) "👍 " + num(d.likes) else null,
        ).joinToString(" · ")
        if (meta.isNotEmpty()) Text(meta, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp))

        Row(Modifier.padding(top = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Avatar(v.uploaderAvatar, v.uploaderName, 40, Modifier.clickable { nav.channel(v.uploaderUrl) })
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f).clickable { nav.channel(v.uploaderUrl) }) {
                Text(v.uploaderName + if (v.verified) " ✓" else "", fontWeight = FontWeight.Bold)
                if (d.subscribers > 0) Text(num(d.subscribers) + " Abonnenten", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (v.uploaderUrl.isNotEmpty()) {
                if (subbed) OutlinedButton(onClick = { Store.toggleSub(Channel(v.uploaderUrl, v.uploaderName, v.uploaderAvatar)); nav.toast("Abo entfernt") }) { Text("Abonniert ✓") }
                else GradButton(onClick = { Store.toggleSub(Channel(v.uploaderUrl, v.uploaderName, v.uploaderAvatar)); nav.toast("${v.uploaderName} abonniert") }) { Text("Abonnieren") }
            }
        }

        // emotions
        Row(Modifier.padding(top = 14.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            REACTIONS.forEach { (e, name) ->
                Box(
                    Modifier.clip(RoundedCornerShape(14.dp))
                        .background(if (reaction == e) MaterialTheme.colorScheme.primary.copy(alpha = .25f) else MaterialTheme.colorScheme.surfaceVariant)
                        .clickable { val r = Store.setReaction(v, e); if (r != null) nav.toast("${em(r)} $name") }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                ) { Text(em(e), fontSize = 22.sp) }
            }
        }

        LazyRow(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            item { FilledTonalButton(onClick = { val on = Store.toggleLike(v); nav.toast(if (on) "❤️ Gefällt dir – unter Sammlung → Gefällt mir" else "Like entfernt") }) { Text(if (liked) "❤️ Gefällt mir" else em("🤍 Gefällt mir")) } }
            item { FilledTonalButton(onClick = { val on = Store.toggleSaved(v); nav.toast(if (on) "Für später gespeichert" else "Aus „Später“ entfernt") }) { Text(if (isSaved) "🔖 Gespeichert" else "🔖 Später") } }
            item { FilledTonalButton(onClick = onPlayAsMusic) { Text("🎧 Nur Ton") } }
            item {
                Box {
                    FilledTonalButton(onClick = { qualityOpen = true }) { Text("⚙ " + if (height <= 0) "Auto" else "${height}p") }
                    DropdownMenu(qualityOpen, { qualityOpen = false }) {
                        DropdownMenuItem({ Text("Automatisch (bis 720p)") }, { onHeight(0); qualityOpen = false })
                        d.qualities.forEach { q -> DropdownMenuItem({ Text("${q}p") }, { onHeight(q); qualityOpen = false }) }
                    }
                }
            }
            item {
                FilledTonalButton(onClick = {
                    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "https://www.youtube.com/watch?v=${v.id}"), "Teilen"))
                }) { Text("↗ Teilen") }
            }
            if (v.uploaderUrl.isNotEmpty()) item { FilledTonalButton(onClick = { confirmHide = true }) { Text("🚫 Kanal ausblenden") } }
        }

        if (d.description.isNotBlank()) {
            val text = android.text.Html.fromHtml(d.description, android.text.Html.FROM_HTML_MODE_COMPACT).toString().trim()
            Text(
                text, maxLines = if (descOpen) Int.MAX_VALUE else 3,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 14.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant).clickable { descOpen = !descOpen }.padding(12.dp),
            )
        }
    }

    if (confirmHide) AlertDialog(
        onDismissRequest = { confirmHide = false },
        title = { Text("„${v.uploaderName}“ ausblenden?") },
        text = { Text("Videos dieses Kanals erscheinen dann nirgends mehr. Rückgängig in den Einstellungen.") },
        confirmButton = { TextButton(onClick = { confirmHide = false; Store.hideChannel(Channel(v.uploaderUrl, v.uploaderName, v.uploaderAvatar)); nav.toast("Kanal ausgeblendet"); nav.back() }) { Text("Ausblenden") } },
        dismissButton = { TextButton(onClick = { confirmHide = false }) { Text("Abbrechen") } },
    )
}

/** YouTube is slowing this device down ("confirm you're not a bot"): wait, then try again by itself. */
@Composable
private fun BotNotice(until: Long, id: String, onRetry: () -> Unit) {
    val ctx = LocalContext.current
    var left by remember(until) { mutableStateOf(((until - System.currentTimeMillis()) / 1000).coerceAtLeast(0)) }
    LaunchedEffect(until) {
        while (true) {
            left = ((until - System.currentTimeMillis()) / 1000).coerceAtLeast(0)
            if (left == 0L) { Yt.retryNow(id); onRetry(); break }
            delay(1000)
        }
    }
    EmptyState("🐢", "YouTube bremst gerade",
        "Von deinem Internetanschluss kamen kurz hintereinander viele Anfragen. YouTube lässt deshalb für ein paar Minuten keine Videos an Apps raus. Strova wartet und versucht es von selbst erneut – in ${fmt(left)}.") {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GradButton(onClick = { Yt.retryNow(id); onRetry() }) { Text("Jetzt versuchen") }
            OutlinedButton(onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=$id"))) }) { Text("Im Browser") }
        }
    }
}
