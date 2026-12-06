// Strova Discord bot: posts automatically into the channels of the Strova server.
// Runs in GitHub Actions (.github/workflows/discord.yml) – no PC needed.
//
//   #updates        new version (as soon as the release is complete) + every hotfix
//   #ankündigungen  big versions (x.y.0)
//   #lange-mixes    daily "Mix des Tages" (1–10 h)
//   #musik-teilen   weekly playlist (Friday)
//   #allgemein      question of the week (Monday)
//
// Every post carries a marker in the embed footer; before posting, the bot looks at the
// channel's last messages – so nothing is posted twice and no state file is needed.
//
//   DISCORD_BOT_TOKEN=…  node scripts/discord-bot.mjs      post
//   node scripts/discord-bot.mjs --dry                       only show what would be posted

import { readFileSync } from 'node:fs';

const GUILD = '1579159698811125802';
const REPO = 'AlphaMiro9/strova';
const SITE = 'https://strova.js.org';
const APP = SITE + '/app/';
const COLOR = 0x8b5cf6;
// tolerate copy & paste leftovers: spaces, quotes, a leading "Bot "
const TOKEN = (process.env.DISCORD_BOT_TOKEN || '').trim().replace(/^["']|["']$/g, '').replace(/^Bot\s+/i, '').trim();
const APP_ID = '1579158010264158409';

// Explains a rejected token without printing it.
function tokenHint() {
  const parts = TOKEN.split('.');
  let owner = '';
  try { owner = Buffer.from(parts[0], 'base64').toString('utf8'); } catch (e) {}
  const facts = `Länge ${TOKEN.length}, ${parts.length} Teil(e)`;
  if (parts.length !== 3) {
    if (/^\d{17,20}$/.test(TOKEN)) return `${facts} – das ist eine ID (Application ID?), kein Token. Gebraucht wird Bot → „Token zurücksetzen“ → Kopieren.`;
    if (/^[a-f0-9]{64}$/i.test(TOKEN)) return `${facts} – das ist der Public Key, kein Token.`;
    if (TOKEN.length === 32) return `${facts} – das sieht nach dem Client Secret (OAuth2) aus, nicht nach dem Bot-Token.`;
    return `${facts} – ein Bot-Token hat 3 durch Punkte getrennte Teile.`;
  }
  if (/^\d{17,20}$/.test(owner)) return owner === APP_ID ? `${facts}, gehört zur Strova-App – aber Discord kennt es nicht mehr (danach noch einmal zurückgesetzt?).` : `${facts}, gehört zu einer ANDEREN App (${owner}).`;
  return `${facts}, Format unbekannt.`;
}
const DRY = process.argv.includes('--dry') || !TOKEN;
const FORCE = process.argv.includes('--force'); // ignore the time of day (tests)

const log = (...a) => console.log(...a);

// ── time (Berlin) ──
const now = new Date();
const berlin = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23' })
  .formatToParts(now).map(p => [p.type, p.value]));
const today = `${berlin.year}-${berlin.month}-${berlin.day}`;
const hour = +berlin.hour;
const weekday = ['Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.', 'So.'].indexOf(berlin.weekday) + 1; // 1 = Monday
const isoWeek = (() => {
  const d = new Date(Date.UTC(+berlin.year, +berlin.month - 1, +berlin.day));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return `${d.getUTCFullYear()}-W${String(Math.ceil(((d - y) / 864e5 + 1) / 7)).padStart(2, '0')}`;
})();
const dayNo = Math.floor(Date.UTC(+berlin.year, +berlin.month - 1, +berlin.day) / 864e5);
const weekNo = +isoWeek.slice(-2);

// ── Discord REST ──
async function api(method, path, body) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch('https://discord.com/api/v10' + path, {
      method,
      headers: { Authorization: 'Bot ' + TOKEN, 'Content-Type': 'application/json', 'User-Agent': 'StrovaBot (https://strova.js.org, 1.0)' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 429) { const wait = ((await r.json()).retry_after || 1) * 1000 + 200; await new Promise(res => setTimeout(res, wait)); continue; }
    if (r.status === 401) throw new Error(`Discord lehnt das Token ab (401). ${tokenHint()}`);
    if (!r.ok) throw new Error(`Discord ${method} ${path}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
  }
  throw new Error('Discord: zu viele Anfragen');
}

let me = null, channels = [];
const recent = new Map();
async function history(ch) {
  if (!recent.has(ch.id)) recent.set(ch.id, DRY ? [] : await api('GET', `/channels/${ch.id}/messages?limit=50`));
  return recent.get(ch.id);
}
const footerOf = (m) => (m.embeds || []).map(e => e.footer && e.footer.text || '').join(' ');
async function posted(ch, key) {
  return (await history(ch)).some(m => m.author && m.author.id === me && footerOf(m).includes(key));
}
function channel(name) {
  const ch = channels.find(c => c.name === name && (c.type === 0 || c.type === 5));
  if (!ch && !DRY) log(`⚠ Kanal #${name} nicht gefunden`);
  return ch || (DRY ? { id: name, name } : null);
}
async function post(name, key, msg) {
  const ch = channel(name);
  if (!ch) return;
  if (await posted(ch, key)) { log(`= #${name}: „${key}“ schon da`); return; }
  for (const e of msg.embeds || []) e.footer = { text: `Strova · ${key}` };
  if (DRY) { log(`\n→ #${name} [${key}]\n` + JSON.stringify(msg, null, 1)); return; }
  await api('POST', `/channels/${ch.id}/messages`, { allowed_mentions: { parse: [] }, ...msg });
  log(`✓ #${name}: ${key}`);
}

// ── 1. updates + announcements ──
async function release(version) {
  const headers = { 'User-Agent': 'StrovaBot', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/v${version}`, { headers });
  return r.ok ? r.json() : null;
}
const bullets = (items) => items.map(i => '• ' + i).join('\n').slice(0, 4000);

async function updates() {
  const log1 = JSON.parse(readFileSync(new URL('../www/changelog.json', import.meta.url), 'utf8'));
  const e = log1[0];
  if (!e) return;
  const rel = await release(e.version);
  // only once the release is really out (all files built and uploaded)
  const ready = rel && !rel.draft && (rel.assets || []).some(a => a.name === 'latest.json');
  if (!ready) { log(`… v${e.version}: Release noch nicht fertig – später`); }
  else {
    await post('updates', `update ${e.version}`, {
      embeds: [{
        title: `Strova ${e.version} ist da`,
        url: rel.html_url,
        color: COLOR,
        description: bullets(e.items) + `\n\n**Update:** Die Apps aktualisieren sich von selbst – oder neu laden: ${SITE}/#download\n**Im Browser:** ${APP}`,
        timestamp: rel.published_at,
      }],
    });
    if (/\.0$/.test(e.version)) {
      await post('ankündigungen', `announce ${e.version}`, {
        embeds: [{
          title: `🎉 Großes Update: Strova ${e.version}`,
          url: rel.html_url,
          color: COLOR,
          description: bullets(e.items.slice(0, 4)) + '\n\nAlle Details in <#' + (channel('updates') || {}).id + '>.',
        }],
      });
    }
  }
  // hotfixes come without a release (website → apps)
  for (const [i, h] of (e.hotfixes || []).entries()) {
    await post('updates', `hotfix ${e.version}.${i + 1}`, {
      embeds: [{
        title: `🩹 Hotfix für Strova ${e.version}`,
        color: 0x14b8a6,
        description: bullets(h.items || []) + '\n\nKommt automatisch beim nächsten Start der App – keine Installation nötig.',
      }],
    });
  }
}

