/* Strova – updates, hotfixes and the update log.
   Desktop app (Tauri): signed in-app updates – download, install, restart.
   Android app: shows the new version and links to the APK.
   Both apps: hotfixes – changed JS/CSS files come from the website without a new installation
   (the loader in index.html uses them on the next start).
   Web app: always loads the newest files by itself (service worker, network first). */
(function () {
  const REPO = 'AlphaMiro9/strova';
  const SITE = 'https://alphamiro9.github.io/strova/app/';
  const tauri = window.__TAURI__;
  const isDesktop = !!(tauri && tauri.updater);
  const isAndroid = !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android');
  const OTA = window.StrovaOta || { active: false, n: 0, native: false };
  const current = () => window.STROVA_VERSION || '0.0.0';
  const label = () => current() + (OTA.n ? ' · Hotfix ' + OTA.n : '');

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };

  // ── Start check for a hotfix: app.js got far enough (StrovaUI exists) → the start worked.
  if (OTA.active) {
    if (window.StrovaUI) ls.del('strova.ota.boot');
    else if (!sessionStorage.getItem('strova.ota.rescue')) { // broken hotfix: throw it away and start again without it
      ls.set('strova.ota.bad', OTA.id); ls.del('strova.ota'); ls.del('strova.ota.boot');
      sessionStorage.setItem('strova.ota.rescue', '1');
      location.reload();
      return;
    }
  }

  const newer = (a, b) => { // a > b ?
    const pa = String(a).replace(/^v/, '').split('.').map(n => parseInt(n) || 0);
    const pb = String(b).replace(/^v/, '').split('.').map(n => parseInt(n) || 0);
    for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
    return false;
  };
  const toast = (t) => window.toast && window.toast(t);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bold = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const fmtDate = (d) => { try { return new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d || ''; } };

  // ───────── Update log ─────────
  let logCache = null;
  /** Newest log: from the website (has the latest hotfix notes), otherwise the one bundled with the app. */
  async function loadLog() {
    if (logCache) return logCache;
    const get = async (u, ms) => {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
      try { const r = await fetch(u, { cache: 'no-store', signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
      finally { clearTimeout(t); }
    };
    let log = null;
    try { log = await get(SITE + 'changelog.json?t=' + Date.now(), 5000); } catch (e) {}
    if (!Array.isArray(log)) { try { log = await get('changelog.json', 3000); } catch (e) { log = []; } }
    logCache = log;
    return log;
  }
  /** Entries as HTML; an entry newer than the installed version is marked as "available". */
  function logHtml(log, { since } = {}) {
    return log.filter(e => !since || !newer(since.v, e.version) && (newer(e.version, since.v) || (e.hotfixes || []).length > since.n)).map(e => {
      const fixes = (e.hotfixes || []).map((h, i) => ({ ...h, n: i + 1 })).reverse()
        .filter(h => !since || e.version !== since.v || h.n > since.n);
      const isCur = e.version === current(), ahead = newer(e.version, current());
      return `<div class="ulog-entry">
        <div class="ulog-head"><b>Strova ${esc(e.version)}</b>${isCur ? '<span class="ulog-tag">installiert</span>' : ahead ? '<span class="ulog-tag new">verfügbar</span>' : ''}<small>${esc(fmtDate(e.date))}</small></div>
        ${fixes.map(h => `<div class="ulog-fix"><small>Hotfix ${h.n} · ${esc(fmtDate(h.date))}${isCur && h.n > OTA.n && OTA.native ? ' · kommt gleich' : ''}</small><ul>${(h.items || []).map(i => `<li>${bold(i)}</li>`).join('')}</ul></div>`).join('')}
        ${!since || newer(e.version, since.v) ? `<ul>${(e.items || []).map(i => `<li>${bold(i)}</li>`).join('')}</ul>` : ''}
      </div>`;
    }).join('') || '<p class="sub">Noch keine Einträge.</p>';
  }
  async function showLog({ title = 'Update-Log', sub, since } = {}) {
    document.querySelectorAll('.upd').forEach(e => e.remove());
    const el = document.createElement('div');
    el.className = 'upd';
    el.innerHTML = `
      <div class="upd-box ulog" role="dialog" aria-modal="true" aria-labelledby="updTitle">
        <div class="upd-hero"><img src="icons/icon.svg" alt="" width="64" height="64"><span class="upd-spark">📝</span></div>
        <h2 id="updTitle">${esc(title)}</h2>
        <p class="upd-ver">${esc(sub || 'Du hast Strova ' + label())}</p>
        <div class="upd-notes ulog-list"><p class="sub">Lädt …</p></div>
        <div class="upd-actions"><button class="btn primary" data-a="ok">Alles klar</button></div>
      </div>`;
    document.body.appendChild(el);
    const close = () => el.remove();
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-a="ok"]')) close(); });
    setTimeout(() => el.querySelector('[data-a="ok"]').focus(), 50);
    el.querySelector('.ulog-list').innerHTML = logHtml(await loadLog(), { since });
  }

  /** After an update or hotfix: show once what is new. */
  async function whatsNew() {
    const now = current() + '#' + (OTA.n || 0);
    const seen = ls.get('strova.seenVersion');
    ls.set('strova.seenVersion', now);
    if (!seen || seen === now) return; // first start or nothing new
    const [v, n] = seen.split('#');
    if (newer(v, current())) return;
    const since = { v, n: +n || 0 };
    if (!logHtml(await loadLog(), { since }).includes('ulog-entry')) return; // log has nothing for it (yet)
    showLog({ title: 'Neu in Strova', since });
  }

  // ───────── Update dialog ─────────
  /** Release notes are Markdown – show them as simple, safe text lines. */
  const notesHtml = (md) => esc(String(md || '').slice(0, 1500))
    .replace(/^#+\s*(.*)$/gm, '<b>$1</b>').replace(/^\s*[-*]\s+/gm, '• ').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  /** Notes for a version from the log (fallback: the release text). */
  async function notesFor(version, fallback) {
    const e = (await loadLog()).find(x => x.version === version);
    return e ? (e.items || []).map(i => '- ' + i).join('\n') : fallback;
  }

  function dialog({ title = 'Update verfügbar', version, notes, primary, onPrimary, secondary = 'Später', onSecondary }) {
    document.querySelectorAll('.upd').forEach(e => e.remove());
    const el = document.createElement('div');
    el.className = 'upd';
    el.innerHTML = `
      <div class="upd-box" role="dialog" aria-modal="true" aria-labelledby="updTitle">
        <div class="upd-hero"><img src="icons/icon.svg" alt="" width="64" height="64"><span class="upd-spark">✨</span></div>
        <h2 id="updTitle">${esc(title)}</h2>
        <p class="upd-ver">Strova <b>${esc(version)}</b> · du hast ${esc(label())}</p>
        ${notes ? `<div class="upd-notes">${notesHtml(notes)}</div>` : ''}
        <div class="upd-progress" hidden><i></i></div>
        <p class="upd-status" hidden></p>
        <div class="upd-actions">
          <button class="btn" data-a="later">${esc(secondary)}</button>
          <button class="btn primary" data-a="go">${esc(primary)}</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    const close = () => el.remove();
    el.querySelector('[data-a="later"]').addEventListener('click', () => { close(); onSecondary && onSecondary(); });
    el.querySelector('[data-a="go"]').addEventListener('click', () => onPrimary(el, close));
    setTimeout(() => el.querySelector('[data-a="go"]').focus(), 50);
    return el;
  }
  const upToDate = () => showLog({ title: 'Alles aktuell', sub: '✅ Strova ' + label() + ' ist die neueste Version' });

  async function checkDesktop(manual) {
    let upd;
    try { upd = await tauri.updater.check(); }
    catch (e) { if (manual) toast('Update-Prüfung fehlgeschlagen: ' + (e.message || e)); return false; }
    if (!upd) return false;
    if (!manual && ls.get('strova.update.skip') === upd.version) return true;
    dialog({
      version: upd.version, notes: await notesFor(upd.version, upd.body), primary: 'Jetzt aktualisieren',
      onSecondary: () => ls.set('strova.update.skip', upd.version),
      onPrimary: async (el) => {
        const bar = el.querySelector('.upd-progress'), fill = bar.querySelector('i'), status = el.querySelector('.upd-status');
        el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        bar.hidden = false; status.hidden = false; status.textContent = 'Wird heruntergeladen …';
        let total = 0, got = 0;
        try {
          await upd.downloadAndInstall((ev) => {
            if (ev.event === 'Started') total = ev.data.contentLength || 0;
            else if (ev.event === 'Progress') {
              got += ev.data.chunkLength || 0;
              const p = total ? Math.min(100, (got / total) * 100) : 50;
              fill.style.width = p + '%';
              status.textContent = total ? `Wird heruntergeladen … ${Math.round(p)} %` : 'Wird heruntergeladen …';
            } else if (ev.event === 'Finished') { fill.style.width = '100%'; status.textContent = 'Wird installiert …'; }
          });
          status.textContent = 'Fertig! Strova startet neu …';
          setTimeout(() => tauri.process && tauri.process.relaunch(), 900);
        } catch (e) {
          status.textContent = 'Update fehlgeschlagen: ' + (e.message || e);
          el.querySelectorAll('button').forEach(b => { b.disabled = false; });
        }
      },
    });
    return true;
  }

  async function checkRelease(manual) {
    let rel;
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      rel = await r.json();
    } catch (e) { if (manual) toast('Update-Prüfung fehlgeschlagen'); return false; }
    const v = (rel.tag_name || '').replace(/^v/, '');
    if (!newer(v, current())) return false;
    if (!manual && ls.get('strova.update.skip') === v) return true;
    const apk = (rel.assets || []).find(a => /\.apk$/i.test(a.name));
    const url = isAndroid && apk ? apk.browser_download_url : rel.html_url;
    dialog({
      version: v, notes: await notesFor(v, rel.body), primary: isAndroid ? 'APK herunterladen' : 'Zum Download',
      onSecondary: () => ls.set('strova.update.skip', v),
      onPrimary: (el, close) => { window.open(url, '_blank', 'noopener'); close(); },
    });
    return true;
  }

  // ───────── Hotfixes (apps only) ─────────
  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  /** Downloads a newer hotfix for this version. Returns true if one was installed. */
  async function checkHotfix(manual) {
    if (!OTA.native) return false;
    let m;
    try {
      const r = await fetch(SITE + 'ota.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      m = await r.json();
    } catch (e) { return false; }
    if (!m || m.base !== current()) return false; // a hotfix for another version (new release → normal update)
    let have = null; try { have = JSON.parse(ls.get('strova.ota') || 'null'); } catch (e) {}
    if (have && have.base !== current()) have = null;
    if ((have ? have.id : '') === m.id || (!have && !Object.keys(m.files || {}).length)) return false;
    if (ls.get('strova.ota.bad') === m.id) return false; // this one broke the start before
    const files = {};
    try {
      for (const [p, h] of Object.entries(m.files || {})) {
        if (!/^(js\/[\w.-]+\.js|[\w.-]+\.css)$/.test(p)) continue; // only the app's own scripts and styles
        if (have && have.files[p] && have.files[p].h === h) { files[p] = have.files[p]; continue; }
        const r = await fetch(SITE + p + '?v=' + h, { cache: 'no-store' });
        if (!r.ok) throw new Error(p + ': HTTP ' + r.status);
        const c = await r.text();
        if (await sha256(c) !== h) throw new Error(p + ': Prüfsumme stimmt nicht');
        files[p] = { h, c };
      }
    } catch (e) { if (manual) toast('Hotfix konnte nicht geladen werden'); return false; }
    if (!Object.keys(files).length) ls.del('strova.ota'); // hotfix withdrawn → back to the built-in files
    else if (!ls.set('strova.ota', JSON.stringify({ base: m.base, id: m.id, n: m.n || 0, files }))) return false;
    ls.del('strova.ota.boot');
    logCache = null;
    const entry = (await loadLog()).find(e => e.version === current());
    const fix = entry && (entry.hotfixes || [])[(m.n || 1) - 1];
    dialog({
      title: 'Hotfix bereit', version: current() + (m.n ? ' · Hotfix ' + m.n : ''),
      notes: fix ? fix.items.map(i => '- ' + i).join('\n') : 'Kleine Korrekturen.',
      primary: 'Jetzt neu laden', onPrimary: () => location.reload(),
      secondary: 'Beim nächsten Start',
    });
    return true;
  }

  async function check(manual = false) {
    let found = false;
    if (isDesktop) found = await checkDesktop(manual);
    else if (isAndroid || manual) found = await checkRelease(manual);
    if (!found) found = await checkHotfix(manual);
    if (!found && manual) upToDate();
  }

  // Automatic check shortly after start: releases at most every 6 hours, hotfixes on every start
  setTimeout(() => {
    whatsNew();
    let last = 0;
    try { last = +localStorage.getItem('strova.update.last') || 0; } catch (e) {}
    if (Date.now() - last < 6 * 3600 * 1000) { checkHotfix(false); return; }
    ls.set('strova.update.last', String(Date.now()));
    check(false);
  }, 4000);

  window.StrovaUpdate = { check, isDesktop, isAndroid, newer, showLog, label };
})();
