/* Strova – importing YouTube subscriptions & keeping a backup of everything.
   Import (works everywhere, no login): Google Takeout (abos.csv / subscriptions.csv, also the .zip),
   FreeTube (.db), NewPipe/LibreTube (.json) and Strova backups.
   Backup: desktop app → Dokumente\Strova\Strova-Sicherung.json (automatic),
           Android app → Dokumente/Strova/Strova-Sicherung.json (automatic),
           browser → reminder to download a backup file. */
(function () {
  const tauri = window.__TAURI__;
  const invoke = tauri && tauri.core && tauri.core.invoke;
  const cap = window.Capacitor;
  const isAndroid = !!(cap && cap.getPlatform && cap.getPlatform() === 'android' && cap.nativePromise);
  const where = invoke ? 'desktop' : isAndroid ? 'android' : 'web';
  const toast = (t) => window.toast && window.toast(t);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('strova.backup.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('strova.backup.' + k, JSON.stringify(v)); } catch (e) {} },
  };

  // ───────── Reading subscription files ─────────
  const CHANNEL_ID = /^UC[\w-]{22}$/;
  function parseCsv(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  /** Google Takeout: "Kanal-ID,Kanal-URL,Kanaltitel" (or English "Channel Id,Channel Url,Channel Title"). */
  function subsFromCsv(text) {
    return parseCsv(text.replace(/^﻿/, '')).map(r => {
      const id = r.map(x => x.trim()).find(x => CHANNEL_ID.test(x)) || ((r.join(' ').match(/channel\/(UC[\w-]{22})/) || [])[1]);
      if (!id) return null;
      const name = (r[2] || r.find((x, i) => i > 0 && x.trim() && !/^https?:|^UC[\w-]{22}$/.test(x.trim())) || '').trim();
      return { id, name, avatar: '' };
    }).filter(Boolean);
  }
  function subsFromJson(data) {
    const pick = (list) => (list || []).map(s => {
      const raw = s.url || s.channelId || s.id || s.channel_id || '';
      const id = (String(raw).match(/UC[\w-]{22}/) || [])[0];
      return id ? { id, name: s.name || s.title || s.author || '', avatar: s.avatar || s.thumbnail || '' } : null;
    }).filter(Boolean);
    if (Array.isArray(data.subscriptions)) return pick(data.subscriptions); // NewPipe / LibreTube / FreeTube profile
    if (Array.isArray(data.subs)) return pick(data.subs); // Strova backup
    if (Array.isArray(data)) return pick(data);
    return [];
  }
  /** FreeTube profiles .db: one JSON object per line, profiles carry a "subscriptions" list. */
  function subsFromNdjson(text) {
    const out = [];
    text.split(/\r?\n/).forEach(line => { try { const o = JSON.parse(line); if (o && Array.isArray(o.subscriptions)) out.push(...subsFromJson(o)); } catch (e) {} });
    return out;
  }
  /** Minimal ZIP reader (Takeout archives) – finds the subscriptions CSV and unpacks it with the browser's own deflate. */
  async function csvFromZip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Keine gültige ZIP-Datei');
    let p = v.getUint32(eocd + 16, true);
    const count = v.getUint16(eocd + 10, true);
    const dec = new TextDecoder();
    for (let n = 0; n < count && v.getUint32(p, true) === 0x02014b50; n++) {
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
      const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
      const local = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      if (!/\.csv$/i.test(name) || !/abo|subscri/i.test(name)) continue;
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const data = u8.subarray(start, start + csize);
      if (method === 0) return dec.decode(data);
      if (method === 8 && 'DecompressionStream' in window) {
        const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return await new Response(ds).text();
      }
      throw new Error('ZIP bitte zuerst entpacken und die abos.csv wählen');
    }
    throw new Error('In der ZIP-Datei ist keine Abo-Liste (abos.csv)');
  }
  async function readSubsFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.zip')) return { subs: subsFromCsv(await csvFromZip(await file.arrayBuffer())) };
    const text = await file.text();
    if (name.endsWith('.csv')) return { subs: subsFromCsv(text) };
    try {
      const data = JSON.parse(text);
      return { subs: subsFromJson(data), full: data && (data.subs || data.settings || data.music) ? data : null };
    } catch (e) {
      const nd = subsFromNdjson(text);
      if (nd.length) return { subs: nd };
      const csv = subsFromCsv(text);
      if (csv.length) return { subs: csv };
      throw new Error('Unbekanntes Dateiformat');
    }
  }
  function addSubs(list) {
    const have = Store.subs(), ids = new Set(have.map(s => s.id));
    const seen = new Set(), fresh = [];
    list.forEach(s => { if (!ids.has(s.id) && !seen.has(s.id)) { seen.add(s.id); fresh.push(s); } });
    if (fresh.length) { try { localStorage.setItem('strova.subs', JSON.stringify([...have, ...fresh])); } catch (e) {} }
    changed();
    return { added: fresh.length, already: list.length - fresh.length };
  }

  // ───────── Full snapshot ─────────
  function snapshot() {
    const data = Store.exportAll();
    if (window.Music) data.music = { liked: Music.Library.liked(), playlists: Music.Library.playlists() };
    data.strova = { version: window.STROVA_VERSION || '', saved: new Date().toISOString() };
    return data;
  }
  function restore(data) {
    Store.importAll(data);
    if (data.music) {
      try {
        if (data.music.liked) localStorage.setItem('strova.music.liked', JSON.stringify(data.music.liked));
        if (data.music.playlists) localStorage.setItem('strova.music.playlists', JSON.stringify(data.music.playlists));
      } catch (e) {}
    }
  }
  const hasData = (d) => !!d && ((d.subs || []).length || (d.likes || []).length || (d.saved || []).length || (d.music && ((d.music.liked || []).length || (d.music.playlists || []).length)));
  function download() {
    const blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'Strova-Sicherung.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    LS.set('lastExport', Date.now()); LS.set('dirty', false);
  }

  // ───────── Automatic backup file (apps) ─────────
  let timer = null;
  async function writeNow() {
    timer = null;
    const data = snapshot();
    if (!hasData(data)) return;
    const json = JSON.stringify(data, null, 1);
    try {
      if (where === 'desktop') LS.set('path', await invoke('backup_write', { data: json }));
      else if (where === 'android') LS.set('path', (await cap.nativePromise('StrovaMedia', 'backupWrite', { data: json })).path);
      else return;
      LS.set('lastAuto', Date.now());
    } catch (e) { LS.set('error', String((e && e.message) || e)); }
  }
  function changed() {
    LS.set('dirty', true);
    if (where === 'web') return;
    clearTimeout(timer); timer = setTimeout(writeNow, 8000);
  }

  /** Desktop: after a reinstall / new PC, offer to bring everything back from the backup file. */
  async function offerRestore() {
    if (where !== 'desktop' || hasData(snapshot()) || LS.get('restoreAsked', false)) return;
    let text = null;
    try { text = await invoke('backup_read'); } catch (e) { return; }
    if (!text) return;
    let data; try { data = JSON.parse(text); } catch (e) { return; }
    if (!hasData(data)) return;
    LS.set('restoreAsked', true);
    const when = data.strova && data.strova.saved ? new Date(data.strova.saved).toLocaleString('de-DE') : '';
    dialog(`<h3>💾 Sicherung gefunden</h3><p class="sub">${(data.subs || []).length} Abos, ${(data.likes || []).length} Likes${when ? ' · gespeichert am ' + esc(when) : ''}. Wiederherstellen?</p>
      <div class="bk-btns"><button class="btn" data-x>Nein</button><button class="btn primary" data-restore>Wiederherstellen</button></div>`, (box, close) => {
      box.querySelector('[data-restore]').addEventListener('click', () => { restore(data); close(); toast('✅ Wiederhergestellt'); setTimeout(() => location.reload(), 600); });
    });
  }

  // ───────── UI ─────────
  function dialog(html, bind) {
    const el = document.createElement('div');
    el.className = 'mdialog bk';
    el.innerHTML = `<div class="mdialog-box" role="dialog">${html}</div>`;
    document.body.appendChild(el);
    const close = () => el.remove();
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-x]')) close(); });
    bind && bind(el.querySelector('.mdialog-box'), close);
    return close;
  }
  function pickFile(accept) {
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = accept;
      inp.onchange = () => resolve(inp.files[0] || null);
      inp.click();
    });
  }
  /** "Import YouTube subscriptions" – step by step through Google Takeout. */
  function importDialog() {
    dialog(`<h3>📥 YouTube-Abos importieren</h3>
      <p class="sub">Ganz ohne Anmeldung in Strova – Google gibt dir deine Abo-Liste als Datei:</p>
      <ol class="bk-steps">
        <li>Öffne <a href="https://takeout.google.com/" target="_blank" rel="noopener"><b>Google Takeout</b></a> und melde dich bei Google an.</li>
        <li>Oben <b>„Auswahl aufheben“</b>, dann nur <b>„YouTube und YouTube Music“</b> anhaken.</li>
        <li><b>„Alle YouTube-Daten enthalten“</b> antippen → nur <b>„Abos“</b> lassen → OK.</li>
        <li><b>„Nächster Schritt“ → „Export erstellen“</b>. Nach wenigen Minuten kommt eine E-Mail mit dem Download (ZIP).</li>
        <li>Hier die <b>ZIP-Datei</b> oder die <b>abos.csv</b> daraus auswählen.</li>
      </ol>
      <p class="sub">Geht auch: FreeTube (<code>.db</code>), NewPipe/LibreTube (<code>.json</code>) oder eine Strova-Sicherung.</p>
      <div class="bk-btns"><button class="btn" data-x>Abbrechen</button><button class="btn primary" data-pick>Datei auswählen</button></div>
      <p class="bk-result" hidden></p>`, (box, close) => {
      box.querySelector('[data-pick]').addEventListener('click', async () => {
        const file = await pickFile('.csv,.zip,.json,.db,text/csv,application/zip,application/json');
        if (!file) return;
        const res = box.querySelector('.bk-result');
        res.hidden = false; res.textContent = 'Lese Datei …';
        try {
          const { subs } = await readSubsFile(file);
          if (!subs.length) throw new Error('In der Datei sind keine Abos');
          const r = addSubs(subs);
          close();
          toast(`📺 ${r.added} Abos importiert${r.already ? ` (${r.already} waren schon da)` : ''}`);
          if (/^#\/feed/.test(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/feed';
        } catch (e) { res.textContent = '⚠️ ' + (e.message || e); }
      });
    });
  }
  /** Settings: status text of the automatic backup. */
  function statusText() {
    const t = LS.get('lastAuto', 0), path = LS.get('path', '');
    if (where === 'web') {
      const ex = LS.get('lastExport', 0);
      return ex ? 'Zuletzt heruntergeladen: ' + new Date(ex).toLocaleString('de-DE') : 'Im Browser liegen deine Daten nur hier – lade ab und zu eine Sicherung herunter.';
    }
    return 'Automatisch nach jeder Änderung' + (path ? ': ' + path : '') + (t ? ' · zuletzt ' + new Date(t).toLocaleString('de-DE') : '');
  }
  /** Browser: gentle reminder on the Abos page when there's something unsaved for 14+ days. */
  function reminderHtml() {
    if (where !== 'web' || !LS.get('dirty', false) || !hasData(snapshot())) return '';
    const last = LS.get('lastExport', 0);
    if (last && Date.now() - last < 14 * 864e5) return '';
    const snooze = LS.get('snooze', 0); if (Date.now() < snooze) return '';
    return `<div class="bk-remind"><span>💾 Deine Abos sind nur in diesem Browser gespeichert. Lade eine Sicherung herunter, damit nichts verloren geht.</span><button class="btn primary" data-bk="dl">Sicherung speichern</button><button class="btn" data-bk="later">Später</button></div>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bk]'); if (!b) return;
    if (b.dataset.bk === 'dl') download();
    if (b.dataset.bk === 'later') LS.set('snooze', Date.now() + 7 * 864e5);
    if (b.dataset.bk === 'import') return importDialog();
    const box = b.closest('.bk-remind'); if (box) box.remove();
  });

  window.addEventListener('strova:changed', changed);
  window.addEventListener('strova:music-lib', changed);
  window.addEventListener('load', () => setTimeout(offerRestore, 1500));
  // apps: also write once at start (covers data from before this version)
  if (where !== 'web') setTimeout(() => { if (!LS.get('lastAuto', 0)) writeNow(); }, 5000);

  window.StrovaBackup = { where, importDialog, download, snapshot, restore, statusText, reminderHtml, readSubsFile, addSubs, subsFromCsv };
})();
