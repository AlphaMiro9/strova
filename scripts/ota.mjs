// Builds the hotfix manifest (ota.json) for the apps: every JS/CSS file in www/ that changed
// since the last release tag, with its SHA-256. The apps download those files from the website.
// Usage: node scripts/ota.mjs <out-file>      (needs the git history incl. tags)
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const out = process.argv[2] || 'ota.json';
const git = (c) => execSync('git ' + c, { encoding: 'utf8' }).trim();

const tag = git('describe --tags --abbrev=0 --match "v*"');
const base = tag.replace(/^v/, '');
const html = readFileSync('www/index.html', 'utf8');
const v = (html.match(/STROVA_VERSION = '([^']+)'/) || [])[1];
if (v !== base) {
  // version already bumped for the next release → nothing for the installed apps yet
  console.log(`index.html is ${v}, last release ${base} – no hotfix`);
}
const files = {};
const changed = v === base ? git(`diff --name-only ${tag} HEAD -- www`).split('\n').filter(Boolean) : [];
if (changed.includes('www/index.html')) {
  // the loader itself changed – the other files may depend on it, so this needs a real release
  console.log('index.html changed since ' + tag + ' – no hotfix, needs a release');
  changed.length = 0;
}
{
  for (const f of changed) {
    const p = f.replace(/^www\//, '');
    if (!/^(js\/[\w.-]+\.js|[\w.-]+\.css)$/.test(p)) continue;
    let c; try { c = readFileSync(f, 'utf8'); } catch (e) { continue; } // deleted
    files[p] = createHash('sha256').update(c, 'utf8').digest('hex');
  }
}
const log = JSON.parse(readFileSync('www/changelog.json', 'utf8'));
const entry = log.find(e => e.version === base);
const n = entry && entry.hotfixes ? entry.hotfixes.length : 0;
const id = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 16);
writeFileSync(out, JSON.stringify({ base, id, n, files }, null, 1));
console.log(`ota.json: base ${base}, Hotfix ${n}, ${Object.keys(files).length} Dateien: ${Object.keys(files).join(', ') || '–'}`);
