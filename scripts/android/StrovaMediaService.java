package app.strova.player;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

/**
 * Keeps Strova playing while the app is in the background or the screen is off (like Spotify):
 * a foreground service with a media notification + media session (lock screen, headphone buttons).
 * The actual playback happens in the WebView; buttons are sent back to JS via StrovaMediaPlugin.
 */
public class StrovaMediaService extends Service {
    static final String CHANNEL = "strova_playback";
    static final String ACTION_UPDATE = "app.strova.player.UPDATE";
    static final int NOTIFICATION_ID = 4711;
    static StrovaMediaService instance;

    static final String ACTION_LIKE = "app.strova.player.LIKE";

    private MediaSessionCompat session;
    private PowerManager.WakeLock wakeLock;
    private String title = "Strova", artist = "";
    private boolean playing = true, hasNext = false, hasPrev = false;
    // lock screen like in music apps: cover, progress bar with seeking, heart
    private String coverUrl = "";
    private android.graphics.Bitmap cover;
    private long durationMs = 0, positionMs = PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN;
    private boolean liked = false, canLike = false;
    private final android.os.Handler main = new android.os.Handler(android.os.Looper.getMainLooper());

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Wiedergabe", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Musik und Videos im Hintergrund");
            ch.setShowBadge(false);
            ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
        session = new MediaSessionCompat(this, "Strova");
        session.setCallback(new MediaSessionCompat.Callback() {
            @Override public void onPlay() { StrovaMediaPlugin.emit("play"); }
            @Override public void onPause() { StrovaMediaPlugin.emit("pause"); }
            @Override public void onSkipToNext() { StrovaMediaPlugin.emit("next"); }
            @Override public void onSkipToPrevious() { StrovaMediaPlugin.emit("prev"); }
            @Override public void onStop() { StrovaMediaPlugin.emit("pause"); }
            @Override public void onSeekTo(long pos) {
                positionMs = pos; show();               // the bar jumps right away, JS confirms with the next update
                StrovaMediaPlugin.emit("seek", pos / 1000.0);
            }
            @Override public void onCustomAction(String action, android.os.Bundle extras) {
                if (ACTION_LIKE.equals(action)) { liked = !liked; show(); StrovaMediaPlugin.emit("like"); }
            }
        });
        session.setActive(true);
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Strova:playback");
            wakeLock.setReferenceCounted(false);
        } catch (Exception ignored) { }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String a = intent.getAction();
            if (ACTION_UPDATE.equals(a)) {
                apply(intent.getStringExtra("title"), intent.getStringExtra("artist"),
                        intent.getBooleanExtra("playing", true), intent.getBooleanExtra("hasNext", false), intent.getBooleanExtra("hasPrev", false),
                        intent.getStringExtra("cover"), intent.getLongExtra("durationMs", 0), intent.getLongExtra("positionMs", -1),
                        intent.getBooleanExtra("liked", false), intent.getBooleanExtra("canLike", false));
            } else if (a != null && a.startsWith("app.strova.player.BTN_")) {
                String btn = a.substring("app.strova.player.BTN_".length());
                if ("like".equals(btn)) liked = !liked;
                StrovaMediaPlugin.emit(btn);
                show();
            } else show();
        } else show();
        StrovaWebView.refresh();
        return START_NOT_STICKY;
    }

    void apply(String t, String ar, boolean isPlaying, boolean next, boolean prev,
               String coverSrc, long durMs, long posMs, boolean isLiked, boolean likeable) {
        title = t == null || t.isEmpty() ? "Strova" : t;
        artist = ar == null ? "" : ar;
        playing = isPlaying; hasNext = next; hasPrev = prev;
        durationMs = Math.max(0, durMs);
        positionMs = posMs >= 0 ? posMs : PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN;
        liked = isLiked; canLike = likeable;
        String c = coverSrc == null ? "" : coverSrc;
        if (!c.equals(coverUrl)) { coverUrl = c; cover = null; loadCover(c); }
        show();
        StrovaWebView.refresh();
    }

    /** Loads the cover in the background; a square cut-out like an album cover (YouTube thumbnails are 16:9 / 4:3). */
    private void loadCover(final String url) {
        if (url.isEmpty() || !url.startsWith("http")) return;
        new Thread(() -> {
            android.graphics.Bitmap bmp = null;
            try {
                java.net.HttpURLConnection con = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                con.setConnectTimeout(8000); con.setReadTimeout(8000);
                try (java.io.InputStream in = con.getInputStream()) { bmp = android.graphics.BitmapFactory.decodeStream(in); }
                if (bmp != null) bmp = square(bmp);
            } catch (Exception ignored) { }
            final android.graphics.Bitmap b = bmp;
            main.post(() -> { if (url.equals(coverUrl) && b != null) { cover = b; show(); } });
        }, "strova-cover").start();
    }

    private static android.graphics.Bitmap square(android.graphics.Bitmap src) {
        int w = src.getWidth(), h = src.getHeight();
        int top = 0, ch = h;
        // 4:3 thumbnails (hqdefault) have black bars above and below the 16:9 picture
        if (Math.abs(w * 3 - h * 4) < w / 20) { ch = w * 9 / 16; top = (h - ch) / 2; }
        int side = Math.min(w, ch);
        android.graphics.Bitmap sq = android.graphics.Bitmap.createBitmap(src, (w - side) / 2, top + (ch - side) / 2, side, side);
        return side > 512 ? android.graphics.Bitmap.createScaledBitmap(sq, 512, 512, true) : sq;
    }

    /** True while something is playing – the WebView then stays "visible" in the background. */
    static boolean isPlaying() {
        StrovaMediaService s = instance;
        return s != null && s.playing;
    }

    private PendingIntent button(String name) {
        Intent i = new Intent(this, StrovaMediaService.class).setAction("app.strova.player.BTN_" + name);
        int f = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT : PendingIntent.FLAG_UPDATE_CURRENT;
        return PendingIntent.getService(this, name.hashCode(), i, f);
    }

    private void show() {
        // what the lock screen / quick settings show: title, artist, cover and the length of the song
        MediaMetadataCompat.Builder md = new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Strova")
                .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_TITLE, title)
                .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_SUBTITLE, artist);
        if (durationMs > 0) md.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs);
        if (cover != null) {
            md.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, cover);
            md.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, cover);
            md.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, cover);
        }
        session.setMetadata(md.build());
        // position + speed: Android moves the progress bar by itself; SEEK_TO makes it draggable
        long actions = PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_PLAY_PAUSE
                | PlaybackStateCompat.ACTION_SKIP_TO_NEXT | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS | PlaybackStateCompat.ACTION_STOP;
        if (durationMs > 0) actions |= PlaybackStateCompat.ACTION_SEEK_TO;
        PlaybackStateCompat.Builder st = new PlaybackStateCompat.Builder()
                .setActions(actions)
                .setState(playing ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED, positionMs, playing ? 1f : 0f,
                        android.os.SystemClock.elapsedRealtime());
        if (canLike) st.addCustomAction(new PlaybackStateCompat.CustomAction.Builder(ACTION_LIKE,
                liked ? "Gefällt mir nicht mehr" : "Gefällt mir", liked ? R.drawable.ic_strova_heart_on : R.drawable.ic_strova_heart).build());
        session.setPlaybackState(st.build());

        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int f = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent content = PendingIntent.getActivity(this, 0, open, f);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_strova_note)
                .setColor(0xFF8B5CF6)
                .setLargeIcon(cover)
                .setContentTitle(title)
                .setContentText(artist)
                .setSubText("Strova")
                .setContentIntent(content)
                .setOngoing(playing)
                .setSilent(true)
                .setShowWhen(false)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setDeleteIntent(button("pause"))
                .addAction(android.R.drawable.ic_media_previous, "Zurück", button("prev"))
                .addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Pause" : "Abspielen", button(playing ? "pause" : "play"))
                .addAction(android.R.drawable.ic_media_next, "Weiter", button("next"));
        if (canLike) b.addAction(liked ? R.drawable.ic_strova_heart_on : R.drawable.ic_strova_heart, liked ? "Gefällt mir nicht mehr" : "Gefällt mir", button("like"));
        b.setStyle(new androidx.media.app.NotificationCompat.MediaStyle()
                        .setMediaSession(session.getSessionToken())
                        .setShowActionsInCompactView(0, 1, 2));

        try {
            ServiceCompat.startForeground(this, NOTIFICATION_ID, b.build(),
                    Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0);
        } catch (Exception e) {
            // e.g. not allowed right now – at least keep the notification up to date
            try { ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(NOTIFICATION_ID, b.build()); } catch (Exception ignored) { }
        }
        if (wakeLock != null) {
            try { if (playing) wakeLock.acquire(6 * 60 * 60 * 1000L); else if (wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) { }
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // app swiped away → stop like other players do
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        instance = null;
        StrovaWebView.refresh();
        try { if (wakeLock != null && wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) { }
        try { session.setActive(false); session.release(); } catch (Exception ignored) { }
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
