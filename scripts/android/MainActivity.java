package app.strova.player;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StrovaMediaPlugin.class);
        super.onCreate(savedInstanceState);
    }

    // While something is playing, the WebView must keep running when the app goes to the background
    // (home button, other app, screen off) – otherwise music and videos would stop.
    @Override
    public void onPause() {
        super.onPause();
        keepPlaying();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepPlaying();
    }

    private void keepPlaying() {
        if (!StrovaMediaPlugin.active() || getBridge() == null) return;
        WebView w = getBridge().getWebView();
        if (w != null) { w.onResume(); w.resumeTimers(); }
    }
}
