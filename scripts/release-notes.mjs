// Release text for GitHub from www/changelog.json (newest 4 versions). Usage: node scripts/release-notes.mjs
import { readFileSync } from 'node:fs';

const log = JSON.parse(readFileSync('www/changelog.json', 'utf8'));
const lines = [];
for (const e of log.slice(0, 4)) {
  lines.push(`## Neu in ${e.version}`);
  for (const i of e.items || []) lines.push('- ' + i);
  const fixes = (e.hotfixes || []).flatMap(h => h.items || []);
  for (const i of fixes) lines.push('- ' + i);
  lines.push('');
}
lines.push('**Downloads:** Windows (x64 & ARM64), macOS, Linux (x64 & ARM64), Android (APK).');
lines.push('**Web-App & Website:** https://alphamiro9.github.io/strova/');
console.log(lines.join('\n'));