// ── YouTube search (YouTube.js, same library the app uses) ──
let yt = null;
async function search(q) {
  if (!yt) {
    const { Innertube } = await import('youtubei.js');
    yt = await Innertube.create({ retrieve_player: false, lang: 'de', location: 'DE' });
  }
  const res = await yt.search(q, { type: 'video' });
  return (res.videos || []).map(v => ({
    id: v.id || v.video_id,
    title: String(v.title && (v.title.text || v.title) || ''),
    author: String(v.author && v.author.name || ''),
    sec: v.duration && v.duration.seconds || 0,
  })).filter(v => /^[\w-]{11}$/.test(v.id || '') && v.title);
}
const fmt = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`; };
const enc = (t) => encodeURIComponent(t).replace(/[()'!*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const listen = (v) => `${APP}#/listen/${v.id}?t=0&ti=${enc(v.title.slice(0, 80))}&ar=${enc(v.author.slice(0, 40))}`;
async function usedIds(name) {
  const ch = channel(name);
  return ch ? (await history(ch)).flatMap(m => (m.embeds || []).map(e => e.url || '').concat(m.content || '')).join(' ') : '';
}

// ── 2. mix of the day ──
const MIXES = [
  ['Lo-Fi zum Lernen', 'lofi hip hop mix 3 hours study'],
  ['Deep House', 'deep house mix 2 hours'],
  ['Schlafen', 'sleep music 8 hours'],
  ['Techno', 'techno mix 2 hours'],
  ['Chill', 'chill music mix 3 hours'],
  ['Klassik', 'classical music for studying 3 hours'],
  ['Gaming', 'gaming music mix 2 hours'],
  ['Deutschrap', 'deutschrap mix 1 stunde'],
  ['Rock', 'rock classics mix 2 hours'],
  ['Jazz', 'jazz cafe music 3 hours'],
  ['Fokus', 'deep focus music 4 hours'],
  ['Party', 'party mix 2 hours'],
  ['Regen & Ambient', 'rain ambient music 6 hours'],
  ['Synthwave', 'synthwave mix 2 hours'],
];
async function mixOfTheDay() {
  if (!FORCE && hour < 17) return;
  const [name, q] = MIXES[dayNo % MIXES.length];
  const ch = channel('lange-mixes');
  if (!ch || await posted(ch, `mix ${today}`)) return;
  const used = await usedIds('lange-mixes');
  const v = (await search(q)).find(x => x.sec >= 3600 && x.sec <= 12 * 3600 && !used.includes(x.id));
  if (!v) { log('… kein passender Mix gefunden'); return; }
  await post('lange-mixes', `mix ${today}`, {
    embeds: [{
      title: v.title.slice(0, 250),
      url: `https://www.youtube.com/watch?v=${v.id}`,
      color: COLOR,
      author: { name: `🎧 Mix des Tages · ${name}` },
      description: `⏱ **${fmt(v.sec)}** · ${v.author}\n\n▶ [In Strova hören](${listen(v)}) – ohne Werbung, Strova merkt sich, wo du warst.`,
      thumbnail: { url: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` },
    }],
  });
}

// ── 3. weekly playlist (Friday) ──
const WEEKLY = [
  ['Deutschrap', 'deutschrap neue songs'],
  ['Pop', 'pop hits neu'],
  ['Elektro', 'neue edm songs'],
  ['Chill', 'chill songs neu'],
  ['Rock', 'neue rock songs'],
  ['Hip-Hop', 'new hip hop songs'],
  ['Party', 'party hits neu'],
  ['Indie', 'indie songs neu'],
];
async function weeklyPlaylist() {
  if (!FORCE && (weekday < 5 || (weekday === 5 && hour < 17))) return;
  const [name, q] = WEEKLY[weekNo % WEEKLY.length];
  const ch = channel('musik-teilen');
  if (!ch || await posted(ch, `woche ${isoWeek}`)) return;
  const seen = new Set();
  const songs = (await search(q)).filter(v => v.sec >= 100 && v.sec <= 420 && !/mix|playlist|full album|stunde|hour/i.test(v.title))
    .filter(v => { const k = v.author.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
  if (songs.length < 3) { log('… zu wenige Songs für die Wochen-Playlist'); return; }
  await post('musik-teilen', `woche ${isoWeek}`, {
    embeds: [{
      title: `🎶 Wochen-Playlist: ${name}`,
      color: COLOR,
      description: songs.map((v, i) => `**${i + 1}.** [${v.title.slice(0, 90).replace(/[\[\]]/g, '')}](https://www.youtube.com/watch?v=${v.id}) · ${fmt(v.sec)}\n   ▶ [In Strova](${listen(v)})`).join('\n')
        + '\n\nWas läuft bei euch gerade? Teilt eure Songs hier 👇',
    }],
  });
}

// ── 4. question of the week (Monday) ──
const QUESTIONS = [
  'Welcher Song läuft bei dir gerade in Dauerschleife?',
  'Was hörst du beim Lernen oder Arbeiten?',
  'Welches Album würdest du auf eine einsame Insel mitnehmen?',
  'Welche Funktion wünschst du dir als Nächstes in Strova?',
  'Dein Lieblings-Mix zum Einschlafen?',
  'Welcher Künstler wird gerade unterschätzt?',
  'Welche Serie oder welches Drama schaust du gerade?',
  'Was war dein letztes Konzert – oder welches willst du unbedingt sehen?',
  'Musik beim Zocken: ja oder nein – und was?',
  'Welcher Song erinnert dich an diesen Sommer?',
  'Lieber Playlist oder Album am Stück?',
  'Was ist dein Guilty-Pleasure-Song?',
  'Welches YouTube-Video hast du zuletzt komplett geschaut?',
  'Welcher Song macht dir sofort gute Laune?',
  'Desktop, Handy oder Browser – wo nutzt du Strova am meisten?',
  'Welches Genre hast du zuletzt neu für dich entdeckt?',
];
async function questionOfTheWeek() {
  if (!FORCE && weekday === 1 && hour < 12) return;
  await post('allgemein', `frage ${isoWeek}`, {
    embeds: [{
      author: { name: '💬 Frage der Woche' },
      title: QUESTIONS[weekNo % QUESTIONS.length],
      color: COLOR,
      description: 'Antwortet einfach hier im Chat!',
    }],
  });
}

// ── run ──
if (DRY) log(TOKEN ? 'Probelauf (--dry): es wird nichts gesendet.' : 'Kein DISCORD_BOT_TOKEN – Probelauf: es wird nichts gesendet.');
else {
  me = (await api('GET', '/users/@me')).id;
  channels = await api('GET', `/guilds/${GUILD}/channels`);
}
let failed = 0;
for (const [name, job] of [['Updates', updates], ['Mix des Tages', mixOfTheDay], ['Wochen-Playlist', weeklyPlaylist], ['Frage der Woche', questionOfTheWeek]]) {
  try { await job(); } catch (e) { failed++; log(`✗ ${name}: ${e.message}`); }
}
process.exit(failed ? 1 : 0);
