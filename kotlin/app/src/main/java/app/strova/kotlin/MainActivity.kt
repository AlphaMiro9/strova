package app.strova.kotlin

import android.Manifest
import android.app.PictureInPictureParams
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.util.Rational
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import app.strova.kotlin.data.Store
import app.strova.kotlin.player.Music
import app.strova.kotlin.ui.StrovaRoot
import app.strova.kotlin.ui.StrovaTheme

class MainActivity : ComponentActivity() {
    /** Set by the watch screen while a video plays → leaving the app opens picture-in-picture. */
    var pipAllowed = false
    val inPip = mutableStateOf(false)
    val openRequest = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        Music.connect(applicationContext)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
        handle(intent)
        setContent {
            val settings by Store.settings.collectAsState()
            StrovaTheme(settings.theme) { StrovaRoot(this) }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    /** YouTube links (opened or shared) → watch page; the music notification → player. */
    private fun handle(intent: Intent?) {
        intent ?: return
        val text = when (intent.action) {
            Intent.ACTION_VIEW -> intent.dataString
            Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)
            else -> null
        }
        if (text != null) {
            val m = Regex("(?:v=|youtu\\.be/|shorts/|live/)([\\w-]{11})").find(text)
            if (m != null) openRequest.value = "watch/" + m.groupValues[1]
            else if (intent.action == Intent.ACTION_SEND) openRequest.value = "search?q=" + android.net.Uri.encode(text.take(100))
        } else if (intent.getStringExtra("open") == "player") openRequest.value = "player"
        else intent.getStringExtra("route")?.let { openRequest.value = it } // e.g. music/genre/0-play (automatic test)
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (pipAllowed && Build.VERSION.SDK_INT >= 26) {
            try { enterPictureInPictureMode(PictureInPictureParams.Builder().setAspectRatio(Rational(16, 9)).build()) } catch (e: Exception) { }
        }
    }

    override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        inPip.value = isInPictureInPictureMode
    }
}
