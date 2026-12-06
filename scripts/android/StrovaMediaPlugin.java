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

    static void emit(String action) { emit(action, -1); }

    /** pos: seconds for "seek" (lock screen progress bar), otherwise -1 */
    static void emit(String action, double pos) {
        StrovaMediaPlugin p = instance;
        if (p == null) return;
        JSObject o = new JSObject();
        o.put("action", action);
        if (pos >= 0) o.put("pos", pos);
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
        String cover = call.getString("cover", "");
        Double dur = call.getDouble("duration", 0.0), pos = call.getDouble("position", -1.0);
        long durationMs = dur == null ? 0 : Math.round(dur * 1000);
        long positionMs = pos == null || pos < 0 ? -1 : Math.round(pos * 1000);
        boolean liked = Boolean.TRUE.equals(call.getBoolean("liked", false));
        boolean canLike = Boolean.TRUE.equals(call.getBoolean("canLike", false));
        askForNotifications();
        try {
            StrovaMediaService s = StrovaMediaService.instance;
            if (s != null) {
                s.apply(title, artist, playing, hasNext, hasPrev, cover, durationMs, positionMs, liked, canLike);
            } else if (playing) {
                Intent i = new Intent(getContext(), StrovaMediaService.class).setAction(StrovaMediaService.ACTION_UPDATE)
                        .putExtra("title", title).putExtra("artist", artist).putExtra("playing", true)
                        .putExtra("hasNext", hasNext).putExtra("hasPrev", hasPrev)
                        .putExtra("cover", cover).putExtra("durationMs", durationMs).putExtra("positionMs", positionMs)
                        .putExtra("liked", liked).putExtra("canLike", canLike);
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

    /** Backup file in Documents/Strova/Strova-Sicherung.json (visible in the Files app, survives an app reinstall). */
    @PluginMethod
    public void backupWrite(PluginCall call) {
        String data = call.getString("data", "");
        if (data == null || data.isEmpty()) { call.reject("leer"); return; }
        try {
            byte[] bytes = data.getBytes(java.nio.charset.StandardCharsets.UTF_8);
            String shown;
            if (Build.VERSION.SDK_INT >= 29) {
                android.content.ContentResolver cr = getContext().getContentResolver();
                android.content.SharedPreferences prefs = getContext().getSharedPreferences("strova", android.content.Context.MODE_PRIVATE);
                android.net.Uri uri = null;
                String saved = prefs.getString("backupUri", null);
                if (saved != null) {
                    uri = android.net.Uri.parse(saved);
                    try (android.database.Cursor c = cr.query(uri, null, null, null, null)) { if (c == null || !c.moveToFirst()) uri = null; } catch (Exception e) { uri = null; }
                }
                if (uri == null) {
                    android.content.ContentValues v = new android.content.ContentValues();
                    v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, "Strova-Sicherung.json");
                    v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/json");
                    v.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOCUMENTS + "/Strova");
                    uri = cr.insert(android.provider.MediaStore.Files.getContentUri("external"), v);
                    if (uri == null) throw new Exception("Datei konnte nicht angelegt werden");
                    prefs.edit().putString("backupUri", uri.toString()).apply();
                }
                try (java.io.OutputStream out = cr.openOutputStream(uri, "wt")) {
                    if (out == null) throw new Exception("Datei nicht beschreibbar");
                    out.write(bytes);
                }
                shown = "Dokumente/Strova/Strova-Sicherung.json";
            } else {
                java.io.File dir = new java.io.File(getContext().getExternalFilesDir(null), "Strova");
                if (!dir.exists()) dir.mkdirs();
                java.io.File f = new java.io.File(dir, "Strova-Sicherung.json");
                try (java.io.FileOutputStream out = new java.io.FileOutputStream(f)) { out.write(bytes); }
                shown = f.getAbsolutePath();
            }
            JSObject r = new JSObject();
            r.put("path", shown);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "Fehler" : e.getMessage());
        }
    }

    private void askForNotifications() {
        if (askedNotifications || Build.VERSION.SDK_INT < 33 || getActivity() == null) return;
        askedNotifications = true;
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(getActivity(), new String[] { Manifest.permission.POST_NOTIFICATIONS }, 4712);
        }
    }
}
