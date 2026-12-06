package app.strova.kotlin.data

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Everything stays on this device – like the web app's store.js (same keys, same shapes). */
object Store {
    val json = Json { ignoreUnknownKeys = true; explicitNulls = false; coerceInputValues = true; encodeDefaults = true }
    private lateinit var prefs: SharedPreferences

    private const val LIMIT_HISTORY = 300

    private val videoList = ListSerializer(Video.serializer())
    private val channelList = ListSerializer(Channel.serializer())
    private val playlistList = ListSerializer(Playlist.serializer())
    private val reactionMap = MapSerializer(String.serializer(), Video.serializer())
    private val positionMap = MapSerializer(String.serializer(), Position.serializer())
    private val longMap = MapSerializer(String.serializer(), Long.serializer())

    lateinit var settings: MutableStateFlow<Settings>; private set
    lateinit var subs: MutableStateFlow<List<Channel>>; private set
    lateinit var hidden: MutableStateFlow<List<Channel>>; private set
    lateinit var history: MutableStateFlow<List<Video>>; private set
    lateinit var saved: MutableStateFlow<List<Video>>; private set
    lateinit var likes: MutableStateFlow<List<Video>>; private set
    lateinit var reactions: MutableStateFlow<Map<String, Video>>; private set
    lateinit var positions: MutableStateFlow<Map<String, Position>>; private set

    // music library (web: strova.music.*)
    lateinit var liked: MutableStateFlow<List<Video>>; private set
    lateinit var playlists: MutableStateFlow<List<Playlist>>; private set
    lateinit var recent: MutableStateFlow<List<Video>>; private set
    lateinit var musicPos: MutableStateFlow<Map<String, Long>>; private set

    fun init(ctx: Context) {
        prefs = ctx.getSharedPreferences("strova", Context.MODE_PRIVATE)
        settings = MutableStateFlow(read("settings", Settings.serializer(), Settings()))
        subs = MutableStateFlow(read("subs", channelList, emptyList()))
        hidden = MutableStateFlow(read("hidden", channelList, emptyList()))
        history = MutableStateFlow(read("history", videoList, emptyList()))
        saved = MutableStateFlow(read("saved", videoList, emptyList()))
        likes = MutableStateFlow(read("likes", videoList, emptyList()))
        reactions = MutableStateFlow(read("reactions", reactionMap, emptyMap()))
        positions = MutableStateFlow(read("positions", positionMap, emptyMap()))
        liked = MutableStateFlow(read("music.liked", videoList, emptyList()))
        playlists = MutableStateFlow(read("music.playlists", playlistList, emptyList()))
        recent = MutableStateFlow(read("music.recent", videoList, emptyList()))
        musicPos = MutableStateFlow(read("music.pos", longMap, emptyMap()))
    }

    private fun <T> read(key: String, ser: KSerializer<T>, fallback: T): T =
        try { prefs.getString(key, null)?.let { json.decodeFromString(ser, it) } ?: fallback } catch (e: Exception) { fallback }

    private fun <T> write(key: String, ser: KSerializer<T>, flow: MutableStateFlow<T>, value: T) {
        flow.value = value
        prefs.edit().putString(key, json.encodeToString(ser, value)).apply()
    }

    private fun slim(v: Video) = Video(v.id, v.title, v.thumbnail, v.uploaderName, v.uploaderUrl, v.uploaderAvatar, v.duration)

    // ── settings ──
    fun update(change: (Settings) -> Settings) = write("settings", Settings.serializer(), settings, change(settings.value))

    // ── subscriptions ──
    fun isSubbed(id: String) = subs.value.any { it.id == id }
    fun toggleSub(c: Channel): Boolean {
        val on = isSubbed(c.id)
        write("subs", channelList, subs, if (on) subs.value.filter { it.id != c.id } else listOf(Channel(c.id, c.name, c.avatar)) + subs.value)
        return !on
    }

