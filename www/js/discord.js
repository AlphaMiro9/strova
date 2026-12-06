/* Strova – Discord status ("Hört Strova", like Spotify) + "Mithören" links.
   Desktop app only: talks to the Discord app on the same PC (Rich Presence over the local pipe).
   Friends see song, artist, cover and a progress bar; the button "Mithören" opens
   #/listen/<id> in Strova (web app) and starts the same song at the same second. */
(function () {
  // Application ID of the "Strova" app in the Discord Developer Portal (can be changed in the settings)
  const DEFAULT_APP_ID = '1579158010264158409';
  const WEB = 'https://alphamiro9.github.io/strova/app/';
  const invoke = window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke;
  const available = !!invoke;

  const appId = () => String(Store.settings().discordAppId || DEFAULT_APP_ID || '').trim();
  const enabled = () => available && Store.settings().discordRpc !== false && /^\d{15,22}$/.test(appId());
  const cut = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : (s.length < 2 ? (s + '  ').slice(0, 2) : s); };

  /** Link that lets friends join: song + position at the moment of the update. */
  function listenUrl(t, pos, playing) {
    const q = new URLSearchParams({ t: String(Math.floor(pos || 0)), at: String(Math.floor(Date.now() / 1000)) });
    if (!playing) q.set('p', '1');
    q.set('ti', cut(t.title, 90)); q.set('ar', cut(t.artist, 60));
    return `${WEB}#/listen/${encodeURIComponent(t.id)}?${q}`;
  }

  function activity() {
    const t = window.Music && Music.current();
    if (!t) return null;
    const playing = Music.isPlaying();
    const pos = Music.time() || 0, dur = Music.duration() || 0;
    const a = {
      type: 2, // "Hört …" (Listening)
      status_display_type: 2, // the song title shows up in the member list, like Spotify
      details: cut(t.title, 128),
      state: cut((playing ? '' : '⏸ Pausiert · ') + (t.artist || 'Strova Musik'), 128),
      assets: { large_image: (t.cover || '').startsWith('https://') ? t.cover : 'strova', large_text: dur >= 1200 ? 'Langer Mix · Strova' : 'Strova Musik' },
      buttons: [
        { label: 'Mithören in Strova', url: listenUrl(t, pos, playing) },
        { label: 'Auf YouTube öffnen', url: 'https://www.youtube.com/watch?v=' + encodeURIComponent(t.id) },
      ],
    };
    if (playing && dur > 0) {
      const start = Date.now() - pos * 1000;
      a.timestamps = { start: Math.floor(start), end: Math.floor(start + dur * 1000) };
    }
    return a;
  }

  // Discord allows ~5 updates per 20 s → debounce and keep a minimum gap
  let timer = null, lastSent = 0, lastKey = '', idleTimer = null;
  function schedule() {
    if (!enabled()) return;
    clearTimeout(timer);
    const wait = Math.max(800, 4200 - (Date.now() - lastSent));
    timer = setTimeout(send, wait);
  }
  function send() {
    if (!enabled()) return;
    const a = activity();
    clearTimeout(idleTimer);
    if (!a) { clear(); return; }
    // only the state matters for the key – a progress bar runs on its own in Discord
    const t = Music.current();
    const key = [t.id, Music.isPlaying(), Math.round((a.timestamps && a.timestamps.start || 0) / 3000)].join('|');
    if (key === lastKey) return;
    lastKey = key; lastSent = Date.now();
    invoke('discord_set', { clientId: appId(), activity: a }).catch(() => {});
    // paused for 10 minutes → remove the status, like Spotify
    if (!Music.isPlaying()) idleTimer = setTimeout(clear, 10 * 60 * 1000);
  }
  function clear() {
    lastKey = '';
    if (available) invoke('discord_clear').catch(() => {});
  }

  window.addEventListener('strova:music-state', schedule);
  window.addEventListener('strova:music-play', schedule);

  // ── Settings ──
  function settingsHtml(s) {
    const group = `<h2 class="set-group">🎮 Discord</h2>`;
    if (!available) return group + `<div class="row note"><label><b>Discord-Status</b><small>Zeigt deinen Freunden auf Discord, was du in Strova hörst – mit „Mithören“-Knopf. Geht nur in der Desktop-App (Windows, macOS, Linux), weil Strova dafür mit der Discord-App auf deinem PC spricht.</small></label></div>`;
    return group + `
      <div class="row"><label for="s_discordRpc"><b>„Hört Strova“ auf Discord</b><small>Song, Künstler, Cover und Fortschritt in deinem Discord-Profil – Freunde können über „Mithören in Strova“ an derselben Stelle einsteigen</small></label>
        <span class="switch"><input type="checkbox" id="s_discordRpc" ${s.discordRpc !== false ? 'checked' : ''}><span></span></span></div>
      <div class="row"><label for="s_discordAppId"><b>Discord-App-ID</b><small>Application ID der Strova-App aus dem Discord Developer Portal${DEFAULT_APP_ID ? ' – leer lassen für die Standard-App' : ''}</small></label>
        <span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="text" id="s_discordAppId" inputmode="numeric" placeholder="${DEFAULT_APP_ID || 'z. B. 1312345678901234567'}" value="${String(s.discordAppId || '').replace(/[^\d]/g, '')}" style="width:210px"><button class="btn" id="discordTest">Testen</button></span></div>
      <div class="row"><label><b>Status</b><small id="discordStatus">–</small></label></div>`;
  }
  function bindSettings(view) {
    if (!available) return;
    const box = view.querySelector('#s_discordRpc'), idIn = view.querySelector('#s_discordAppId'), out = view.querySelector('#discordStatus');
    if (!box) return;
    const refresh = async () => {
      let st = '';
      try { st = await invoke('discord_status'); } catch (e) {}
      out.textContent = Store.settings().discordRpc === false ? 'Aus'
        : !/^\d{15,22}$/.test(appId()) ? 'Noch keine App-ID eingetragen'
        : st === 'Invalid Client ID' ? 'Discord kennt diese App-ID nicht – bitte prüfen' : st ? 'Discord: ' + st : 'Wartet auf Musik';
    };
    box.addEventListener('change', () => { Store.setSetting('discordRpc', box.checked); if (box.checked) { lastKey = ''; schedule(); } else clear(); refresh(); window.toast && toast('Gespeichert'); });
    idIn.addEventListener('change', () => { Store.setSetting('discordAppId', idIn.value.replace(/[^\d]/g, '')); lastKey = ''; clear(); schedule(); refresh(); window.toast && toast('Gespeichert'); });
    view.querySelector('#discordTest').addEventListener('click', async () => {
      if (!/^\d{15,22}$/.test(appId())) { out.textContent = 'Bitte zuerst die App-ID eintragen'; return; }
      const a = activity() || { type: 2, details: 'Strova', state: 'Test – gleich geht\'s los', assets: { large_image: 'strova', large_text: 'Strova' } };
      out.textContent = 'Verbinde …';
      try { await invoke('discord_set', { clientId: appId(), activity: a }); } catch (e) { out.textContent = String(e); return; }
      lastKey = '';
      setTimeout(refresh, 1500);
    });
    refresh();
  }

  // ── "Mithören": page behind the Discord button ──
  function page(id, params, view, token, isCurrent) {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    if (!/^[\w-]{11}$/.test(id || '')) { view.innerHTML = '<div class="empty"><h3>Link ungültig</h3></div>'; return; }
    const t0 = +params.get('t') || 0, at = +params.get('at') || 0, paused = params.get('p') === '1';
    const livePos = () => paused || !at ? t0 : t0 + Math.max(0, Date.now() / 1000 - at);
    const track = { id, title: params.get('ti') || 'Song', uploaderName: params.get('ar') || '', thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, duration: 0 };
    view.innerHTML = `
      <div class="listen">
        <div class="listen-art"><img src="${esc(track.thumbnail)}" alt="" referrerpolicy="no-referrer"></div>
        <div class="listen-meta">
          <small>🎧 Mithören über Discord</small>
          <h1>${esc(track.title)}</h1>
          <p class="sub">${esc(track.uploaderName)}</p>
          <p class="sub" id="lsPos"></p>
          <div class="plbtns"><button class="btn primary" id="lsGo">${window.Music ? Music.ICON.play : '▶'} Mithören</button><button class="btn" id="lsStart">Von vorn</button></div>
        </div>
      </div>`;
    const posEl = view.querySelector('#lsPos');
    const fmt = (s) => window.StrovaPlayer ? StrovaPlayer.fmt(s) : Math.floor(s) + ' s';
    const tick = () => {
      if (!posEl.isConnected) return clearInterval(iv);
      const p = livePos(), d = track.duration;
      posEl.textContent = d && p >= d ? 'Der Song ist bei deinem Freund schon vorbei – du kannst ihn von vorn hören.' : (paused ? '⏸ Pausiert bei ' : '▶ Läuft gerade bei ') + fmt(p) + (d ? ' / ' + fmt(d) : '');
    };
    const iv = setInterval(tick, 1000); tick();
    // real duration (for "schon vorbei")
    if (window.Piped && Piped.oembed) Piped.oembed(id).then(o => { if (o && o.title && !params.get('ti')) { track.title = o.title; view.querySelector('.listen h1').textContent = o.title; } }).catch(() => {});
    view.querySelector('#lsGo').addEventListener('click', () => {
      const p = livePos();
      Music.playAt(track, track.duration && p >= track.duration ? 0 : p);
    });
    view.querySelector('#lsStart').addEventListener('click', () => Music.playAt(track, 0));
  }

  window.StrovaDiscord = { available, settingsHtml, bindSettings, page, listenUrl };
})();
