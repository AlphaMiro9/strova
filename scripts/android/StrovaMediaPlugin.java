package app.strova.player;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS bridge for background playback: Capacitor.nativePromise('StrovaMedia', 'update' | 'stop', …). */
@CapacitorPlugin(name = "StrovaMedia")
public class StrovaMediaPlugin extends Plugin {
    private static StrovaMediaPlugin instance;
    private boolean askedNotifications = false;

    @Override
    public void load() { instance = this; }

    static void emit(String action) {
        StrovaMediaPlugin p = instance;
        if (p == null) return;
        JSObject o = new JSObject();
        o.put("action", action);
        p.notifyListeners("action", o, true);
    }

    static boolean active() { return StrovaMediaService.instance != null; }

    @PluginMethod
    public void update(PluginCall call) {
        String title = call.getString("title", "Strova");
        String artist = call.getString("artist", "");
        boolean playing = Boolean.TRUE.equals(call.getBoolean("playing", true));
        boolean hasNext = Boolean.TRUE.equals(call.getBoolean("hasNext", false));
        boolean hasPrev = Boolean.TRUE.equals(call.getBoolean("hasPrev", false));
        askForNotifications();
        try {
            StrovaMediaService s = StrovaMediaService.instance;
            if (s != null) {
                s.apply(title, artist, playing, hasNext, hasPrev);
            } else if (playing) {
                Intent i = new Intent(getContext(), StrovaMediaService.class).setAction(StrovaMediaService.ACTION_UPDATE)
                        .putExtra("title", title).putExtra("artist", artist).putExtra("playing", true)
                        .putExtra("hasNext", hasNext).putExtra("hasPrev", hasPrev);
                ContextCompat.startForegroundService(getContext(), i);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try { getContext().stopService(new Intent(getContext(), StrovaMediaService.class)); } catch (Exception ignored) { }
        call.resolve();
    }

    private void askForNotifications() {
        if (askedNotifications || Build.VERSION.SDK_INT < 33 || getActivity() == null) return;
        askedNotifications = true;
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(getActivity(), new String[] { Manifest.permission.POST_NOTIFICATIONS }, 4712);
        }
    }
}
