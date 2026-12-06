package app.strova.kotlin.ui

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.strova.kotlin.data.Channel
import app.strova.kotlin.data.Store
import app.strova.kotlin.data.Video
import coil.compose.AsyncImage

@Composable
fun Thumb(v: Video, modifier: Modifier = Modifier) {
    val positions by Store.positions.collectAsState()
    val reactions by Store.reactions.collectAsState()
    val pos = positions[v.id]
    Box(modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
        AsyncImage(model = v.thumbnail.ifEmpty { "https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" }, contentDescription = null,
            contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
        reactions[v.id]?.emoji?.let {
            Text(em(it), fontSize = 18.sp, modifier = Modifier.align(Alignment.TopStart).padding(8.dp))
        }
        val badge = if (v.live) "LIVE" else if (v.duration > 0) fmt(v.duration) else null
        if (badge != null) Text(badge, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold,
            modifier = Modifier.align(Alignment.BottomEnd).padding(8.dp)
                .background(if (v.live) Color(0xFFE11D48) else Color(0xCC000000), RoundedCornerShape(6.dp)).padding(horizontal = 6.dp, vertical = 2.dp))
        if (pos != null && pos.d > 0) {
            Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(4.dp).background(Color(0x66FFFFFF))) {
                Box(Modifier.fillMaxWidth((pos.t.toFloat() / pos.d).coerceIn(0f, 1f)).height(4.dp).background(StrovaGradient))
            }
        }
    }
}

@Composable
fun Avatar(url: String, name: String, size: Int = 36, modifier: Modifier = Modifier) {
    if (url.isNotEmpty()) {
        AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop,
            modifier = modifier.size(size.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surfaceVariant))
    } else {
        Box(modifier.size(size.dp).clip(CircleShape).background(StrovaGradient), contentAlignment = Alignment.Center) {
            Text(name.trim().take(1).uppercase().ifEmpty { "?" }, color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size / 2.4).sp)
        }
    }
}

@Composable
fun VideoCard(v: Video, onOpen: (Video) -> Unit, onChannel: (String) -> Unit, modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth().clickable { onOpen(v) }.padding(horizontal = 16.dp, vertical = 10.dp)) {
        Thumb(v)
        Row(Modifier.padding(top = 10.dp)) {
            if (v.uploaderAvatar.isNotEmpty() || v.uploaderName.isNotEmpty()) {
                Avatar(v.uploaderAvatar, v.uploaderName, 36, Modifier.clickable(enabled = v.uploaderUrl.isNotEmpty()) { onChannel(v.uploaderUrl) })
                Spacer(Modifier.width(12.dp))
            }
            Column(Modifier.weight(1f)) {
                Text(v.title, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                val sub = listOfNotNull(
                    v.uploaderName.takeIf { it.isNotEmpty() }?.let { it + if (v.verified) " ✓" else "" },
                    if (v.views >= 0) num(v.views) + " Aufrufe" else null,
                    germanDate(v.uploaded).takeIf { it.isNotEmpty() } ?: ago(v.at).takeIf { it.isNotEmpty() },
                ).joinToString(" · ")
                if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
            }
        }
    }
}

