package app.strova.kotlin.player

import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.os.Bundle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import app.strova.kotlin.data.Store
import app.strova.kotlin.data.Video
import com.google.common.util.concurrent.MoreExecutors
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.guava.await
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/** The app's side of the music player: queue, state for the UI, remembering positions of long mixes. */
object Music {
    private const val LONG = 1200L // from 20 min the position is remembered
    private var controller: MediaController? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var tracks: List<Video> = emptyList()

    private val _current = MutableStateFlow<Video?>(null)
    val current: StateFlow<Video?> = _current
    private val _playing = MutableStateFlow(false)
    val playing: StateFlow<Boolean> = _playing
    private val _loading = MutableStateFlow(false)
    val loading: StateFlow<Boolean> = _loading
    private val _position = MutableStateFlow(0L to 0L) // ms, duration ms
    val position: StateFlow<Pair<Long, Long>> = _position
    private val _queue = MutableStateFlow<List<Video>>(emptyList())
    val queue: StateFlow<List<Video>> = _queue
    private val _index = MutableStateFlow(0)
    val index: StateFlow<Int> = _index
    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error
    private val _shuffle = MutableStateFlow(false)
    val shuffle: StateFlow<Boolean> = _shuffle
    private val _repeat = MutableStateFlow(Player.REPEAT_MODE_OFF)
    val repeat: StateFlow<Int> = _repeat

    fun connect(ctx: Context) {
        if (controller != null) return
        val token = SessionToken(ctx, ComponentName(ctx, MusicService::class.java))
        scope.launch {
            val c = MediaController.Builder(ctx, token).buildAsync().await()
            controller = c
            c.addListener(object : Player.Listener {
                override fun onEvents(player: Player, events: Player.Events) = sync()
                override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                    // YouTube's bot check: skipping would only ask again – pause and say so
                    val id = c.currentMediaItem?.mediaId
                    if (id != null && app.strova.kotlin.data.Yt.botWait(id) > 0) {
                        _error.value = "🐢 YouTube bremst gerade – in ein paar Minuten geht es wieder."
                        c.pause()
                        return
                    }
                    _error.value = "Song konnte nicht geladen werden – nächster"
                    if (c.hasNextMediaItem()) { c.seekToNextMediaItem(); c.prepare(); c.play() }
                }
            })
            sync()
            // keep the UI's progress bar moving, save positions of long mixes
            while (isActive) {
                delay(1000)
                val p = controller ?: continue
                _position.value = p.currentPosition to p.duration.coerceAtLeast(0)
                val cur = _current.value
                if (cur != null && p.isPlaying && p.duration / 1000 >= LONG) Store.setMusicPosition(cur.id, p.currentPosition / 1000)
            }
        }
    }

    private fun sync() {
        val c = controller ?: return
        _playing.value = c.isPlaying
        _loading.value = c.playbackState == Player.STATE_BUFFERING
        _index.value = c.currentMediaItemIndex
        _shuffle.value = c.shuffleModeEnabled
        _repeat.value = c.repeatMode
        val id = c.currentMediaItem?.mediaId
        val t = tracks.firstOrNull { it.id == id }
        if (t != null && t.id != _current.value?.id) {
            _current.value = t
            Store.addRecent(t)
        } else if (t == null && c.mediaItemCount == 0) _current.value = null
        _position.value = c.currentPosition to c.duration.coerceAtLeast(0)
    }

    private fun item(t: Video) = MediaItem.Builder()
        .setMediaId(t.id)
        .setUri(MusicService.uriFor(t.id))
        .setMediaMetadata(
            MediaMetadata.Builder()
                .setTitle(t.title)
                .setArtist(t.uploaderName.removeSuffix(" - Topic"))
                .setArtworkUri(Uri.parse("https://i.ytimg.com/vi/${t.id}/hqdefault.jpg"))
                .setExtras(Bundle().apply { putLong("duration", t.duration) })
                .build()
        ).build()

    /** Plays a list starting at [start]; long mixes continue where you were. */
    fun play(list: List<Video>, start: Int = 0, at: Long? = null) {
        val c = controller ?: return
        tracks = list
        _queue.value = list
        val t = list.getOrNull(start) ?: return
        val resume = at ?: if (t.duration >= LONG) Store.musicPosition(t.id) else 0L
        c.setMediaItems(list.map(::item), start, resume * 1000)
        c.prepare()
        c.play()
        _current.value = t
        Store.addRecent(t)
        _error.value = null
    }

    fun toggle() { controller?.let { if (it.isPlaying) it.pause() else { if (it.playbackState == Player.STATE_IDLE) it.prepare(); it.play() } } }
    fun next() { controller?.seekToNextMediaItem() }
    fun prev() { controller?.let { if (it.currentPosition > 4000) it.seekTo(0) else it.seekToPreviousMediaItem() } }
    fun seek(ms: Long) { controller?.seekTo(ms) }
    fun jump(i: Int) { controller?.seekTo(i, 0) }
    fun toggleShuffle() { controller?.let { it.shuffleModeEnabled = !it.shuffleModeEnabled } }
    fun cycleRepeat() {
        controller?.let { it.repeatMode = when (it.repeatMode) { Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL; Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE; else -> Player.REPEAT_MODE_OFF } }
    }
    fun pause() { controller?.pause() }
    fun stop() { controller?.let { it.stop(); it.clearMediaItems() }; tracks = emptyList(); _queue.value = emptyList(); _current.value = null }

    fun playNext(t: Video) {
        val c = controller ?: return
        if (c.mediaItemCount == 0) { play(listOf(t)); return }
        tracks = tracks + t
        val at = c.currentMediaItemIndex + 1
        c.addMediaItem(at, item(t))
        _queue.value = _queue.value.toMutableList().apply { add(at.coerceAtMost(size), t) }
    }

    fun addToQueue(t: Video) {
        val c = controller ?: return
        if (c.mediaItemCount == 0) { play(listOf(t)); return }
        tracks = tracks + t
        c.addMediaItem(item(t))
        _queue.value = _queue.value + t
    }

    fun clearError() { _error.value = null }
}
