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

    private MediaSessionCompat session;
    private PowerManager.WakeLock wakeLock;
    private String title = "Strova", artist = "";
    private boolean playing = true, hasNext = false, hasPrev = false;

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
                        intent.getBooleanExtra("playing", true), intent.getBooleanExtra("hasNext", false), intent.getBooleanExtra("hasPrev", false));
            } else if (a != null && a.startsWith("app.strova.player.BTN_")) {
                StrovaMediaPlugin.emit(a.substring("app.strova.player.BTN_".length()));
                show();
            } else show();
        } else show();
        StrovaWebView.refresh();
        return START_NOT_STICKY;
    }

    void apply(String t, String ar, boolean isPlaying, boolean next, boolean prev) {
        title = t == null || t.isEmpty() ? "Strova" : t;
        artist = ar == null ? "" : ar;
        playing = isPlaying; hasNext = next; hasPrev = prev;
        show();
        StrovaWebView.refresh();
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
        session.setMetadata(new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
                .build());
        session.setPlaybackState(new PlaybackStateCompat.Builder()
                .setActions(PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_PLAY_PAUSE
                        | PlaybackStateCompat.ACTION_SKIP_TO_NEXT | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS | PlaybackStateCompat.ACTION_STOP)
                .setState(playing ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 1f)
                .build());

        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int f = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent content = PendingIntent.getActivity(this, 0, open, f);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(playing ? android.R.drawable.ic_media_play : android.R.drawable.ic_media_pause)
                .setContentTitle(title)
                .setContentText(artist)
                .setContentIntent(content)
                .setOngoing(playing)
                .setSilent(true)
                .setShowWhen(false)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setDeleteIntent(button("pause"))
                .addAction(android.R.drawable.ic_media_previous, "Zurück", button("prev"))
                .addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Pause" : "Abspielen", button(playing ? "pause" : "play"))
                .addAction(android.R.drawable.ic_media_next, "Weiter", button("next"))
                .setStyle(new androidx.media.app.NotificationCompat.MediaStyle()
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
