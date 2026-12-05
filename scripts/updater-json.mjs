// Rebuilds latest.json (in-app updater) from all .sig files of a release.
// The parallel desktop builds sometimes overwrite each other's entries – this runs after all of them.
// Usage: node scripts/updater-json.mjs <dir with *.sig + latest.json> <version>
import fs from 'node:fs';
import path from 'node:path';

const [dir, V] = process.argv.slice(2);
const base = `https://github.com/AlphaMiro9/strova/releases/download/v${V}/`;
const map = {
  'linux-x86_64': `Strova_${V}_amd64.AppImage`, 'linux-x86_64-appimage': `Strova_${V}_amd64.AppImage`,
  'linux-x86_64-deb': `Strova_${V}_amd64.deb`, 'linux-x86_64-rpm': `Strova-${V}-1.x86_64.rpm`,
  'linux-aarch64': `Strova_${V}_aarch64.AppImage`, 'linux-aarch64-appimage': `Strova_${V}_aarch64.AppImage`,
  'linux-aarch64-deb': `Strova_${V}_arm64.deb`, 'linux-aarch64-rpm': `Strova-${V}-1.aarch64.rpm`,
  'windows-x86_64': `Strova_${V}_x64_de-DE.msi`, 'windows-x86_64-msi': `Strova_${V}_x64_en-US.msi`, 'windows-x86_64-nsis': `Strova_${V}_x64-setup.exe`,
  'windows-aarch64': `Strova_${V}_arm64_de-DE.msi`, 'windows-aarch64-msi': `Strova_${V}_arm64_en-US.msi`, 'windows-aarch64-nsis': `Strova_${V}_arm64-setup.exe`,
  'darwin-aarch64': 'Strova_universal.app.tar.gz', 'darwin-x86_64': 'Strova_universal.app.tar.gz',
  'darwin-aarch64-app': 'Strova_universal.app.tar.gz', 'darwin-x86_64-app': 'Strova_universal.app.tar.gz',
};
let old = {};
try { old = JSON.parse(fs.readFileSync(path.join(dir, 'latest.json'), 'utf8')); } catch (e) { /* none yet */ }
const platforms = {};
const missing = [];
for (const [key, file] of Object.entries(map)) {
  const sig = path.join(dir, file + '.sig');
  if (!fs.existsSync(sig)) { missing.push(file); continue; }
  platforms[key] = { signature: fs.readFileSync(sig, 'utf8').trim(), url: base + encodeURIComponent(file) };
}
const out = { version: V, notes: old.notes || `Strova ${V}`, pub_date: old.pub_date || new Date().toISOString(), platforms };
fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify(out, null, 2));
console.log(`latest.json: ${Object.keys(platforms).length} Plattformen` + (missing.length ? `, fehlend: ${missing.join(', ')}` : ''));
if (Object.keys(platforms).length < 14) process.exit(1);
