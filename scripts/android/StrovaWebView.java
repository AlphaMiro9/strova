package app.strova.player;

import android.content.Context;
import android.util.AttributeSet;
import android.view.View;
import com.getcapacitor.CapacitorWebView;

/**
 * The app's WebView (replaces Capacitor's via res/layout/bridge_layout_main.xml).
 * Android's WebView pauses every video as soon as the app is no longer visible (home button,
 * other app, screen off). While Strova is playing, this view therefore keeps telling the page
 * that it is still visible – music and videos simply continue, like in Spotify or YouTube Premium.
 */
public class StrovaWebView extends CapacitorWebView {
    private static StrovaWebView current;
    private int realVisibility = View.VISIBLE;
    private int reported = -1; // first call always reaches the WebView

    public StrovaWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
        current = this;
    }

    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        realVisibility = visibility;
        report();
    }

    private void report() {
        int v = realVisibility == View.VISIBLE || StrovaMediaService.isPlaying() ? View.VISIBLE : realVisibility;
        if (v == reported) return;
        reported = v;
        super.onWindowVisibilityChanged(v);
    }

    /** Called when the playing state changes (e.g. play from the notification while the app is hidden). */
    static void refresh() {
        final StrovaWebView w = current;
        if (w != null) w.post(w::report);
    }
}