/** Compact row (related videos, history). */
@Composable
fun VideoRow(v: Video, onOpen: (Video) -> Unit) {
    Row(Modifier.fillMaxWidth().clickable { onOpen(v) }.padding(horizontal = 16.dp, vertical = 6.dp)) {
        Thumb(v, Modifier.width(160.dp))
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(v.title, style = MaterialTheme.typography.titleSmall, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Text(v.uploaderName, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
            if (v.views >= 0) Text(num(v.views) + " Aufrufe", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
fun ChannelRow(c: Channel, onOpen: (String) -> Unit) {
    Row(Modifier.fillMaxWidth().clickable { onOpen(c.id) }.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Avatar(c.avatar, c.name, 56)
        Spacer(Modifier.width(14.dp))
        Column {
            Text(c.name + if (c.verified) " ✓" else "", style = MaterialTheme.typography.titleMedium)
            val sub = listOfNotNull(if (c.subscribers > 0) num(c.subscribers) + " Abonnenten" else null, if (c.videos > 0) "${c.videos} Videos" else null).joinToString(" · ")
            if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
fun EmptyState(emoji: String, title: String, text: String, action: (@Composable () -> Unit)? = null) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 48.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(emoji, fontSize = 52.sp)
        Spacer(Modifier.height(12.dp))
        Text(title, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        Text(text, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
        if (action != null) { Spacer(Modifier.height(16.dp)); action() }
    }
}

@Composable
fun ErrorState(err: Throwable?, retry: () -> Unit) {
    val msg = err?.message?.take(200) ?: "Unbekannter Fehler"
    EmptyState("🛰️", "Keine Verbindung zu YouTube", "$msg – probiere es erneut.") {
        GradButton(onClick = retry) { Text("Erneut versuchen") }
    }
}

@Composable
fun Loading(modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
}

/** Grey placeholder cards while loading. */
fun LazyListScope.skeletons(n: Int = 4) {
    items(n) {
        val t = rememberInfiniteTransition(label = "sk")
        val a by t.animateFloat(0.35f, 0.8f, infiniteRepeatable(tween(800), RepeatMode.Reverse), label = "a")
        Column(Modifier.padding(horizontal = 16.dp, vertical = 10.dp).alpha(a)) {
            Box(Modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surfaceVariant))
            Box(Modifier.padding(top = 10.dp).fillMaxWidth(0.8f).height(14.dp).clip(RoundedCornerShape(6.dp)).background(MaterialTheme.colorScheme.surfaceVariant))
            Box(Modifier.padding(top = 6.dp).fillMaxWidth(0.5f).height(12.dp).clip(RoundedCornerShape(6.dp)).background(MaterialTheme.colorScheme.surfaceVariant))
        }
    }
}

/** "Mehr laden" at the end of a list – loads by itself when it scrolls into view. */
@Composable
fun MoreLoader(loading: Boolean, onMore: () -> Unit) {
    LaunchedEffect(Unit) { if (!loading) onMore() }
    Box(Modifier.fillMaxWidth().padding(20.dp), contentAlignment = Alignment.Center) {
        if (loading) CircularProgressIndicator(Modifier.size(28.dp)) else OutlinedButton(onClick = onMore) { Text("Mehr laden") }
    }
}

@Composable
fun ChipRow(items: List<Pair<String, String>>, selected: String?, onPick: (String) -> Unit) {
    androidx.compose.foundation.lazy.LazyRow(
        contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items(items.size) { i ->
            val (key, label) = items[i]
            StrovaChip(label, key == selected) { onPick(key) }
        }
    }
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier) {
    Text(text, style = MaterialTheme.typography.titleLarge, modifier = modifier.padding(start = 16.dp, end = 16.dp, top = 22.dp, bottom = 6.dp))
}

/** Columns for video lists: 1 on phones, more side by side on tablets / landscape (set by StrovaRoot). */
object GridLayout { var cols by androidx.compose.runtime.mutableIntStateOf(1) }

/** Video cards – as a grid on wide screens, like the web app. */
fun LazyListScope.videoGrid(videos: List<Video>, onOpen: (Video) -> Unit, onChannel: (String) -> Unit) {
    val cols = GridLayout.cols
    if (cols <= 1) { items(videos.size) { i -> VideoCard(videos[i], onOpen, onChannel) }; return }
    val rows = videos.chunked(cols)
    items(rows.size) { r ->
        Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp)) {
            rows[r].forEach { v -> Box(Modifier.weight(1f)) { VideoCard(v, onOpen, onChannel) } }
            repeat(cols - rows[r].size) { Spacer(Modifier.weight(1f)) }
        }
    }
}