    // ── hidden channels ──
    fun isHidden(id: String) = id.isNotEmpty() && hidden.value.any { it.id == id }
    fun hideChannel(c: Channel) { if (!isHidden(c.id)) write("hidden", channelList, hidden, listOf(Channel(c.id, c.name, c.avatar)) + hidden.value) }
    fun unhideChannel(id: String) = write("hidden", channelList, hidden, hidden.value.filter { it.id != id })

    // ── history ──
    fun addHistory(v: Video) {
        if (!settings.value.saveHistory) return
        write("history", videoList, history, (listOf(slim(v).copy(at = System.currentTimeMillis())) + history.value.filter { it.id != v.id }).take(LIMIT_HISTORY))
    }
    fun clearHistory() {
        write("history", videoList, history, emptyList())
        write("positions", positionMap, positions, emptyMap())
    }

    // ── watch later ──
    fun isSaved(id: String) = saved.value.any { it.id == id }
    fun toggleSaved(v: Video): Boolean {
        val on = isSaved(v.id)
        write("saved", videoList, saved, if (on) saved.value.filter { it.id != v.id } else listOf(slim(v).copy(at = System.currentTimeMillis())) + saved.value)
        return !on
    }

    // ── likes ──
    fun isLiked(id: String) = likes.value.any { it.id == id }
    fun toggleLike(v: Video): Boolean {
        val on = isLiked(v.id)
        write("likes", videoList, likes, (if (on) likes.value.filter { it.id != v.id } else listOf(slim(v).copy(at = System.currentTimeMillis())) + likes.value).take(1000))
        return !on
    }

    // ── reactions (emotions) ──
    fun reactionOf(id: String) = reactions.value[id]?.emoji
    fun setReaction(v: Video, emoji: String?): String? {
        val all = reactions.value.toMutableMap()
        val result = if (emoji == null || all[v.id]?.emoji == emoji) { all.remove(v.id); null } else {
            all[v.id] = slim(v).copy(emoji = emoji, at = System.currentTimeMillis()); emoji
        }
        write("reactions", reactionMap, reactions, all)
        return result
    }

    // ── resume positions (seconds) ──
    fun position(id: String) = positions.value[id]
    fun setPosition(id: String, t: Long, d: Long) {
        val all = positions.value.toMutableMap()
        if (d <= 0 || t < 5 || t > d - 8) all.remove(id) else all[id] = Position(t, d)
        while (all.size > 500) all.remove(all.keys.first())
        positions.value = all
        prefs.edit().putString("positions", json.encodeToString(positionMap, all)).apply()
    }

    // ── music library ──
    fun isTrackLiked(id: String) = liked.value.any { it.id == id }
    fun toggleTrackLike(t: Video): Boolean {
        val on = isTrackLiked(t.id)
        write("music.liked", videoList, liked, if (on) liked.value.filter { it.id != t.id } else listOf(slim(t).copy(at = System.currentTimeMillis())) + liked.value)
        return !on
    }
    fun addRecent(t: Video) = write("music.recent", videoList, recent, (listOf(slim(t).copy(at = System.currentTimeMillis())) + recent.value.filter { it.id != t.id }).take(100))
    fun createPlaylist(name: String): Playlist {
        val p = Playlist("pl" + System.currentTimeMillis().toString(36), name.trim().ifEmpty { "Neue Playlist" }, emptyList(), System.currentTimeMillis())
        write("music.playlists", playlistList, playlists, listOf(p) + playlists.value)
        return p
    }
    fun deletePlaylist(id: String) = write("music.playlists", playlistList, playlists, playlists.value.filter { it.id != id })
    fun addToPlaylist(id: String, t: Video): Boolean {
        var added = false
        write("music.playlists", playlistList, playlists, playlists.value.map {
            if (it.id == id && it.tracks.none { x -> x.id == t.id }) { added = true; it.copy(tracks = it.tracks + slim(t)) } else it
        })
        return added
    }
    fun removeFromPlaylist(id: String, trackId: String) =
        write("music.playlists", playlistList, playlists, playlists.value.map { if (it.id == id) it.copy(tracks = it.tracks.filter { x -> x.id != trackId }) else it })

