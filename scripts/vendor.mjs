// Copies third-party browser files into www/vendor so the app works offline and inside Tauri/Capacitor.
import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
await mkdir(new URL('www/vendor/', root), { recursive: true });
await copyFile(new URL('node_modules/hls.js/dist/hls.min.js', root), new URL('www/vendor/hls.min.js', root));
// YouTube.js – the library FreeTube uses to talk to YouTube directly (Strova's "Lokal" source)
await copyFile(new URL('node_modules/youtubei.js/bundle/browser.js', root), new URL('www/vendor/youtubei.js', root));
console.log('hls.js ->', fileURLToPath(new URL('www/vendor/hls.min.js', root)));
