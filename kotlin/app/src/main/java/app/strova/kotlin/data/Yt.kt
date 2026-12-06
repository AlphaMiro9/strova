package app.strova.kotlin.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import org.schabi.newpipe.extractor.Image
import org.schabi.newpipe.extractor.InfoItem
import org.schabi.newpipe.extractor.Page
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.channel.ChannelInfo
import org.schabi.newpipe.extractor.channel.ChannelInfoItem
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabs
import org.schabi.newpipe.extractor.linkhandler.ListLinkHandler
import org.schabi.newpipe.extractor.linkhandler.SearchQueryHandler
import org.schabi.newpipe.extractor.search.SearchInfo
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import org.schabi.newpipe.extractor.stream.StreamType

/** YouTube via NewPipe Extractor – no API key, no account, no Google tracking. */
object Yt {
    private val yt get() = ServiceList.YouTube

    const val ALL = "all"
    const val VIDEOS = "videos"
    const val CHANNELS = "channels"
    const val SONGS = "music_songs"

    // ── mapping ──
    fun best(images: List<Image>?, max: Int = 720): String {
        if (images.isNullOrEmpty()) return ""
        val sorted = images.sortedBy { it.height }
        return (sorted.lastOrNull { it.height in 1..max } ?: sorted.last()).url
    }

    fun videoId(url: String): String {
        Regex("(?:v=|youtu\\.be/|shorts/|embed/|live/)([\\w-]{11})").find(url)?.let { return it.groupValues[1] }
        return if (Regex("^[\\w-]{11}$").matches(url)) url else url
    }

    fun channelId(url: String?): String = if (url.isNullOrEmpty()) "" else Store.channelIdFromUrl(url)

    private fun video(i: StreamInfoItem) = Video(
        id = videoId(i.url),
        title = i.name ?: "",
        thumbnail = best(i.thumbnails),
        uploaderName = i.uploaderName ?: "",
        uploaderUrl = channelId(i.uploaderUrl),
        uploaderAvatar = best(i.uploaderAvatars, 176),
        duration = i.duration.coerceAtLeast(0),
        views = i.viewCount,
        uploaded = i.textualUploadDate ?: "",
        uploadedAt = try { i.uploadDate?.instant?.toEpochMilli() ?: 0 } catch (e: Exception) { 0 },
        live = i.streamType == StreamType.LIVE_STREAM || i.streamType == StreamType.AUDIO_LIVE_STREAM,
        short = i.isShortFormContent,
        verified = i.isUploaderVerified,
    )

    private fun channel(i: ChannelInfoItem) = Channel(
        id = channelId(i.url), name = i.name ?: "", avatar = best(i.thumbnails, 176),
        subscribers = i.subscriberCount, videos = i.streamCount, verified = i.isVerified,
    )

    private fun items(list: List<InfoItem>): List<Item> {
        val s = Store.settings.value
        return list.mapNotNull {
            when (it) {
                is StreamInfoItem -> video(it).takeIf { v ->
                    !(s.hideShorts && v.short) && !(s.hideLive && v.live) && !Store.isHidden(v.uploaderUrl)
                }?.let { v -> Item.V(v) }
                is ChannelInfoItem -> Item.C(channel(it))
                else -> null
            }
        }
    }

    // ── search ──
    private fun query(q: String, filter: String): SearchQueryHandler =
        yt.searchQHFactory.fromQuery(q, if (filter == ALL) emptyList() else listOf(filter), "")

    suspend fun search(q: String, filter: String = ALL, next: Any? = null): ItemPage = withContext(Dispatchers.IO) {
        val qh = query(q, filter)
        if (next is Page) {
            val p = SearchInfo.getMoreItems(yt, qh, next)
            ItemPage(items(p.items), p.nextPage)
        } else {
            val info = SearchInfo.getInfo(yt, qh)
            ItemPage(items(info.relatedItems), info.nextPage)
        }
    }

    suspend fun videos(q: String, filter: String = VIDEOS, next: Any? = null): Pair<List<Video>, Any?> {
        val p = search(q, filter, next)
        return p.items.filterIsInstance<Item.V>().map { it.v } to p.next
    }

    suspend fun suggestions(q: String): List<String> = withContext(Dispatchers.IO) {
        try { yt.suggestionExtractor.suggestionList(q).take(8) } catch (e: Exception) { emptyList() }
    }