    /** Long mixes remember where you were (from 20 min, max. 40 entries). */
    fun musicPosition(id: String) = musicPos.value[id]?.takeIf { it > 30 } ?: 0L
    fun setMusicPosition(id: String, t: Long) {
        val all = LinkedHashMap(musicPos.value)
        all.remove(id)
        if (t > 30) all[id] = t
        while (all.size > 40) all.remove(all.keys.first())
        musicPos.value = all
        prefs.edit().putString("music.pos", json.encodeToString(longMap, all)).apply()
    }

    // ── backup: same format as the web app (Einstellungen → Sichern) ──
    fun exportAll(): String = json.encodeToString(JsonObject.serializer(), buildJsonObject {
        put("app", JsonPrimitive("strova"))
        put("settings", json.encodeToJsonElement(Settings.serializer(), settings.value))
        put("subs", json.encodeToJsonElement(channelList, subs.value))
        put("history", json.encodeToJsonElement(videoList, history.value))
        put("saved", json.encodeToJsonElement(videoList, saved.value))
        put("likes", json.encodeToJsonElement(videoList, likes.value))
        put("reactions", json.encodeToJsonElement(reactionMap, reactions.value))
        put("positions", json.encodeToJsonElement(positionMap, positions.value))
        put("hidden", json.encodeToJsonElement(channelList, hidden.value))
        put("music", buildJsonObject {
            put("liked", json.encodeToJsonElement(videoList, liked.value))
            put("playlists", json.encodeToJsonElement(playlistList, playlists.value))
            put("recent", json.encodeToJsonElement(videoList, recent.value))
        })
    })

    /** Imports a Strova backup (web or Kotlin) or a NewPipe/LibreTube subscription export. Returns a short summary. */
    fun importAll(text: String): String {
        val root = json.parseToJsonElement(text).jsonObject
        val done = mutableListOf<String>()
        root["subscriptions"]?.let { arr ->
            val have = subs.value.map { it.id }.toSet()
            val add = arr.jsonArray.mapNotNull { el ->
                val o = el.jsonObject
                val id = channelIdFromUrl((o["url"] ?: o["channelId"])?.jsonPrimitive?.content ?: "")
                if (id.isEmpty() || id in have) null else Channel(id, o["name"]?.jsonPrimitive?.content ?: "", o["avatar"]?.jsonPrimitive?.content ?: "")
            }
            write("subs", channelList, subs, subs.value + add); done += "${add.size} Abos"
        }
        fun <T> take(key: String, ser: KSerializer<T>, flow: MutableStateFlow<T>, prefKey: String = key, el: JsonElement? = root[key]) {
            if (el == null || el is kotlinx.serialization.json.JsonNull) return
            try { write(prefKey, ser, flow, json.decodeFromJsonElement(ser, el)); done += key } catch (e: Exception) { }
        }
        take("settings", Settings.serializer(), settings)
        take("subs", channelList, subs)
        take("history", videoList, history)
        take("saved", videoList, saved)
        take("likes", videoList, likes)
        take("reactions", reactionMap, reactions)
        take("positions", positionMap, positions)
        take("hidden", channelList, hidden)
        (root["music"] as? JsonObject)?.let { m ->
            take("liked", videoList, liked, "music.liked", m["liked"])
            take("playlists", playlistList, playlists, "music.playlists", m["playlists"])
            take("recent", videoList, recent, "music.recent", m["recent"])
        }
        return if (done.isEmpty()) "Nichts gefunden, was Strova kennt" else "Übernommen: " + done.joinToString(", ")
    }

    fun channelIdFromUrl(url: String): String {
        val m = Regex("(UC[\\w-]{20,24})").find(url)
        return m?.value ?: url.substringAfterLast('/').substringBefore('?')
    }

    val settingsFlow: StateFlow<Settings> get() = settings
}
