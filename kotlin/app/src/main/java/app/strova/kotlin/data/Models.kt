package app.strova.kotlin.data

import kotlinx.serialization.Serializable

/**
 * Small summary of a video, the same fields as the web app's Store (store.js → slim()),
 * so backups can be moved between the apps.
 * uploaderUrl = channel id (UC…), like in the web app.
 */
@Serializable
data class Video(
    val id: String,
    val title: String = "",
    val thumbnail: String = "",
    val uploaderName: String = "",
    val uploaderUrl: String = "",
    val uploaderAvatar: String = "",
    val duration: Long = 0,
    val at: Long = 0,
    val views: Long = -1,
    val uploaded: String = "",
    val uploadedAt: Long = 0,
    val live: Boolean = false,
    val short: Boolean = false,
    val verified: Boolean = false,
    val emoji: String? = null, // reactions
)

@Serializable
data class Channel(
    val id: String,
    val name: String = "",
    val avatar: String = "",
    val subscribers: Long = -1,
    val videos: Long = -1,
    val verified: Boolean = false,
)

@Serializable
data class Position(val t: Long, val d: Long)

@Serializable
data class Playlist(
    val id: String,
    val name: String,
    val tracks: List<Video> = emptyList(),
    val at: Long = 0,
)

@Serializable
data class Settings(
    val region: String = "DE",
    val theme: String = "system", // system | dark | light
    val saveHistory: Boolean = true,
    val resume: Boolean = true,
    val autoplayNext: Boolean = true,
    val captions: Boolean = false,
    val hideShorts: Boolean = false,
    val hideLive: Boolean = false,
    val defaultQuality: String = "auto", // auto | 1080 | 720 | 480 | 360
    val defaultSpeed: Float = 1f,
)

/** Anything a list can show: a video or a channel. */
sealed interface Item {
    data class V(val v: Video) : Item
    data class C(val c: Channel) : Item
}

data class ItemPage(val items: List<Item>, val next: Any?)

data class StreamData(
    val video: Video,
    val description: String,
    val likes: Long,
    val subscribers: Long,
    val uploadDate: String,
    val related: List<Video>,
    val hls: String?,
    val videoUrl: String?,
    val audioUrl: String?,
    val muxedUrl: String?,
    val qualities: List<Int>,
    val subtitles: List<Subtitle>,
    val videoOnlyByHeight: Map<Int, String>,
)

data class Subtitle(val url: String, val lang: String, val name: String, val auto: Boolean, val mime: String)

data class ChannelPage(
    val channel: Channel,
    val banner: String,
    val description: String,
    val videos: List<Video>,
    val next: Any?,
)