    // ── trends: YouTube removed its trending page in 2025 → music charts + gaming + a search ──
    suspend fun trending(): List<Video> = withContext(Dispatchers.IO) {
        val kiosks = try { yt.kioskList } catch (e: Exception) { null }
        val out = LinkedHashMap<String, Video>()
        for (id in listOf("Trending", "trending_music", "trending_gaming", "trending_movies_and_shows")) {
            if (out.size >= 40) break
            try {
                val ex = kiosks?.getExtractorById(id, null) ?: continue
                ex.fetchPage()
                ex.initialPage.items.forEach { (it as? StreamInfoItem)?.let { s -> video(s).let { v -> if (!Store.isHidden(v.uploaderUrl)) out.putIfAbsent(v.id, v) } } }
            } catch (e: Exception) { /* this kiosk is gone – try the next one */ }
        }
        if (out.size < 12) {
            try {
                items(SearchInfo.getInfo(yt, query("trends heute", VIDEOS)).relatedItems)
                    .filterIsInstance<Item.V>().forEach { out.putIfAbsent(it.v.id, it.v) }
            } catch (e: Exception) { if (out.isEmpty()) throw e }
        }
        out.values.toList()
    }

    // ── going easy on YouTube ──
    // Too many requests in a short time → YouTube answers "confirm you're not a bot". Stream infos are cached
    // for an hour; on the bot answer that video waits 3 min, after two hits within 2 min everything waits.
    class BotBlocked(val until: Long) : Exception("YouTube bremst gerade – Strova wartet kurz und versucht es dann erneut.")
    private const val BOT_PAUSE = 3 * 60 * 1000L
    @Volatile private var botUntil = 0L
    private val botIds = java.util.concurrent.ConcurrentHashMap<String, Long>()
    private val botHits = mutableListOf<Long>()
    private val infoCache = java.util.concurrent.ConcurrentHashMap<String, Pair<Long, StreamInfo>>()
    private val botText = Regex("not a bot|sign in to confirm|kein Bot", RegexOption.IGNORE_CASE)

    private fun isBot(e: Throwable?): Boolean {
        var t = e
        while (t != null) {
            if (t.javaClass.simpleName.contains("NotBot") || botText.containsMatchIn(t.message ?: "")) return true
            t = t.cause
        }
        return false
    }
    fun botWait(id: String): Long = maxOf(botUntil, botIds[id] ?: 0L).takeIf { it > System.currentTimeMillis() } ?: 0L
    fun retryNow(id: String) { botUntil = 0; synchronized(botHits) { botHits.clear() }; botIds.remove(id) }

    /** StreamInfo with cache and bot pause – video and music both go through here. */
    fun streamInfo(id: String): StreamInfo {
        val now = System.currentTimeMillis()
        infoCache[id]?.let { (t, i) -> if (now - t < 60 * 60 * 1000L) return i }
        botWait(id).let { if (it > 0) throw BotBlocked(it) }
        val i = try { StreamInfo.getInfo(yt, "https://www.youtube.com/watch?v=$id") } catch (e: Exception) {
            if (!isBot(e)) throw e
            val until = now + BOT_PAUSE
            botIds[id] = until
            synchronized(botHits) { botHits.removeAll { now - it > 2 * 60 * 1000L }; botHits.add(now); if (botHits.size >= 2) botUntil = until }
            throw BotBlocked(until)
        }
        botUntil = 0; synchronized(botHits) { botHits.clear() }; botIds.remove(id)
        infoCache[id] = now to i
        if (infoCache.size > 80) infoCache.keys.firstOrNull()?.let { infoCache.remove(it) }
        return i
    }

