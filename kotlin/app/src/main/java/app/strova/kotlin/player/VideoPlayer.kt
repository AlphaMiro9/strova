package app.strova.kotlin.player

import android.content.Context
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.hls.HlsMediaSource
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.MergingMediaSource
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import app.strova.kotlin.data.StreamData
import app.strova.kotlin.net.OkDownloader

/** Builds what the video player plays: high-quality picture + sound merged, or HLS, or the 360p file. */
@OptIn(UnstableApi::class)
object VideoPlayer {
    private val http by lazy { OkHttpDataSource.Factory(OkDownloader.instance.client).setUserAgent(OkDownloader.USER_AGENT) }

    fun create(ctx: Context): ExoPlayer = ExoPlayer.Builder(ctx)
        .setMediaSourceFactory(DefaultMediaSourceFactory(http))
        .setSeekBackIncrementMs(10_000)
        .setSeekForwardIncrementMs(10_000)
        .build()

    /** @param height wanted picture height (0 = automatic) */
    fun source(d: StreamData, height: Int, captions: Boolean): MediaSource? {
        val subs = d.subtitles.map {
            MediaItem.SubtitleConfiguration.Builder(Uri.parse(it.url))
                .setMimeType(it.mime)
                .setLanguage(it.lang)
                .setLabel(it.name + if (it.auto) " (automatisch)" else "")
                .setSelectionFlags(if (captions && it === d.subtitles.first()) C.SELECTION_FLAG_DEFAULT else 0)
                .build()
        }
        val wanted = if (height <= 0) d.videoOnlyByHeight.keys.filter { it <= 720 }.maxOrNull() else d.videoOnlyByHeight.keys.filter { it <= height }.maxOrNull()
        val videoUrl = (wanted ?: d.videoOnlyByHeight.keys.minOrNull())?.let { d.videoOnlyByHeight[it] }
        val factory = DefaultMediaSourceFactory(http)
        if (videoUrl != null && d.audioUrl != null) {
            val video = factory.createMediaSource(MediaItem.Builder().setUri(videoUrl).setSubtitleConfigurations(subs).build())
            val audio = ProgressiveMediaSource.Factory(http).createMediaSource(MediaItem.fromUri(d.audioUrl))
            return MergingMediaSource(true, video, audio)
        }
        if (d.hls != null) {
            return HlsMediaSource.Factory(http).createMediaSource(MediaItem.Builder().setUri(d.hls).setMimeType(MimeTypes.APPLICATION_M3U8).build())
        }
        if (d.muxedUrl != null) {
            return factory.createMediaSource(MediaItem.Builder().setUri(d.muxedUrl).setSubtitleConfigurations(subs).build())
        }
        return null
    }
}
