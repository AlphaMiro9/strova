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

// 1a) icons for the media notification / lock screen: Strova play symbol (status bar) + heart (like)
const drawDir = path.join(app, 'src/main/res/drawable');
fs.mkdirSync(drawDir, { recursive: true });
const vec = (d) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="${d}"/>
</vector>
`;
fs.writeFileSync(path.join(drawDir, 'ic_strova_note.xml'), vec('M9.5,6.6C8.9,6.3 8.2,6.7 8.2,7.4v9.2c0,0.7 0.7,1.1 1.3,0.8l8,-4.6c0.6,-0.3 0.6,-1.2 0,-1.6zM4.6,7.6c-1.9,2.6 -1.9,6.2 0,8.8l1.2,-0.9c-1.5,-2.1 -1.5,-4.9 0,-7z'));
fs.writeFileSync(path.join(drawDir, 'ic_strova_heart.xml'), vec('M16.5,3c-1.7,0 -3.4,0.8 -4.5,2.1C10.9,3.8 9.2,3 7.5,3 4.4,3 2,5.4 2,8.5c0,3.8 3.4,6.9 8.6,11.5l1.4,1.3 1.4,-1.3C18.6,15.4 22,12.3 22,8.5 22,5.4 19.6,3 16.5,3zM12.1,18.6l-0.1,0.1 -0.1,-0.1C7.1,14.2 4,11.4 4,8.5 4,6.5 5.5,5 7.5,5c1.5,0 3,1 3.6,2.4h1.9C13.5,6 15,5 16.5,5c2,0 3.5,1.5 3.5,3.5 0,2.9 -3.1,5.7 -7.9,10.1z'));
fs.writeFileSync(path.join(drawDir, 'ic_strova_heart_on.xml'), vec('M12,21.4l-1.4,-1.3C5.4,15.4 2,12.3 2,8.5 2,5.4 4.4,3 7.5,3c1.7,0 3.4,0.8 4.5,2.1C13.1,3.8 14.8,3 16.5,3 19.6,3 22,5.4 22,8.5c0,3.8 -3.4,6.9 -8.6,11.6z'));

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