    // ── video ──
    suspend fun streams(id: String, maxHeight: Int = 1080): StreamData = withContext(Dispatchers.IO) {
        val info = streamInfo(id)
        val v = Video(
            id = id, title = info.name ?: "", thumbnail = best(info.thumbnails),
            uploaderName = info.uploaderName ?: "", uploaderUrl = channelId(info.uploaderUrl),
            uploaderAvatar = best(info.uploaderAvatars, 176), duration = info.duration, views = info.viewCount,
            live = info.streamType == StreamType.LIVE_STREAM, verified = info.isUploaderVerified,
        )
        // video without sound (high quality) + sound, merged by the player
        val videoOnly = info.videoOnlyStreams.filter { it.isUrl && it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP }
        val byHeight = videoOnly
            .filter { it.codec?.startsWith("avc1") == true || it.format?.name == "MPEG_4" }
            .groupBy { it.height }
            .mapValues { (_, l) -> l.maxByOrNull { it.fps }!!.content }
        val audio = info.audioStreams.filter { it.isUrl && it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP }
            .filter { it.audioTrackType == null || it.audioTrackType.toString() == "ORIGINAL" }
            .sortedWith(compareByDescending<org.schabi.newpipe.extractor.stream.AudioStream> { it.format?.name == "M4A" }.thenByDescending { it.averageBitrate })
            .firstOrNull()
            ?: info.audioStreams.filter { it.isUrl }.maxByOrNull { it.averageBitrate }
        val muxed = info.videoStreams.filter { it.isUrl && it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP }.maxByOrNull { it.height }
        val pick = byHeight.keys.filter { it <= maxHeight }.maxOrNull() ?: byHeight.keys.minOrNull()
        StreamData(
            video = v,
            description = try { info.description?.content() ?: "" } catch (e: Exception) { "" },
            likes = info.likeCount,
            subscribers = info.uploaderSubscriberCount,
            uploadDate = info.textualUploadDate ?: "",
            related = items(info.relatedItems ?: emptyList()).filterIsInstance<Item.V>().map { it.v },
            hls = info.hlsUrl?.takeIf { it.isNotEmpty() },
            videoUrl = pick?.let { byHeight[it] },
            audioUrl = audio?.content,
            muxedUrl = muxed?.content,
            qualities = byHeight.keys.sortedDescending(),
            videoOnlyByHeight = byHeight,
            subtitles = info.subtitles.filter { it.isUrl }.map {
                val ext = it.extension ?: "vtt"
                Subtitle(it.content, it.languageTag ?: "", it.displayLanguageName ?: it.languageTag ?: "", it.isAutoGenerated,
                    when (ext) { "vtt" -> "text/vtt"; "ttml" -> "application/ttml+xml"; "srt" -> "application/x-subrip"; else -> "text/vtt" })
            }.sortedWith(compareBy<Subtitle> { it.auto }.thenBy { !it.lang.startsWith("de") }),
        )
    }

    /** Only the sound of a video – for the music player (background, lock screen). */
    fun audioUrlBlocking(id: String): String {
        val info = streamInfo(id)
        val audio = info.audioStreams.filter { it.isUrl && it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP }
            .sortedWith(compareByDescending<org.schabi.newpipe.extractor.stream.AudioStream> { it.format?.name == "M4A" }.thenByDescending { it.averageBitrate })
            .firstOrNull()
        return audio?.content
            ?: info.hlsUrl?.takeIf { it.isNotEmpty() }
            ?: info.videoStreams.firstOrNull { it.isUrl }?.content
            ?: throw IllegalStateException("Kein Ton für dieses Video gefunden")
    }

    // ── channels ──
    suspend fun channel(id: String, next: Any? = null): ChannelPage = withContext(Dispatchers.IO) {
        val url = if (id.startsWith("http")) id else "https://www.youtube.com/channel/$id"
        val info = ChannelInfo.getInfo(yt, url)
        val ch = Channel(channelId(info.url).ifEmpty { id }, info.name ?: "", best(info.avatars, 176), info.subscriberCount, -1, info.isVerified)
        val tab = info.tabs.firstOrNull { it.contentFilters.contains(ChannelTabs.VIDEOS) }
        if (tab == null) return@withContext ChannelPage(ch, best(info.banners, 1080), info.description ?: "", emptyList(), null)
        if (next is Pair<*, *>) {
            @Suppress("UNCHECKED_CAST")
            val p = ChannelTabInfo.getMoreItems(yt, next.first as ListLinkHandler, next.second as Page)
            val vids = items(p.items).filterIsInstance<Item.V>().map { it.v }
            return@withContext ChannelPage(ch, "", "", vids, p.nextPage?.let { tab to it })
        }
        val t = ChannelTabInfo.getInfo(yt, tab)
        val vids = items(t.relatedItems).filterIsInstance<Item.V>().map { it.v.copy(uploaderName = it.v.uploaderName.ifEmpty { ch.name }, uploaderUrl = it.v.uploaderUrl.ifEmpty { ch.id }, uploaderAvatar = it.v.uploaderAvatar.ifEmpty { ch.avatar }) }
        ChannelPage(ch, best(info.banners, 1080), info.description ?: "", vids, t.nextPage?.let { tab to it })
    }

    suspend fun channelMore(id: String, next: Any): Pair<List<Video>, Any?> {
        val p = channel(id, next)
        return p.videos to p.next
    }

    /** Newest videos of all subscriptions (max. 6 channels at a time). */
    suspend fun feed(subs: List<Channel>): List<Video> = coroutineScope {
        val gate = Semaphore(3)
        subs.map { c ->
            async {
                gate.withPermit {
                    try {
                        channel(c.id).videos.take(15).map { it.copy(uploaderName = it.uploaderName.ifEmpty { c.name }, uploaderAvatar = it.uploaderAvatar.ifEmpty { c.avatar }) }
                    } catch (e: Exception) { emptyList() }
                }
            }
        }.awaitAll().flatten().sortedByDescending { it.uploadedAt }
    }
}
