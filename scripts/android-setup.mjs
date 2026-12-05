// Strova – prepares the generated Android project (run after `npx cap add android`):
// - same signing key for every release (otherwise Android refuses to install an update over the old version)
// - versionCode/versionName from package.json (Android needs a rising versionCode for updates)
// - native background playback (foreground service + media notification) – see scripts/android/*.java
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const android = path.join(root, 'android');
const app = path.join(android, 'app');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const [maj, min, pat] = pkg.version.split('.').map(n => parseInt(n) || 0);
const versionCode = maj * 10000 + min * 100 + pat;

const must = (cond, msg) => { if (!cond) { console.error('android-setup: ' + msg); process.exit(1); } };

// 1) Java sources
const javaDir = path.join(app, 'src/main/java/app/strova/player');
must(fs.existsSync(javaDir), 'Java-Ordner fehlt: ' + javaDir);
for (const f of ['MainActivity.java', 'StrovaMediaPlugin.java', 'StrovaMediaService.java', 'StrovaWebView.java']) {
  fs.copyFileSync(path.join(root, 'scripts/android', f), path.join(javaDir, f));
}

// 1b) own WebView (keeps playing in the background) – replaces Capacitor's layout of the same name
const layoutDir = path.join(app, 'src/main/res/layout');
fs.mkdirSync(layoutDir, { recursive: true });
fs.writeFileSync(path.join(layoutDir, 'bridge_layout_main.xml'), `<?xml version="1.0" encoding="utf-8"?>
<androidx.coordinatorlayout.widget.CoordinatorLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <app.strova.player.StrovaWebView
        android:id="@+id/webview"
        android:layout_width="match_parent"
        android:layout_height="match_parent" />

</androidx.coordinatorlayout.widget.CoordinatorLayout>
`);

// 2) Manifest: permissions + service
const manPath = path.join(app, 'src/main/AndroidManifest.xml');
let man = fs.readFileSync(manPath, 'utf8');
const perms = ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PLAYBACK', 'POST_NOTIFICATIONS', 'WAKE_LOCK']
  .filter(p => !man.includes('android.permission.' + p))
  .map(p => `    <uses-permission android:name="android.permission.${p}" />`).join('\n');
man = man.replace('</manifest>', perms + '\n</manifest>');
if (!man.includes('StrovaMediaService')) {
  man = man.replace('</application>', `        <service
            android:name=".StrovaMediaService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
    </application>`);
}
fs.writeFileSync(manPath, man);

// 3) build.gradle: version, signing, media library
const gPath = path.join(app, 'build.gradle');
let g = fs.readFileSync(gPath, 'utf8');
g = g.replace(/versionCode \d+/, 'versionCode ' + versionCode).replace(/versionName "[^"]*"/, `versionName "${pkg.version}"`);
must(g.includes('versionCode ' + versionCode), 'versionCode nicht gesetzt');
if (!g.includes('signingConfigs')) {
  g = g.replace(/buildTypes \{/, `signingConfigs {
        strova {
            storeFile file(System.getenv("STROVA_KEYSTORE") ?: "strova.jks")
            storePassword System.getenv("STROVA_KEYSTORE_PASSWORD")
            keyAlias "strova"
            keyPassword System.getenv("STROVA_KEYSTORE_PASSWORD")
        }
    }
    buildTypes {`);
  g = g.replace(/release \{/, 'release {\n            signingConfig signingConfigs.strova');
}
if (!g.includes('androidx.media:media')) {
  g = g.replace(/dependencies \{/, 'dependencies {\n    implementation "androidx.media:media:1.7.0"');
}
fs.writeFileSync(gPath, g);
console.log(`android-setup: Version ${pkg.version} (${versionCode}), Hintergrund-Wiedergabe, Signatur eingerichtet`);
