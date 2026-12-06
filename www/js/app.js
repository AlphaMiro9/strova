/* Strova – app shell, router and pages */
(function () {
  const view = document.getElementById('view');
  const fmt = StrovaPlayer.fmt;
  let player = null;
  let routeToken = 0;

  // ───────── Emotions ─────────
  const REACTIONS = [
    { e: '😍', name: 'Liebe ich' },
    { e: '😂', name: 'Lustig' },
    { e: '🤯', name: 'Krass' },
    { e: '🥹', name: 'Berührend' },
    { e: '😴', name: 'Langweilig' },
    { e: '🔥', name: 'Hype' },
  ];
  const MOODS = [
    { key: 'lachen', emo: '😂', name: 'Lachen', hint: 'Comedy & Fails', q: 'lustige videos comedy', bg: 'linear-gradient(135deg,#f59e0b,#ef4444)' },
    { key: 'chill', emo: '🌙', name: 'Chillen', hint: 'Lofi & Ruhe', q: 'lofi chill music', bg: 'linear-gradient(135deg,#6366f1,#0ea5e9)' },
    { key: 'energie', emo: '⚡', name: 'Energie', hint: 'Workout & Beats', q: 'workout motivation music', bg: 'linear-gradient(135deg,#f43f5e,#a855f7)' },
    { key: 'staunen', emo: '🤯', name: 'Staunen', hint: 'Wissen & Natur', q: 'wissenschaft doku erklärt', bg: 'linear-gradient(135deg,#10b981,#0891b2)' },
    { key: 'gaming', emo: '🎮', name: 'Zocken', hint: 'Let\'s Plays', q: 'gaming highlights deutsch', bg: 'linear-gradient(135deg,#8b5cf6,#ec4899)' },
    { key: 'kochen', emo: '🍜', name: 'Hunger', hint: 'Rezepte', q: 'einfache rezepte kochen', bg: 'linear-gradient(135deg,#fb923c,#facc15)' },
    { key: 'gefuehl', emo: '🥹', name: 'Gefühle', hint: 'Berührende Momente', q: 'heartwarming moments', bg: 'linear-gradient(135deg,#ec4899,#f97316)' },
    { key: 'lernen', emo: '🧠', name: 'Lernen', hint: 'Tutorials', q: 'tutorial deutsch lernen', bg: 'linear-gradient(135deg,#0ea5e9,#22c55e)' },
  ];

  // ───────── Helpers ─────────
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => {
    if (n == null || n < 0) return '';
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',').replace(',0', '') + ' Mrd.';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' Mio.';
    if (n >= 1e3) return Math.round(n / 1e3) + ' Tsd.';
    return String(n);
  };
  const ago = (ms) => {
    if (!ms) return '';
    const s = (Date.now() - ms) / 1000;
    const u = [[31536000, 'Jahr', 'Jahren'], [2592000, 'Monat', 'Monaten'], [604800, 'Woche', 'Wochen'], [86400, 'Tag', 'Tagen'], [3600, 'Stunde', 'Stunden'], [60, 'Minute', 'Minuten']];
    for (const [sec, one, many] of u) { const v = Math.floor(s / sec); if (v >= 1) return `vor ${v} ${v === 1 ? one : many}`; }
    return 'gerade eben';
  };
  const germanDate = (s) => {
    if (!s) return '';
    return s.replace(/(\d+) (second|minute|hour|day|week|month|year)s? ago/, (_, n, u) => {
      const map = { second: ['Sekunde', 'Sekunden'], minute: ['Minute', 'Minuten'], hour: ['Stunde', 'Stunden'], day: ['Tag', 'Tagen'], week: ['Woche', 'Wochen'], month: ['Monat', 'Monaten'], year: ['Jahr', 'Jahren'] }[u];
      return `vor ${n} ${+n === 1 ? map[0] : map[1]}`;
    }).replace('Streamed ', 'Gestreamt ');
  };

  function toast(text) {
    const t = document.getElementById('toast');
    t.textContent = text; t.classList.add('show');
    clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2400);
  }
  window.toast = toast;

  function burst(x, y, emoji) {
    for (let i = 0; i < 9; i++) {
      const s = document.createElement('span');
      s.className = 'burst'; s.textContent = emoji;
      const a = (Math.PI * 2 * i) / 9 + Math.random() * .4;
      const d = 50 + Math.random() * 50;
      s.style.left = x - 12 + 'px'; s.style.top = y - 14 + 'px';
      s.style.setProperty('--dx', Math.cos(a) * d + 'px');
      s.style.setProperty('--dy', Math.sin(a) * d - 30 + 'px');
      s.style.setProperty('--rot', (Math.random() * 80 - 40) + 'deg');
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1000);
    }
    if (navigator.vibrate) navigator.vibrate(12);
  }

  function setView(html, cls) {
    view.className = cls || '';
    view.innerHTML = html;
    void view.offsetWidth;
    view.classList.add('view-enter');
    window.scrollTo(0, 0);
  }

  function emptyState(emoji, title, text, action) {
    return `<div class="empty"><div class="big">${emoji}</div><b>${esc(title)}</b><span>${esc(text)}</span>${action || ''}</div>`;
  }
  function errorState(err, retry) {
    let msg = err && err.name === 'AbortError' ? 'Zeitüberschreitung' : (err && err.message) || 'Unbekannter Fehler';
    if (/could not get any stream/i.test(msg)) msg = 'Dieses Video (z. B. ein Livestream) liefert die Instanz gerade nicht.';
    return emptyState('🛰️', 'Keine Verbindung zur Instanz', msg + ' – probiere es erneut oder wähle in den Einstellungen eine andere Quelle oder Instanz.',
      `<button class="btn primary" data-retry>Erneut versuchen</button>`);
  }
  function bindRetry(fn) { const b = view.querySelector('[data-retry]'); if (b) b.addEventListener('click', fn); }

  function skeletonGrid(n = 12) {
    return '<div class="grid">' + Array.from({ length: n }, () =>
      `<div class="card sk-card"><div class="thumb skeleton"></div><div class="meta"><div class="avatar skeleton"></div><div style="flex:1"><div class="skeleton sk-line" style="width:90%"></div><div class="skeleton sk-line" style="width:60%"></div></div></div></div>`).join('') + '</div>';
  }

  function videoCard(v, i = 0) {
    const pos = Store.position(v.id);
    const pct = pos && pos.d ? Math.min(100, (pos.t / pos.d) * 100) : 0;
    const react = Store.reactionOf(v.id);
    const dur = v.live ? '<span class="duration live">LIVE</span>' : (v.duration > 0 ? `<span class="duration">${fmt(v.duration)}</span>` : '');
    const subline = [v.views >= 0 && v.views != null ? num(v.views) + ' Aufrufe' : '', germanDate(v.uploadedDate) || (v.at ? ago(v.at) : '')].filter(Boolean).join(' · ');
    return `<article class="card" style="animation-delay:${Math.min(i, 16) * 30}ms">
      <a class="thumb" href="#/watch/${esc(v.id)}" aria-label="${esc(v.title)}">
        <img src="${esc(v.thumbnail)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">
        ${react ? `<span class="react-badge">${react}</span>` : ''}${dur}
        ${pct ? `<span class="progress-bar"><i style="width:${pct}%"></i></span>` : ''}
      </a>
      <div class="meta">
        ${v.uploaderAvatar ? `<a href="#/channel/${esc(v.uploaderUrl)}"><img class="avatar" src="${esc(v.uploaderAvatar)}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>` : ''}
        <div class="meta-text">
          <a href="#/watch/${esc(v.id)}" class="title">${esc(v.title)}</a>
          <div class="sub">${v.uploaderUrl ? `<a href="#/channel/${esc(v.uploaderUrl)}">${esc(v.uploaderName)}</a>` : esc(v.uploaderName)}${v.verified ? ' ✓' : ''}</div>
          ${subline ? `<div class="sub">${esc(subline)}</div>` : ''}
        </div>
      </div>
    </article>`;
  }
  function channelCard(c, i = 0) {
    return `<a class="channel-card" href="#/channel/${esc(c.id)}" style="animation-delay:${i * 30}ms">
      <img src="${esc(c.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer">
      <div><b>${esc(c.name)}${c.verified ? ' ✓' : ''}</b><div class="sub">${c.subscribers > 0 ? num(c.subscribers) + ' Abonnenten' : ''}${c.videos > 0 ? ' · ' + c.videos + ' Videos' : ''}</div></div>
    </a>`;
  }
  const grid = (items, offset = 0) => items.map((it, i) => it.type === 'channel' ? channelCard(it, i) : videoCard(it, i + offset)).join('');

  // ───────── Pages ─────────
  async function pageHome(token) {
    const s = Store.settings();
    const chips = MOODS.map(m => `<a class="chip" href="#/mood/${m.key}">${m.emo} ${m.name}</a>`).join('');
    const hour = new Date().getHours();
    const greet = hour < 5 ? 'Gute Nacht' : hour < 11 ? 'Guten Morgen' : hour < 17 ? 'Hallo' : hour < 22 ? 'Guten Abend' : 'Gute Nacht';
    const cont = Store.history().filter(h => Store.position(h.id)).slice(0, 4);
    setView(`
      <h1 class="page-title">${greet} 👋</h1>
      <p class="page-sub">Worauf hast du Lust? Wähle eine Stimmung oder schau, was gerade angesagt ist.</p>
      <div class="chips">${chips}</div>
      ${cont.length ? `<div class="section"><h2>Weiterschauen</h2></div><div class="grid">${grid(cont)}</div>` : ''}
      <div class="section"><h2>Trends in ${esc(regionName(s.region))}</h2></div>
      <div id="trending">${skeletonGrid()}</div>`);
    try {
      const items = await Piped.trending(s.region);
      if (token !== routeToken) return;
      document.getElementById('trending').innerHTML = items.length ? `<div class="grid">${grid(items)}</div>` : emptyState('🌵', 'Keine Trends', 'Diese Instanz liefert gerade nichts.');
    } catch (err) {
      if (token !== routeToken) return;
      document.getElementById('trending').innerHTML = errorState(err);
      bindRetry(() => route());
    }
  }

  function pageMoods() {
    const reactions = Object.values(Store.reactions());
    const counts = REACTIONS.map(r => ({ ...r, n: reactions.filter(x => x.emoji === r.e).length }));
    setView(`
      <h1 class="page-title">Stimmungen</h1>
      <p class="page-sub">Videos passend zu deinem Gefühl – und alles, worauf du reagiert hast.</p>
      <div class="mood-grid">${MOODS.map((m, i) => `
        <a class="mood" href="#/mood/${m.key}" style="background:${m.bg};animation-delay:${i * 40}ms">
          <span class="emo">${m.emo}</span><b>${m.name}</b><small>${m.hint}</small>
        </a>`).join('')}</div>
      <div class="section"><h2>Deine Reaktionen</h2></div>
      ${reactions.length ? `<div class="chips">${counts.map(c => `<a class="chip" href="#/library/reactions/${encodeURIComponent(c.e)}">${c.e} ${esc(c.name)} · ${c.n}</a>`).join('')}</div>
        <div class="grid" style="margin-top:12px">${grid(reactions.sort((a, b) => b.at - a.at).slice(0, 8))}</div>`
        : emptyState('💫', 'Noch keine Reaktionen', 'Reagiere unter einem Video mit einem Emoji – es landet hier.')}`);
  }

  async function pageMood(key, token) {
    const m = MOODS.find(x => x.key === key);
    if (!m) return pageMoods();
    setView(`
      <div class="mood" style="background:${m.bg};height:150px;margin-bottom:22px;cursor:default;transform:none"><span class="emo" style="font-size:80px">${m.emo}</span><b style="font-size:28px">${m.name}</b><small>${m.hint}</small></div>
      <div id="list">${skeletonGrid()}</div>`);
    await loadSearchInto(m.q, 'videos', token);
  }

  async function loadSearchInto(q, filter, token) {
    const list = document.getElementById('list');
    let next = null, offset = 0;
    async function load(more) {
      try {
        const r = await Piped.search(q, filter, more ? next : undefined);
        if (token !== routeToken) return;
        next = r.nextpage;
        const html = grid(r.items, offset);
        offset += r.items.length;
        if (!more) list.innerHTML = r.items.length ? `<div class="grid">${html}</div>` : emptyState('🔍', 'Nichts gefunden', 'Versuche einen anderen Suchbegriff.');
        else list.querySelector('.grid').insertAdjacentHTML('beforeend', html);
        let moreBox = list.querySelector('.more');
        if (moreBox) moreBox.remove();
        if (next && r.items.length) {
          list.insertAdjacentHTML('beforeend', '<div class="more"><button class="btn">Mehr laden</button></div>');
          const b = list.querySelector('.more button');
          b.addEventListener('click', () => { b.disabled = true; b.textContent = 'Lädt …'; load(true); });
          observeMore(b);
        }
      } catch (err) {
        if (token !== routeToken) return;
        if (!more) { list.innerHTML = errorState(err); bindRetry(() => { list.innerHTML = skeletonGrid(); load(false); }); }
        else toast('Konnte nicht mehr laden');
      }
    }
    await load(false);
  }
  function observeMore(btn) {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting) && !btn.disabled) { io.disconnect(); btn.click(); }
    }, { rootMargin: '600px' });
    io.observe(btn);
  }

  async function pageSearch(q, filter, token) {
    filter = filter || 'all';
    const tabs = [['all', 'Alles'], ['videos', 'Videos'], ['channels', 'Kanäle'], ['music_songs', 'Musik']];
    setView(`
      <h1 class="page-title">„${esc(q)}“</h1>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" class="${k === filter ? 'active' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
      <div id="list">${skeletonGrid()}</div>`);
    view.querySelector('.tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      location.hash = `#/search?q=${encodeURIComponent(q)}&f=${b.dataset.f}`;
    });
    document.getElementById('searchInput').value = q;
    await loadSearchInto(q, filter, token);
  }

  async function pageWatch(id, token, startAt) {
    setView(`<div class="watch">
      <div><div id="playerHost"><div class="player skeleton"></div></div><div class="watch-info" id="info"><div class="skeleton sk-line" style="height:24px;width:70%;margin-top:18px"></div><div class="skeleton sk-line" style="width:40%"></div></div></div>
      <aside class="related" id="related">${Array.from({ length: 6 }, () => '<div class="card sk-card"><div class="thumb skeleton"></div></div>').join('')}</aside>
    </div>`, 'watch-mode');
    let d;
    try {
      // never wait longer than 10 s for the servers – then the official player takes over
      d = await Promise.race([Piped.streams(id), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung')), Piped.isNativeApp ? 20000 : 10000))]);
    } catch (err) {
      if (token !== routeToken) return;
      // YouTube's bot check for this device: its player would only show "sign in" → Strova's own notice instead
      if (err && err.bot && Piped.isNativeApp) { botNotice(id, token, err); return; }
      // Every source is blocked → play with YouTube's official embedded player instead.
      try {
        d = Object.assign(await Piped.oembed(id), knownVideo(id) || {});
        d.embedOnly = true;
      } catch (e2) {
        if (token !== routeToken) return;
        document.getElementById('playerHost').innerHTML = '';
        document.getElementById('info').innerHTML = errorState(err);
        document.getElementById('related').innerHTML = '';
        bindRetry(() => route());
        return;
      }
    }
    if (token !== routeToken) return;
    document.title = d.title + ' · Strova';
    Store.addHistory(d);

    const host = document.getElementById('playerHost');
    host.innerHTML = '';
    const pos = Store.settings().resume ? Store.position(id) : null;
    const start = startAt != null ? startAt : (pos ? pos.t : 0);
    // Series ("Name | Folge 3"): the next episode comes next, in order
    const ep = window.StrovaSeries ? StrovaSeries.parse(d.title) : null;
    const seriesSrc = Object.assign({ type: 'video' }, d, { id });
    const goNext = async (force) => {
      if (!force && !Store.settings().autoplayNext) return;
      if (ep) {
        let nv = null;
        try { nv = await StrovaSeries.find(seriesSrc, ep.n + 1); } catch (e) { nv = null; }
        if (token !== routeToken) return;
        if (nv) { toast(`▶ Folge ${ep.n + 1}: ${ep.base}`); location.hash = '#/watch/' + nv.id; return; }
      }
      const nextVideo = d.related[0];
      if (nextVideo) {
        toast('Als Nächstes: ' + nextVideo.title);
        location.hash = '#/watch/' + nextVideo.id;
      }
    };
    const startEmbed = (at) => {
      if (player) player.destroy();
      host.innerHTML = '';
      player = embedPlayer(host, id, at, goNext);
    };
    if (d.embedOnly) startEmbed(start);
    else player = StrovaPlayer.create(host, { data: d, startAt: start, autoplay: true, onEnded: goNext, onFatal: startEmbed });
    if (pos && startAt == null) toast('Weiter bei ' + fmt(pos.t));

    const subbed = Store.isSubbed(d.uploaderUrl);
    const saved = Store.isSaved(id);
    const current = Store.reactionOf(id);
    const info = document.getElementById('info');
    info.innerHTML = `
      <h1 class="watch-title">${esc(d.title)}</h1>
      ${ep ? `<div class="series-bar" id="seriesBar">
        <div class="series-head"><span class="series-badge">📺 Serie</span><b>${esc(ep.base)}</b><span class="sub">Folge ${ep.n}</span></div>
        <div class="series-nav">
          ${ep.n > 1 ? `<button class="btn" data-ep-go="${ep.n - 1}">◀ Folge ${ep.n - 1}</button>` : ''}
          <button class="btn primary" data-ep-go="${ep.n + 1}">Folge ${ep.n + 1} ▶</button>
          <button class="btn" data-ep-all>Alle Folgen</button>
        </div>
        <div class="series-list" hidden><div class="p-spinner"></div></div>
      </div>` : ''}
      <div class="watch-bar">
        <div class="uploader">
          ${d.uploaderAvatar ? `<a href="#/channel/${esc(d.uploaderUrl)}"><img class="avatar" src="${esc(d.uploaderAvatar)}" alt="" referrerpolicy="no-referrer"></a>` : `<span class="avatar avatar-letter">${esc((d.uploaderName || '?').trim().charAt(0).toUpperCase())}</span>`}
          <div>${d.uploaderUrl ? `<a href="#/channel/${esc(d.uploaderUrl)}"><b>${esc(d.uploaderName)}${d.verified ? ' ✓' : ''}</b></a>` : `<b>${esc(d.uploaderName)}</b>`}<span class="sub">${d.subscribers > 0 ? num(d.subscribers) + ' Abonnenten' : ''}</span></div>
          ${d.uploaderUrl ? `<button class="btn ${subbed ? '' : 'primary'}" id="subBtn">${subbed ? 'Abonniert ✓' : 'Abonnieren'}</button>` : ''}
        </div>
        <div class="actions">
          <div class="reactions" role="group" aria-label="Wie fühlt sich das Video an?">
            ${REACTIONS.map(r => `<button class="reaction ${current === r.e ? 'on' : ''}" data-e="${r.e}" title="${esc(r.name)}" aria-label="${esc(r.name)}" aria-pressed="${current === r.e}">${r.e}</button>`).join('')}
          </div>
          <button class="btn ${Store.isLiked(id) ? 'on' : ''}" id="likeBtn" aria-pressed="${Store.isLiked(id)}">${Store.isLiked(id) ? '❤️ Gefällt mir' : '🤍 Gefällt mir'}</button>
          <button class="btn" id="saveBtn">${saved ? '🔖 Gespeichert' : '🔖 Später'}</button>
          <button class="btn" id="shareBtn">↗ Teilen</button>
          ${d.uploaderUrl ? '<button class="btn" id="hideBtn" title="Videos dieses Kanals nicht mehr anzeigen">🚫 Kanal ausblenden</button>' : ''}
        </div>
      </div>
      <div class="desc" id="desc" ${d.embedOnly && !d.description ? 'hidden' : ''}><b>${d.views >= 0 ? num(d.views) + ' Aufrufe' : ''}${d.uploadDate ? ' · ' + new Date(d.uploadDate).toLocaleDateString('de-DE') : ''}${d.likes > 0 ? ' · 👍 ' + num(d.likes) : ''}</b>\n${sanitizeDesc(d.description)}</div>`;

    if (info.querySelector('#subBtn')) info.querySelector('#subBtn').addEventListener('click', (e) => {
      const on = Store.toggleSub({ id: d.uploaderUrl, name: d.uploaderName, avatar: d.uploaderAvatar });
      e.currentTarget.textContent = on ? 'Abonniert ✓' : 'Abonnieren';
      e.currentTarget.classList.toggle('primary', !on);
      toast(on ? `${d.uploaderName} abonniert` : 'Abo entfernt');
    });
    info.querySelector('#likeBtn').addEventListener('click', (e) => {
      const b = e.currentTarget, on = Store.toggleLike(d);
      b.textContent = on ? '❤️ Gefällt mir' : '🤍 Gefällt mir'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      if (on) { const r = b.getBoundingClientRect(); burst(r.left + 20, r.top + r.height / 2, '❤️'); }
      toast(on ? '❤️ Gefällt dir – unter Sammlung → Gefällt mir' : 'Like entfernt');
    });
    info.querySelector('#saveBtn').addEventListener('click', (e) => {
      const on = Store.toggleSaved(d);
      e.currentTarget.textContent = on ? '🔖 Gespeichert' : '🔖 Später';
      toast(on ? 'Für später gespeichert' : 'Aus „Später“ entfernt');
    });
    info.querySelector('#shareBtn').addEventListener('click', async () => {
      const url = 'https://alphamiro9.github.io/strova/app/#/watch/' + id; // opens in Strova
      try {
        if (navigator.share) await navigator.share({ title: d.title, url });
        else { await navigator.clipboard.writeText(url); toast('Link kopiert'); }
      } catch (e) { /* cancelled */ }
    });
    if (info.querySelector('#hideBtn')) info.querySelector('#hideBtn').addEventListener('click', () => {
      if (!confirm(`„${d.uploaderName}“ ausblenden? Videos dieses Kanals erscheinen dann nirgends mehr. Rückgängig in den Einstellungen.`)) return;
      Store.hideChannel({ id: d.uploaderUrl, name: d.uploaderName, avatar: d.uploaderAvatar });
      toast('Kanal ausgeblendet');
      history.length > 1 ? history.back() : (location.hash = '#/');
    });
    info.querySelector('.reactions').addEventListener('click', (e) => {
      const b = e.target.closest('.reaction'); if (!b) return;
      const val = Store.setReaction(d, b.dataset.e);
      info.querySelectorAll('.reaction').forEach(x => { const on = x.dataset.e === val; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      if (val) { const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, val); toast(`${val} ${REACTIONS.find(x => x.e === val).name}`); }
    });
    const desc = info.querySelector('#desc');
    desc.addEventListener('click', (e) => {
      const ts = e.target.closest('[data-t]');
      if (ts) { e.preventDefault(); player && player.seek(+ts.dataset.t); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (!e.target.closest('a')) desc.classList.add('open');
    });

    const sbar = document.getElementById('seriesBar');
    if (sbar && ep) {
      const list = sbar.querySelector('.series-list');
      const renderList = (eps) => {
        list.innerHTML = eps.length > 1
          ? `<div class="series-eps">${eps.map(e => `<a class="series-ep ${e.n === ep.n ? 'now' : ''} ${Store.history().some(h => h.id === e.video.id) && e.n !== ep.n ? 'seen' : ''}" href="#/watch/${esc(e.video.id)}" title="${esc(e.video.title)}">${e.n}</a>`).join('')}</div><p class="sub">${eps.length} Folgen gefunden – fehlende Folgen sucht „Folge ▶“ gezielt.</p>`
          : '<p class="sub">Keine weiteren Folgen gefunden.</p>';
      };
      sbar.addEventListener('click', async (e) => {
        const go = e.target.closest('[data-ep-go]');
        if (go) {
          const n = +go.dataset.epGo; const label = go.textContent;
          go.disabled = true; go.textContent = 'Suche …';
          let v = null; try { v = await StrovaSeries.find(seriesSrc, n); } catch (err) { v = null; }
          if (token !== routeToken) return;
          if (v) location.hash = '#/watch/' + v.id;
          else { go.disabled = false; go.textContent = label; toast(`Folge ${n} nicht gefunden`); }
          return;
        }
        if (e.target.closest('[data-ep-all]')) {
          list.hidden = !list.hidden;
          if (!list.hidden && !list.dataset.done) {
            list.dataset.done = '1';
            try { renderList(await StrovaSeries.episodes(seriesSrc)); } catch (err) { list.innerHTML = '<p class="sub">Folgen konnten nicht geladen werden.</p>'; }
          }
        }
      });
    }

    const showRelated = () => {
      document.getElementById('related').innerHTML = d.related.length
        ? `<h2 style="font-size:17px;margin:4px 0 4px">Als Nächstes</h2>` + d.related.map((v, i) => videoCard(v, i)).join('')
        : '';
    };
    showRelated();
    if (!d.related.length) { // no related list from the source (embed / YouTube.js) → find similar videos by title
      Piped.search(d.title, 'videos').then(r => {
        if (token !== routeToken) return;
        d.related = r.items.filter(v => v.type === 'video' && v.id !== id).slice(0, 15);
        showRelated();
      }).catch(() => {});
    }
  }

  /** Metadata we already know about a video from lists stored on this device. */
  function knownVideo(id) {
    const pools = [Store.history(), Store.saved(), Object.values(Store.reactions())];
    if (window.Music) pools.push(Music.Library.liked().map(t => ({ id: t.id, title: t.title, uploaderName: t.artist, uploaderUrl: t.artistId, thumbnail: t.cover, duration: t.duration })));
    for (const list of pools) { const v = list.find(x => x.id === id); if (v) { const o = {}; ['title', 'uploaderName', 'uploaderUrl', 'uploaderAvatar', 'thumbnail', 'duration'].forEach(k => { if (v[k]) o[k] = v[k]; }); return o; } }
    return null;
  }

  /** Official YouTube embed in Strova's player frame (fallback when every source is blocked). */
  /** YouTube is slowing this device down ("confirm you're not a bot"): wait, then try again by itself. */
  function botNotice(id, token, err) {
    const known = knownVideo(id);
    const host = document.getElementById('playerHost');
    const until = (err && err.retryAt) || (Date.now() + 3 * 60 * 1000);
    host.innerHTML = `<div class="player bot-wait">
      <div class="bot-wait-box">
        <div class="bot-wait-emo">🐢</div>
        <h2>YouTube bremst gerade</h2>
        <p>Von deinem Internetanschluss kamen kurz hintereinander viele Anfragen. YouTube lässt deshalb für ein paar Minuten keine Videos an Apps raus. Strova wartet und versucht es dann von selbst noch einmal.</p>
        <p class="bot-wait-count">Neuer Versuch in <b data-count>–</b></p>
        <div class="bot-wait-btns">
          <button class="btn primary" data-now>Jetzt erneut versuchen</button>
          <a class="btn" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${encodeURIComponent(id)}">Im Browser öffnen</a>
        </div>
      </div>
    </div>`;
    document.getElementById('info').innerHTML = known ? `<h1 class="watch-title">${esc(known.title)}</h1><p class="sub">${esc(known.uploaderName || '')}</p>` : '';
    document.getElementById('related').innerHTML = '';
    const count = host.querySelector('[data-count]');
    const again = () => { clearInterval(timer); if (token === routeToken) { if (window.StrovaLocal && StrovaLocal.retryNow) StrovaLocal.retryNow(id); route(); } };
    const tick = () => {
      if (token !== routeToken || !count.isConnected) { clearInterval(timer); return; }
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      count.textContent = fmt(s);
      if (!s) again();
    };
    const timer = setInterval(tick, 1000);
    tick();
    host.querySelector('[data-now]').addEventListener('click', again);
  }

  function embedPlayer(host, id, start, onEnded) {
    const wrap = document.createElement('div');
    wrap.className = 'player embed-wrap';
    host.appendChild(wrap);
    toast('Server blockiert – spiele über den YouTube-Player');
    const onMusic = () => yt.pause();
    const yt = StrovaYT.create(wrap, {
      id, start,
      onEnded: () => { Store.setPosition(id, 0, 0); onEnded(); },
      onState: (s) => { if (s === 1) window.dispatchEvent(new Event('strova:video-play')); },
      onError: (msg) => {
        const e = document.createElement('div');
        e.className = 'p-error';
        e.innerHTML = `<div><b>Video nicht abspielbar</b><span></span><br><br><a class="btn primary" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${encodeURIComponent(id)}">Auf YouTube öffnen</a></div>`;
        e.querySelector('span').textContent = msg;
        wrap.appendChild(e);
      },
    });
    window.addEventListener('strova:music-play', onMusic);
    const timer = setInterval(() => { if (yt.ready && yt.playing()) Store.setPosition(id, yt.time(), yt.duration()); }, 5000);
    return {
      seek(t) { yt.seek(t); yt.play(); },
      destroy() {
        clearInterval(timer);
        window.removeEventListener('strova:music-play', onMusic);
        if (yt.ready) Store.setPosition(id, yt.time(), yt.duration());
        yt.destroy();
        wrap.remove();
      },
    };
  }

  /** Piped descriptions are HTML – keep text, links and timestamps only. */
  function sanitizeDesc(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n');
    const out = [];
    (function walk(node) {
      node.childNodes.forEach(n => {
        if (n.nodeType === 3) out.push(esc(n.textContent));
        else if (n.nodeName === 'A') {
          const href = n.getAttribute('href') || '';
          const text = n.textContent;
          const t = /[?&]t=(\d+)/.exec(href);
          const v = /[?&]v=([\w-]{11})/.exec(href) || /youtu\.be\/([\w-]{11})/.exec(href);
          if (t && /^\d+:\d+/.test(text)) out.push(`<a href="#" data-t="${t[1]}">${esc(text)}</a>`);
          else if (v) out.push(`<a href="#/watch/${v[1]}">${esc(text)}</a>`);
          else if (/^https?:/i.test(href)) out.push(`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`);
          else out.push(esc(text));
        } else walk(n);
      });
    })(tmp);
    return out.join('');
  }

  async function pageChannel(id, token) {
    setView(`<div id="ch"><div class="channel-head"><div class="banner skeleton"></div></div>${skeletonGrid(8)}</div>`);
    try {
      const c = await Piped.channel(id);
      if (token !== routeToken) return;
      document.title = c.name + ' · Strova';
      const on = Store.isSubbed(c.id);
      document.getElementById('ch').innerHTML = `
        <div class="channel-head">${c.banner ? `<img class="banner" src="${esc(c.banner)}" alt="" referrerpolicy="no-referrer">` : '<div class="banner"></div>'}</div>
        <div class="channel-info">
          <img src="${esc(c.avatar)}" alt="" referrerpolicy="no-referrer">
          <div class="grow"><h1 class="page-title" style="margin:0">${esc(c.name)}${c.verified ? ' ✓' : ''}</h1><div class="sub">${c.subscribers > 0 ? num(c.subscribers) + ' Abonnenten' : ''}</div></div>
          <button class="btn ${on ? '' : 'primary'}" id="subBtn">${on ? 'Abonniert ✓' : 'Abonnieren'}</button>
          <button class="btn" id="hideCh">${Store.isHidden(c.id) ? '👁 Wieder zeigen' : '🚫 Ausblenden'}</button>
        </div>
        <div class="grid" id="chGrid">${grid(c.videos)}</div>
        ${c.nextpage ? '<div class="more"><button class="btn" id="chMore">Mehr laden</button></div>' : ''}`;
      document.getElementById('subBtn').addEventListener('click', (e) => {
        const now = Store.toggleSub({ id: c.id, name: c.name, avatar: c.avatar });
        e.currentTarget.textContent = now ? 'Abonniert ✓' : 'Abonnieren';
        e.currentTarget.classList.toggle('primary', !now);
        toast(now ? `${c.name} abonniert` : 'Abo entfernt');
      });
      document.getElementById('hideCh').addEventListener('click', (e) => {
        if (Store.isHidden(c.id)) { Store.unhideChannel(c.id); e.currentTarget.textContent = '🚫 Ausblenden'; toast('Kanal wird wieder angezeigt'); }
        else { Store.hideChannel({ id: c.id, name: c.name, avatar: c.avatar }); e.currentTarget.textContent = '👁 Wieder zeigen'; toast('Kanal ausgeblendet'); }
      });
      let next = c.nextpage, offset = c.videos.length;
      const moreBtn = document.getElementById('chMore');
      if (moreBtn) {
        moreBtn.addEventListener('click', async () => {
          moreBtn.disabled = true; moreBtn.textContent = 'Lädt …';
          try {
            const r = await Piped.channel(c.id, next);
            next = r.nextpage;
            document.getElementById('chGrid').insertAdjacentHTML('beforeend', grid(r.videos, offset));
            offset += r.videos.length;
            if (!next || !r.videos.length) moreBtn.parentElement.remove();
            else { moreBtn.disabled = false; moreBtn.textContent = 'Mehr laden'; observeMore(moreBtn); }
          } catch (e) { moreBtn.disabled = false; moreBtn.textContent = 'Mehr laden'; toast('Konnte nicht mehr laden'); }
        });
        observeMore(moreBtn);
      }
    } catch (err) {
      if (token !== routeToken) return;
      document.getElementById('ch').innerHTML = errorState(err);
      bindRetry(() => route());
    }
  }

  async function pageFeed(token) {
    const subs = Store.subs();
    if (!subs.length) {
      setView(`<h1 class="page-title">Abos</h1>` + emptyState('📺', 'Noch keine Abos', 'Abonniere Kanäle – ganz ohne Konto – oder hol dir deine Abos von YouTube.', '<button class="btn primary" data-bk="import">📥 YouTube-Abos importieren</button> <a class="btn" href="#/">Entdecken</a>'));
      return;
    }
    setView(`
      <div class="page-head-row"><h1 class="page-title">Abos <small class="sub">${subs.length}</small></h1><button class="btn" data-bk="import">📥 Von YouTube importieren</button></div>
      ${window.StrovaBackup ? StrovaBackup.reminderHtml() : ''}
      <div class="chips">${subs.map(s => `<a class="chip" href="#/channel/${esc(s.id)}" style="display:flex;align-items:center;gap:8px;padding:5px 14px 5px 5px">${s.avatar ? `<img src="${esc(s.avatar)}" alt="" style="width:26px;height:26px;border-radius:50%" referrerpolicy="no-referrer">` : `<span class="avatar-letter" style="width:26px;height:26px;font-size:13px">${esc((s.name || '?').trim().charAt(0).toUpperCase())}</span>`}${esc(s.name || s.id)}</a>`).join('')}</div>
      <div class="section"><h2>Neueste Videos</h2></div>
      <div id="list">${skeletonGrid()}</div>`);
    try {
      const items = await Piped.feed(subs.map(s => s.id));
      if (token !== routeToken) return;
      document.getElementById('list').innerHTML = items.length ? `<div class="grid">${grid(items.slice(0, 120))}</div>` : emptyState('🌱', 'Noch nichts Neues', 'Deine Kanäle haben keine neuen Videos.');
    } catch (err) {
      if (token !== routeToken) return;
      document.getElementById('list').innerHTML = errorState(err);
      bindRetry(() => route());
    }
  }

  /** Hidden test page (#/diag): checks the FreeTube way (YouTube.js) right inside this app. */
  async function pageDiag() {
    setView(`<h1 class="page-title">Wiedergabe-Test</h1><pre id="diag" class="panel" style="white-space:pre-wrap;font-size:13px;max-width:900px">Teste …</pre>`);
    const out = document.getElementById('diag');
    const log = (t) => { out.textContent += String.fromCharCode(10) + t; };
    out.textContent = `Strova ${window.STROVA_VERSION} · ${window.__TAURI__ ? 'Desktop-App' : (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) ? 'Android-App' : 'Browser'} · Quelle: ${Piped.backend()} · App: ${Piped.isNativeApp}`;
    if (!window.StrovaLocal) { log('YouTube.js (Lokal) nicht verfügbar'); return; }
    window.__diagErrs = [];
    window.addEventListener('error', (e) => window.__diagErrs.push(e.message));
    window.addEventListener('unhandledrejection', (e) => window.__diagErrs.push('Promise: ' + (e.reason && e.reason.message || e.reason)));
    const ce = console.error; console.error = (...x) => { window.__diagErrs.push(x.map(String).join(' ').slice(0, 200)); ce.apply(console, x); };
    for (const id of ['dQw4w9WgXcQ', 'x1js8c-njcw', 'kJQP7kiw5Fk']) {
      const t0 = performance.now();
      try {
        const d = await StrovaLocal.streams(id);
        const v = (d.videoStreams || []).find(x => x.videoOnly && x.init && /avc1/.test(x.codec));
        let seg = '–';
        if (v) {
          const f = window.__TAURI__ && window.__TAURI__.http ? window.__TAURI__.http.fetch : fetch;
          const r = await f(v.url + '&range=0-' + v.init[1], window.__TAURI__ ? { method: 'GET', headers: { Origin: '' } } : {});
          seg = r.status + ' (' + (await r.arrayBuffer()).byteLength + ' Bytes)';
        }
        log(`✅ ${id}: ${Math.round(performance.now() - t0)} ms · ${d.videoStreams.length} Video / ${d.audioStreams.length} Audio · Videodaten: ${seg} · „${d.title.slice(0, 40)}“`);
      } catch (e) { log(`❌ ${id}: ${(e && e.message || e).toString().slice(0, 160)}`); }
    }
    // real playback in Strova's own player (muted), like on the watch page
    try {
      const d = await StrovaLocal.streams('dQw4w9WgXcQ');
      const host = document.createElement('div'); host.style.cssText = 'width:480px;margin-top:12px';
      document.getElementById('view').appendChild(host);
      const pl = StrovaPlayer.create(host, { data: d, startAt: 0, autoplay: true });
      pl.video.muted = true; pl.video.play().catch(() => {});
      await new Promise(r => setTimeout(r, 9000));
      log(`▶ Eigener Player: Zeit ${pl.video.currentTime.toFixed(1)} s · ${pl.video.paused ? 'pausiert' : 'spielt'} · Bild ${pl.video.videoWidth}×${pl.video.videoHeight} · YouTube-Player: ${document.querySelector('#view .yt-embed') ? 'JA' : 'nein'}`);
      const v = pl.video, b = []; for (let k = 0; k < v.buffered.length; k++) b.push(v.buffered.start(k).toFixed(1) + '-' + v.buffered.end(k).toFixed(1));
      log(`   Details: readyState ${v.readyState} · network ${v.networkState} · Fehler ${v.error ? v.error.code + ' ' + v.error.message : 'keiner'} · gepuffert [${b.join(', ')}] · src ${String(v.currentSrc || v.src).slice(0, 30)} · Meldung im Player: ${(host.querySelector('.p-error') || {}).innerText || 'keine'}`);
      log('   Konsole: ' + (window.__diagErrs || []).join(' | '));
      pl.destroy(); host.remove();
    } catch (e) { log('❌ Abspielen: ' + (e && e.message || e)); }
    // music: the real music player (like tapping a song)
    try {
      Music.play([{ id: 'x1js8c-njcw', title: 'Last Christmas', uploaderName: 'Wham!', thumbnail: 'https://i.ytimg.com/vi/x1js8c-njcw/hqdefault.jpg', duration: 280 }]);
      await new Promise(r => setTimeout(r, 12000));
      log(`🎵 Musik-Player: Zeit ${Music.time().toFixed(1)} s · ${Music.isPlaying() ? 'spielt' : 'spielt NICHT'} · Weg: ${Music.engine() === 'yt' ? 'YouTube-Player' : 'eigener Audio-Player'}`);
      Music.toggle();
    } catch (e) { log('❌ Musik: ' + (e && e.message || e)); }
    log('Fertig.');
    if (window.__TAURI__ && window.__TAURI__.core) { try { log('Gespeichert: ' + await window.__TAURI__.core.invoke('diag_write', { text: out.textContent })); } catch (e) { /* only in the app */ } }
  }

  function pageAbout() {
    document.title = 'Über uns · Strova';
    setView(`<div class="about">
      <div class="about-hero"><img src="icons/icon.svg" alt="" width="72" height="72"><div><h1 class="page-title">Über uns</h1><p class="sub">Strova ${esc(window.STROVA_VERSION || '')}</p></div></div>
      <p class="about-lead">Strova ist ein unabhängiges Projekt aus Deutschland. Wir wollten einen Player, der schön ist, Spaß macht und deine Daten in Ruhe lässt: <b>kein Konto, keine Werbung, kein Tracking.</b></p>
      <div class="about-grid">
        <div class="panel"><h3>🔒 Deine Daten bleiben bei dir</h3><p>Abos, Likes, Verlauf, Playlists und Soaps liegen nur auf deinem Gerät. Es gibt keinen Strova-Server, der etwas sammelt, und keine Analyse-Tools. In den Apps sichert Strova alles automatisch als Datei in deinen Dokumenten.</p></div>
        <div class="panel"><h3>🌐 Welche Dienste Strova anfragt</h3><p>Videos kommen direkt von YouTube (in den Apps) oder über freie Piped-/Invidious-Server, Überspring-Abschnitte von SponsorBlock, TikTok-Clips über tikwm.com, Updates von GitHub. Übertragen wird nur, was für das jeweilige Video nötig ist – nie deine Abos oder dein Verlauf.</p></div>
        <div class="panel"><h3>💜 Kostenlos & Open Source</h3><p>Strova kostet nichts und ist quelloffen unter der GNU GPL 3.0 – jeder darf es nutzen, ändern und weitergeben, solange es dabei offen bleibt.</p></div>
        <div class="panel"><h3>✉️ Kontakt & Feedback</h3><p>Fehler gefunden oder eine Idee? Schreib uns auf <a href="https://github.com/AlphaMiro9/strova/issues" target="_blank" rel="noopener">GitHub</a>. Website: <a href="https://alphamiro9.github.io/strova/" target="_blank" rel="noopener">alphamiro9.github.io/strova</a></p></div>
      </div>
      <p class="sub about-legal">Strova ist nicht mit YouTube, Google, TikTok oder Spotify verbunden. Alle Videos, Bilder und Musik gehören ihren Urhebern.</p>
    </div>`);
  }

  function pageLibrary(tab, sub) {
    tab = tab || 'history';
    const tabs = [['history', '🕘 Verlauf'], ['likes', '❤️ Gefällt mir'], ['saved', '🔖 Später'], ['reactions', '💫 Reaktionen'], ['subs', '📺 Abos']];
    let body = '';
    if (tab === 'history') {
      const h = Store.history();
      body = h.length ? `<div class="section"><span class="sub">${h.length} Videos</span><button class="btn danger" id="clearHist">Verlauf löschen</button></div><div class="grid">${grid(h)}</div>`
        : emptyState('🕘', 'Verlauf ist leer', Store.settings().saveHistory ? 'Videos, die du schaust, erscheinen hier.' : 'Der Verlauf ist in den Einstellungen ausgeschaltet.');
    } else if (tab === 'likes') {
      const l = Store.likes().filter(x => !x.soap && !String(x.id).startsWith('tt:'));
      const eps = Store.likes().filter(x => x.soap).length;
      body = (eps ? `<p class="sub" style="margin-bottom:12px">Dazu ${eps} gelikte Soap-${eps === 1 ? 'Folge' : 'Folgen'} – <a href="#/drama/liked">im Drama-Reiter</a>.</p>` : '') +
        (l.length ? `<div class="grid">${grid(l)}</div>` : emptyState('🤍', 'Noch nichts geliked', 'Tippe unter einem Video oder im Drama-Feed auf „Gefällt mir“.'));
    } else if (tab === 'saved') {
      const s = Store.saved();
      body = s.length ? `<div class="grid">${grid(s)}</div>` : emptyState('🔖', 'Nichts gespeichert', 'Tippe unter einem Video auf „Später“.');
    } else if (tab === 'reactions') {
      const all = Object.values(Store.reactions()).sort((a, b) => b.at - a.at);
      const filter = sub ? decodeURIComponent(sub) : '';
      const list = filter ? all.filter(r => r.emoji === filter) : all;
      body = `<div class="chips"><a class="chip ${!filter ? 'active' : ''}" href="#/library/reactions">Alle · ${all.length}</a>${REACTIONS.map(r => `<a class="chip ${filter === r.e ? 'active' : ''}" href="#/library/reactions/${encodeURIComponent(r.e)}">${r.e} ${esc(r.name)} · ${all.filter(x => x.emoji === r.e).length}</a>`).join('')}</div>`
        + (list.length ? `<div class="grid" style="margin-top:14px">${grid(list)}</div>` : emptyState('💫', 'Keine Reaktionen', 'Reagiere unter Videos mit einem Emoji.'));
    } else if (tab === 'subs') {
      const s = Store.subs();
      body = s.length ? `<div class="grid">${s.map((c, i) => channelCard({ id: c.id, name: c.name, avatar: c.avatar }, i)).join('')}</div>` : emptyState('📺', 'Keine Abos', 'Abonnierte Kanäle erscheinen hier.');
    }
    setView(`<h1 class="page-title">Sammlung</h1>
      <div class="tabs">${tabs.map(([k, l]) => `<button class="${k === tab ? 'active' : ''}" data-t="${k}">${l}</button>`).join('')}</div>${body}`);
    view.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) location.hash = '#/library/' + b.dataset.t; });
    const ch = document.getElementById('clearHist');
    if (ch) ch.addEventListener('click', () => { if (confirm('Verlauf und Wiedergabepositionen löschen?')) { Store.clearHistory(); pageLibrary('history'); toast('Verlauf gelöscht'); } });
  }

  // ───────── Music ─────────
  // Several queries per genre: one search page only gives ~20 hits, and after removing mixes and
  // shorts just a handful of real songs were left. Now 4 queries × 2 pages + "Mehr laden".
  const GENRES = [
    { name: 'Charts', q: ['top hits 2026 charts', 'charts deutschland 2026', 'neue songs 2026', 'viral hits 2026'], mix: 'charts mix', bg: 'linear-gradient(135deg,#8b5cf6,#ec4899)', emo: '🏆' },
    { name: 'Deutschrap', q: ['deutschrap neu', 'deutschrap hits 2026', 'deutschrap klassiker', 'deutscher rap song'], mix: 'deutschrap mix', bg: 'linear-gradient(135deg,#111827,#ef4444)', emo: '🎤' },
    { name: 'Pop', q: ['pop hits', 'pop songs 2026', 'pop hits 2010er', 'deutsch pop songs'], mix: 'pop hits mix', bg: 'linear-gradient(135deg,#f472b6,#fb923c)', emo: '✨' },
    { name: 'Chill', q: ['chill lofi beats', 'chill songs', 'lofi hip hop song', 'chill rnb songs', 'acoustic chill songs'], mix: 'lofi chill mix', bg: 'linear-gradient(135deg,#0ea5e9,#6366f1)', emo: '🌙' },
    { name: 'Party', q: ['party hits remix', 'party songs', 'club hits', 'partyschlager hits'], mix: 'party mix', bg: 'linear-gradient(135deg,#f59e0b,#ef4444)', emo: '🎉' },
    { name: 'Workout', q: ['workout gym music', 'gym motivation songs', 'phonk gym song', 'running songs'], mix: 'workout gym mix', bg: 'linear-gradient(135deg,#22c55e,#0ea5e9)', emo: '💪' },
    { name: 'Rock', q: ['rock classics', 'rock hits', 'alternative rock songs', 'deutschrock songs'], mix: 'rock classics mix', bg: 'linear-gradient(135deg,#475569,#dc2626)', emo: '🎸' },
    { name: 'Electronic', q: ['edm electronic hits', 'techno songs', 'house music hits', 'drum and bass songs'], mix: 'edm techno mix', bg: 'linear-gradient(135deg,#06b6d4,#a855f7)', emo: '🎧' },
    { name: 'Fokus', q: ['lofi study song', 'piano instrumental song', 'ambient instrumental track', 'focus music instrumental'], mix: 'study focus music', bg: 'linear-gradient(135deg,#14b8a6,#3b82f6)', emo: '🧠' },
    { name: 'Gefühle', q: ['sad songs emotional', 'traurige lieder deutsch', 'emotional piano songs', 'heartbreak songs'], mix: 'sad songs mix', bg: 'linear-gradient(135deg,#6366f1,#ec4899)', emo: '🥹' },
    { name: 'Schlaf', q: ['sleep music song', 'calm piano song', 'relaxing ambient song'], mix: 'sleep music', bg: 'linear-gradient(135deg,#1e293b,#6366f1)', emo: '😴' },
  ];
  // long mixes, albums, sleep music: from 20 minutes up to 12 hours (6-hour mixes included)
  const MIX_LEN = ['1 hour', '3 hours', '6 hours', '10 hours'];
  const isMix = (x) => x.type === 'video' && !x.live && x.duration >= 1200 && x.duration <= 12 * 3600;
  const musicLists = {}; // listKey -> tracks, used by click handlers
  // real songs, not hour-long mixes or shorts
  const isSong = (x) => x.type === 'video' && !x.live && !x.isShort && x.duration >= 60 && x.duration <= 600;
  /**
   * Collects tracks from several searches with paging. next() returns only the new tracks;
   * each query remembers its own next page, so "Mehr laden" keeps finding fresh songs.
   */
  function trackSource(queries, filter, keep) {
    const state = queries.map(q => ({ q, page: null, done: false }));
    const seen = new Set();
    return {
      get done() { return state.every(s => s.done); },
      async next(pages = 1) {
        const out = []; let firstErr = null, okAny = false;
        for (let p = 0; p < pages; p++) {
          const live = state.filter(s => !s.done); if (!live.length) break;
          const res = await Promise.allSettled(live.map(s => Piped.search(s.q, filter, s.page || undefined)));
          res.forEach((r, i) => {
            const s = live[i];
            if (r.status !== 'fulfilled') { firstErr = firstErr || r.reason; s.done = true; return; }
            okAny = true;
            s.page = r.value.nextpage; if (!s.page || !r.value.items.length) s.done = true;
            r.value.items.forEach(x => { if (keep(x) && !seen.has(x.id)) { seen.add(x.id); out.push(x); } });
          });
        }
        if (!okAny && firstErr) throw firstErr;
        return out;
      },
    };
  }

  function trackRow(t, i, listKey, opts = {}) {
    const cur = Music.current();
    return `<li class="trow ${cur && cur.id === t.id ? 'playing' : ''}" data-track-id="${esc(t.id)}" data-list="${listKey}" data-i="${i}" style="animation-delay:${Math.min(i, 20) * 25}ms">
      <span class="tnum">${i + 1}</span>
      <span class="tcover"><img src="${esc(t.thumbnail || t.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="tplay">${Music.ICON.play}</span><span class="tnow"><span class="eq"><i></i><i></i><i></i></span></span></span>
      <span class="tmeta"><b>${esc(t.title)}</b><small>${esc((t.uploaderName || t.artist || '').replace(/ - Topic$/, ''))}</small></span>
      <span class="tdur">${t.duration > 0 ? fmt(t.duration) : ''}</span>
      <span class="tact">
        <button class="m-icon small t-like ${Music.Library.isLiked(t.id) ? 'on' : ''}" aria-label="Lieblingssong">${Music.ICON.heart}</button>
        <button class="m-icon small t-more" aria-label="Mehr Optionen">⋯</button>
        ${opts.removable ? `<button class="m-icon small t-rm" aria-label="Aus Playlist entfernen">✕</button>` : ''}
      </span>
    </li>`;
  }
  function trackList(tracks, listKey, opts) {
    musicLists[listKey] = tracks;
    return `<ol class="tracks">${tracks.map((t, i) => trackRow(t, i, listKey, opts)).join('')}</ol>`;
  }
  function trackMenu(btn, t) {
    document.querySelectorAll('.tmenu').forEach(m => m.remove());
    const m = document.createElement('div');
    m.className = 'tmenu';
    m.innerHTML = `<button data-a="next">▶︎ Als Nächstes spielen</button><button data-a="queue">☰ Zur Warteschlange</button><button data-a="pl">＋ Zur Playlist</button><button data-a="video">🎬 Musikvideo ansehen</button>${t.uploaderUrl || t.artistId ? '<button data-a="artist">👤 Zum Künstler</button>' : ''}`;
    document.body.appendChild(m);
    const r = btn.getBoundingClientRect();
    m.style.top = Math.min(window.innerHeight - m.offsetHeight - 10, r.bottom + 4) + 'px';
    m.style.left = Math.max(10, r.right - m.offsetWidth) + 'px';
    const close = () => { m.remove(); document.removeEventListener('pointerdown', outside, true); };
    const outside = (e) => { if (!m.contains(e.target)) close(); };
    setTimeout(() => document.addEventListener('pointerdown', outside, true));
    m.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'next') Music.playNext(t);
      if (a.dataset.a === 'queue') Music.addToQueue(t);
      if (a.dataset.a === 'pl') Music.pickPlaylist(t);
      if (a.dataset.a === 'video') location.hash = '#/watch/' + t.id;
      if (a.dataset.a === 'artist') location.hash = '#/channel/' + (t.uploaderUrl || t.artistId);
      close();
    });
  }
  // one delegated handler for every track list on any page
  view.addEventListener('click', (e) => {
    const row = e.target.closest('.trow'); if (!row) return;
    const list = musicLists[row.dataset.list] || [];
    const i = +row.dataset.i, t = list[i]; if (!t) return;
    if (e.target.closest('.t-like')) {
      const on = Music.Library.toggleLike(t);
      e.target.closest('.t-like').classList.toggle('on', on);
      toast(on ? '❤️ Zu Lieblingssongs hinzugefügt' : 'Aus Lieblingssongs entfernt');
      return;
    }
    if (e.target.closest('.t-more')) { trackMenu(e.target.closest('.t-more'), t); return; }
    if (e.target.closest('.t-rm')) {
      Music.Library.removeFromPlaylist(row.dataset.list.replace('pl:', ''), t.id);
      route(); return;
    }
    const cur = Music.current();
    if (cur && cur.id === t.id) Music.toggle(); else Music.play(list, i);
  });
  window.addEventListener('strova:music-lib', () => {
    document.querySelectorAll('.trow').forEach(r => {
      const b = r.querySelector('.t-like'); if (b) b.classList.toggle('on', Music.Library.isLiked(r.dataset.trackId));
    });
  });

  function musicTabs(active) {
    const tabs = [['', '✨ Entdecken'], ['liked', '❤️ Lieblingssongs'], ['playlists', '🎵 Playlists'], ['recent', '🕘 Zuletzt']];
    return `<div class="tabs">${tabs.map(([k, l]) => `<button class="${k === active ? 'active' : ''}" data-mt="${k}">${l}</button>`).join('')}</div>`;
  }
  function bindMusicTabs() {
    const t = view.querySelector('.tabs');
    if (t) t.addEventListener('click', (e) => { const b = e.target.closest('[data-mt]'); if (b) location.hash = '#/music' + (b.dataset.mt ? '/' + b.dataset.mt : ''); });
    const f = view.querySelector('.msearch');
    if (f) f.addEventListener('submit', (e) => { e.preventDefault(); const q = f.querySelector('input').value.trim(); if (q) location.hash = '#/music/search?q=' + encodeURIComponent(q); });
  }
  const musicHead = (active, q) => `
    <div class="mhero">
      <div><h1 class="page-title">Musik</h1><p class="page-sub" style="margin:0">Songs, Künstler und Playlists – werbefrei und ohne Konto.</p></div>
      <form class="msearch" role="search"><input type="search" placeholder="Song oder Künstler suchen" value="${esc(q || '')}" enterkeyhint="search" aria-label="Musik suchen"><button class="btn primary">Suchen</button></form>
    </div>${musicTabs(active)}`;

  async function pageMusic(sub, arg, params, token) {
    if (sub === 'search') return pageMusicSearch(params.get('q') || '', token);
    if (sub === 'liked') {
      const liked = Music.Library.liked();
      setView(musicHead('liked') + `
        <div class="plhead"><div class="pl-cover big liked">❤️</div><div><small>Playlist</small><h2>Lieblingssongs</h2><span class="sub">${liked.length} Songs</span>
        ${liked.length ? `<div class="plbtns"><button class="btn primary" id="playAll">${Music.ICON.play} Abspielen</button><button class="btn" id="shuf">${Music.ICON.shuffle} Zufällig</button></div>` : ''}</div></div>
        ${liked.length ? trackList(liked, 'liked') : emptyState('❤️', 'Noch keine Lieblingssongs', 'Tippe bei einem Song auf das Herz.')}`);
      bindMusicTabs(); bindPlayAll(liked);
      return;
    }
    if (sub === 'recent') {
      const rec = Music.Library.recent();
      setView(musicHead('recent') + (rec.length ? trackList(rec, 'recent') : emptyState('🕘', 'Noch nichts gehört', 'Gehörte Songs erscheinen hier.')));
      bindMusicTabs(); return;
    }
    if (sub === 'playlists') {
      const lists = Music.Library.playlists();
      setView(musicHead('playlists') + `
        <div class="section"><h2>Deine Playlists</h2><button class="btn primary" id="newPl">${Music.ICON.plus} Neue Playlist</button></div>
        ${lists.length ? `<div class="plgrid">${lists.map((p, i) => plCard(p, i)).join('')}</div>` : emptyState('🎵', 'Noch keine Playlists', 'Erstelle eine Playlist und füge Songs über „⋯“ hinzu.')}`);
      bindMusicTabs();
      document.getElementById('newPl').addEventListener('click', () => {
        const name = prompt('Name der Playlist'); if (!name || !name.trim()) return;
        const p = Music.Library.createPlaylist(name); location.hash = '#/music/playlist/' + p.id;
      });
      return;
    }
    if (sub === 'playlist') {
      const p = Music.Library.playlist(arg);
      if (!p) { location.hash = '#/music/playlists'; return; }
      setView(musicHead('playlists') + `
        <div class="plhead">${plCover(p, 'big')}<div><small>Playlist</small><h2>${esc(p.name)}</h2><span class="sub">${p.tracks.length} Songs · ${fmt(p.tracks.reduce((s, t) => s + (t.duration || 0), 0))}</span>
        <div class="plbtns">${p.tracks.length ? `<button class="btn primary" id="playAll">${Music.ICON.play} Abspielen</button><button class="btn" id="shuf">${Music.ICON.shuffle} Zufällig</button>` : ''}<button class="btn danger" id="delPl">Löschen</button></div></div></div>
        ${p.tracks.length ? trackList(p.tracks, 'pl:' + p.id, { removable: true }) : emptyState('🎶', 'Leere Playlist', 'Füge Songs über „⋯ → Zur Playlist“ hinzu.')}`);
      bindMusicTabs(); bindPlayAll(p.tracks);
      document.getElementById('delPl').addEventListener('click', () => {
        if (confirm(`Playlist „${p.name}“ löschen?`)) { Music.Library.deletePlaylist(p.id); location.hash = '#/music/playlists'; toast('Playlist gelöscht'); }
      });
      return;
    }

    // Discover
    const liked = Music.Library.liked(), lists = Music.Library.playlists(), rec = Music.Library.recent();
    const hour = new Date().getHours();
    const pick = hour < 10 ? GENRES[3] : hour < 17 ? GENRES[8] : hour < 22 ? GENRES[0] : GENRES[3];
    setView(musicHead('') + `
      <div class="quick">
        <a class="quick-item" href="#/music/liked"><span class="pl-cover liked">❤️</span><b>Lieblingssongs</b><small>${liked.length}</small></a>
        ${lists.slice(0, 3).map(p => `<a class="quick-item" href="#/music/playlist/${p.id}">${plCover(p)}<b>${esc(p.name)}</b><small>${p.tracks.length}</small></a>`).join('')}
        ${rec.slice(0, Math.max(0, 5 - lists.slice(0, 3).length)).map((t, i) => `<button class="quick-item" data-recent="${i}"><span class="pl-cover"><img src="${esc(t.cover)}" alt="" referrerpolicy="no-referrer"></span><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></button>`).join('')}
      </div>
      <div class="section"><h2>Genres & Stimmungen</h2></div>
      <div class="genres">${GENRES.map((g, i) => `<button class="genre" data-g="${i}" style="background:${g.bg};animation-delay:${i * 35}ms"><b>${g.name}</b><span>${g.emo}</span></button>`).join('')}</div>
      <div class="section"><h2 id="pickTitle">${pick.emo} Für dich: ${pick.name}</h2><button class="btn" id="pickPlay">${Music.ICON.play} Alle abspielen</button></div>
      <div class="seg mmode" role="tablist" aria-label="Art"><button class="active" data-mode="songs" role="tab">🎵 Songs</button><button data-mode="mix" role="tab">⏱ Lange Mixes (1–10 h)</button></div>
      <div id="pickList">${trackSkeleton()}</div>
      <div class="more" id="pickMoreBox" hidden><button class="btn" id="pickMore">Mehr laden</button></div>`);
    bindMusicTabs();
    view.querySelectorAll('[data-recent]').forEach(b => b.addEventListener('click', () => Music.play(rec, +b.dataset.recent)));
    let currentList = [], genre = pick, mode = 'songs', src = null, loadSeq = 0;
    const moreBox = document.getElementById('pickMoreBox'), moreBtn = document.getElementById('pickMore');
    function makeSource(g) {
      const qs = Array.isArray(g.q) ? g.q : [g.q];
      if (mode === 'mix') return trackSource(MIX_LEN.map(l => `${g.mix || qs[0]} ${l}`), 'videos', isMix);
      return trackSource(qs, 'music_songs', isSong);
    }
    async function loadGenre(g) {
      genre = g; const seq = ++loadSeq;
      document.getElementById('pickTitle').textContent = `${g.emo} ${g.name}${mode === 'mix' ? ' – lange Mixes' : ''}`;
      document.getElementById('pickList').innerHTML = trackSkeleton();
      moreBox.hidden = true;
      src = makeSource(g);
      try {
        currentList = await src.next(2); // 2 pages per query → usually 60–120 songs
        if (token !== routeToken || seq !== loadSeq) return;
        document.getElementById('pickList').innerHTML = currentList.length ? trackList(currentList, 'genre') : emptyState('🔇', mode === 'mix' ? 'Keine Mixes' : 'Keine Songs', 'Diese Instanz liefert gerade keine Musik.');
        moreBox.hidden = src.done || !currentList.length;
      } catch (err) {
        if (token !== routeToken || seq !== loadSeq) return;
        document.getElementById('pickList').innerHTML = errorState(err);
        bindRetry(() => loadGenre(g));
      }
    }
    moreBtn.addEventListener('click', async () => {
      if (!src) return; const seq = loadSeq;
      moreBtn.disabled = true; moreBtn.textContent = 'Lädt …';
      try {
        const add = await src.next(1);
        if (token !== routeToken || seq !== loadSeq) return;
        const from = currentList.length;
        currentList.push(...add); musicLists.genre = currentList;
        const ol = document.querySelector('#pickList ol.tracks');
        if (ol) ol.insertAdjacentHTML('beforeend', add.map((t, i) => trackRow(t, from + i, 'genre')).join(''));
        if (!add.length) toast('Keine weiteren Songs gefunden');
        moreBox.hidden = src.done;
      } catch (e) { toast('Konnte nicht mehr laden'); }
      moreBtn.disabled = false; moreBtn.textContent = 'Mehr laden';
    });
    view.querySelector('.mmode').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]'); if (!b || b.dataset.mode === mode) return;
      mode = b.dataset.mode;
      view.querySelectorAll('.mmode button').forEach(x => x.classList.toggle('active', x === b));
      loadGenre(genre);
    });
    view.querySelector('.genres').addEventListener('click', (e) => {
      const b = e.target.closest('[data-g]'); if (!b) return;
      view.querySelectorAll('.genre').forEach(x => x.classList.toggle('active', x === b));
      loadGenre(GENRES[+b.dataset.g]);
      document.getElementById('pickTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('pickPlay').addEventListener('click', () => { if (currentList.length) Music.play(currentList, 0); });
    loadGenre(pick);
  }

  async function pageMusicSearch(q, token) {
    setView(musicHead('', q) + `<div class="section"><h2>Songs zu „${esc(q)}“</h2></div><div id="songs">${trackSkeleton()}</div>
      <div class="more" id="songsMoreBox" hidden><button class="btn" id="songsMore">Mehr laden</button></div>
      <div class="section"><h2>Künstler</h2></div><div id="artists" class="artists"></div>
      <div class="section"><h2>⏱ Lange Mixes & Alben</h2></div><div id="mixes"><p class="sub">Lädt …</p></div>`);
    bindMusicTabs();
    const songSrc = trackSource([q], 'music_songs', (x) => x.type === 'video' && !x.live && x.duration <= 1200);
    // long versions: "<q>" as video search keeps the 1-10 h mixes that music_songs never returns
    const mixSrc = trackSource([q + ' mix', q + ' full album'], 'videos', isMix);
    mixSrc.next(1).then(list => {
      if (token !== routeToken) return;
      document.getElementById('mixes').innerHTML = list.length ? trackList(list, 'searchmix') : '<p class="sub">Keine langen Mixes gefunden.</p>';
    }).catch(() => { if (token === routeToken) document.getElementById('mixes').innerHTML = '<p class="sub">Mixes konnten nicht geladen werden.</p>'; });
    try {
      const [all, artists] = await Promise.all([
        songSrc.next(2),
        Piped.search(q, 'music_artists').catch(() => ({ items: [] })),
      ]);
      if (token !== routeToken) return;
      const list = all.filter(isSong).length >= 5 ? all.filter(isSong) : all;
      document.getElementById('songs').innerHTML = list.length ? trackList(list, 'search') : emptyState('🔍', 'Keine Songs gefunden', 'Versuche einen anderen Suchbegriff.');
      const box = document.getElementById('songsMoreBox'), btn = document.getElementById('songsMore');
      box.hidden = songSrc.done || !list.length;
      btn.addEventListener('click', async () => {
        btn.disabled = true; btn.textContent = 'Lädt …';
        try {
          const add = await songSrc.next(1);
          if (token !== routeToken) return;
          const from = list.length; list.push(...add); musicLists.search = list;
          document.querySelector('#songs ol.tracks').insertAdjacentHTML('beforeend', add.map((t, i) => trackRow(t, from + i, 'search')).join(''));
          box.hidden = songSrc.done;
        } catch (e) { toast('Konnte nicht mehr laden'); }
        btn.disabled = false; btn.textContent = 'Mehr laden';
      });
      const arts = artists.items.filter(x => x.type === 'channel').slice(0, 10);
      document.getElementById('artists').innerHTML = arts.map((a, i) => `<a class="artist" href="#/channel/${esc(a.id)}" style="animation-delay:${i * 40}ms"><img src="${esc(a.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer"><b>${esc(a.name)}</b><small>Künstler</small></a>`).join('') || '<p class="sub">Keine Künstler gefunden.</p>';
    } catch (err) {
      if (token !== routeToken) return;
      document.getElementById('songs').innerHTML = errorState(err);
      bindRetry(() => route());
    }
  }

  function plCover(p, size) {
    const covers = p.tracks.slice(0, 4).map(t => t.cover);
    if (covers.length >= 4) return `<span class="pl-cover mosaic ${size || ''}">${covers.map(c => `<img src="${esc(c)}" alt="" referrerpolicy="no-referrer">`).join('')}</span>`;
    if (covers.length) return `<span class="pl-cover ${size || ''}"><img src="${esc(covers[0])}" alt="" referrerpolicy="no-referrer"></span>`;
    return `<span class="pl-cover ${size || ''}">🎵</span>`;
  }
  function plCard(p, i) {
    return `<a class="plcard" href="#/music/playlist/${p.id}" style="animation-delay:${i * 40}ms">${plCover(p, 'card')}<b>${esc(p.name)}</b><small>${p.tracks.length} Songs</small></a>`;
  }
  function bindPlayAll(list) {
    const a = document.getElementById('playAll'), s = document.getElementById('shuf');
    if (a) a.addEventListener('click', () => Music.play(list, 0));
    if (s) s.addEventListener('click', () => Music.play(list, Math.floor(Math.random() * list.length)));
  }
  const trackSkeleton = () => '<ol class="tracks">' + Array.from({ length: 8 }, () => '<li class="trow"><span class="tnum"></span><span class="tcover skeleton"></span><span class="tmeta"><span class="skeleton sk-line" style="width:60%;margin:0"></span><span class="skeleton sk-line" style="width:35%"></span></span></li>').join('') + '</ol>';

  const REGIONS = { DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', US: 'USA', GB: 'Großbritannien', FR: 'Frankreich', IT: 'Italien', ES: 'Spanien', NL: 'Niederlande', PL: 'Polen', TR: 'Türkei', JP: 'Japan', BR: 'Brasilien', IN: 'Indien' };
  const regionName = (r) => REGIONS[r] || r;

  async function pageSettings() {
    const s = Store.settings();
    const be = s.backend === 'invidious' ? 'invidious' : s.backend === 'local' ? 'local' : 'piped';
    const curInst = be === 'invidious' ? s.invInstance : s.instance;
    const sw = (key, title, text) => `<div class="row"><label for="s_${key}"><b>${title}</b><small>${text}</small></label><span class="switch"><input type="checkbox" id="s_${key}" data-k="${key}" ${s[key] ? 'checked' : ''}><span></span></span></div>`;
    const group = (icon, title) => `<h2 class="set-group">${icon} ${title}</h2>`;
    const SB = [['sponsor', 'Sponsoren'], ['selfpromo', 'Eigenwerbung'], ['interaction', 'Abo-/Like-Erinnerungen'], ['intro', 'Intros'], ['outro', 'Abspann'], ['preview', 'Vorschauen'], ['filler', 'Füller'], ['music_offtopic', 'Nicht-Musik in Musikvideos']];
    const hidden = Store.hidden();
    setView(`
      <h1 class="page-title">Einstellungen</h1>
      <p class="page-sub">Alles wird nur auf diesem Gerät gespeichert. Kein Konto, kein Tracking.</p>
      <div class="panel">
        ${group('🛰️', 'Quelle')}
        <div class="row"><label><b>Video-Quelle (API)</b><small>Piped, Invidious oder „Lokal“ wie FreeTube (YouTube.js, direkt ohne Zwischenserver) – alle ohne Google-Konto</small></label>
          <div class="seg" role="radiogroup"><button data-be="piped" class="${be === 'piped' ? 'active' : ''}" role="radio" aria-checked="${be === 'piped'}">Piped</button><button data-be="invidious" class="${be === 'invidious' ? 'active' : ''}" role="radio" aria-checked="${be === 'invidious'}">Invidious</button><button data-be="local" class="${be === 'local' ? 'active' : ''}" role="radio" aria-checked="${be === 'local'}">Lokal</button></div></div>
        ${be === 'local' ? `<div class="row note"><label><b>ℹ️ Lokal (wie FreeTube)</b><small>${Piped.isNativeApp ? 'Strova spricht direkt mit YouTube – mit YouTube.js, derselben Bibliothek wie FreeTube. Klappt etwas nicht, springt Strova automatisch auf Piped/Invidious.' : 'Funktioniert nur in der Desktop- und Android-App: Browser blockieren direkte Anfragen an YouTube. Im Browser nutzt Strova solange Piped.'}</small></label></div>` : ''}
        ${be === 'invidious' && !Piped.isNativeApp ? `<div class="row note"><label><b>ℹ️ Hinweis zu Invidious</b><small>Die meisten öffentlichen Invidious-Server erlauben keinen Zugriff aus dem Browser. In der Desktop- und Android-App von Strova funktioniert Invidious ohne Einschränkung – im Browser nur mit einer Instanz, die das erlaubt (z. B. deine eigene).</small></label></div>` : ''}
        <div class="row" ${be === 'local' ? 'hidden' : ''}><label for="s_instance"><b>${be === 'invidious' ? 'Invidious' : 'Piped'}-Instanz</b><small>Fällt sie aus, wechselt Strova automatisch</small></label>
          <span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><select id="s_instance"><option>${esc(curInst)}</option></select><button class="btn" id="testInst">Testen</button></span></div>
        <div class="row" ${be === 'local' ? 'hidden' : ''}><label for="s_custom"><b>Eigene Instanz</b><small>API-Adresse, z. B. ${be === 'invidious' ? 'https://invidious.example.org' : 'https://pipedapi.example.org'}</small></label><input type="text" id="s_custom" placeholder="https://…" inputmode="url"></div>
        <div class="row"><label for="s_region"><b>Region für Trends</b><small>Welche Trends du auf der Startseite siehst</small></label><select id="s_region">${Object.entries(REGIONS).map(([k, v]) => `<option value="${k}" ${k === s.region ? 'selected' : ''}>${v}</option>`).join('')}</select></div>

        ${group('🎨', 'Darstellung')}
        <div class="row"><label for="s_theme"><b>Design</b><small>Hell, Dunkel oder wie das System</small></label><select id="s_theme"><option value="system">System</option><option value="dark">Dunkel</option><option value="light">Hell</option></select></div>
        ${sw('hideShorts', 'Shorts ausblenden', 'Kurzvideos aus Trends, Suche und Abos entfernen')}
        ${sw('hideLive', 'Livestreams ausblenden', 'Laufende Livestreams nicht anzeigen')}

        ${group('▶️', 'Wiedergabe')}
        <div class="row"><label for="s_quality"><b>Standardqualität</b><small>„Auto“ passt sich deiner Verbindung an</small></label>
          <select id="s_quality">${['auto', '1080', '720', '480', '360', '240', '144'].map(q => `<option value="${q}" ${String(s.defaultQuality) === q ? 'selected' : ''}>${q === 'auto' ? 'Auto' : q + 'p'}</option>`).join('')}</select></div>
        <div class="row"><label for="s_speed"><b>Standardgeschwindigkeit</b><small>Gilt für neue Videos</small></label>
          <select id="s_speed">${[0.75, 1, 1.25, 1.5, 1.75, 2].map(v => `<option value="${v}" ${+s.defaultSpeed === v ? 'selected' : ''}>${v === 1 ? 'Normal' : v + '×'}</option>`).join('')}</select></div>
        ${sw('autoplayNext', 'Automatisch weiter', 'Nach dem Video das nächste abspielen')}
        ${sw('resume', 'Fortsetzen', 'Videos dort weiterschauen, wo du aufgehört hast')}
        ${sw('preferHls', 'Adaptive Qualität (HLS)', 'Wenn verfügbar, Qualität automatisch anpassen')}
        ${sw('captions', 'Untertitel automatisch', 'Untertitel in deiner Sprache einschalten, wenn vorhanden')}

        ${group('⏭', 'SponsorBlock')}
        ${sw('sponsorBlock', 'SponsorBlock', 'Werbeabschnitte automatisch überspringen (Daten von sponsor.ajay.app)')}
        <div class="row sb-cats" ${s.sponsorBlock ? '' : 'hidden'}><label><b>Überspringen</b><small>Welche Abschnitte übersprungen werden</small></label>
          <div class="chips wrap">${SB.map(([k, l]) => `<button class="chip ${s.sbCategories.includes(k) ? 'active' : ''}" data-sb="${k}">${l}</button>`).join('')}</div></div>

        ${group('🚫', 'Ausgeblendete Kanäle')}
        <div class="row" style="display:block">
          <label><b>${hidden.length ? hidden.length + ' Kanäle ausgeblendet' : 'Keine Kanäle ausgeblendet'}</b><small>Videos dieser Kanäle erscheinen nirgends mehr. Ausblenden über die Kanalseite oder „Kanal ausblenden“ unter einem Video.</small></label>
          ${hidden.length ? `<div class="hidden-list">${hidden.map(h => `<div class="hidden-item">${h.avatar ? `<img src="${esc(h.avatar)}" alt="" referrerpolicy="no-referrer">` : '<span class="pl-cover sm">👤</span>'}<b>${esc(h.name)}</b><button class="btn" data-unhide="${esc(h.id)}">Wieder zeigen</button></div>`).join('')}</div>` : ''}
        </div>

        ${window.StrovaDiscord ? StrovaDiscord.settingsHtml(s) : ''}

        ${window.Privat ? Privat.settingsHtml() : ''}

        ${group('🗂️', 'Daten')}
        ${sw('saveHistory', 'Verlauf speichern', 'Gesehene Videos merken')}
        <div class="row"><label><b>YouTube-Abos importieren</b><small>Über Google Takeout (ZIP oder abos.csv), FreeTube, NewPipe oder LibreTube – ohne Anmeldung in Strova.</small></label>
          <button class="btn primary" data-bk="import">📥 Importieren</button></div>
        <div class="row"><label><b>Sicherung</b><small id="bkStatus">${esc(window.StrovaBackup ? StrovaBackup.statusText() : '')}</small></label></div>
        <div class="row"><label><b>Sichern & Übertragen</b><small>Alles als Datei speichern (Abos, Likes, Verlauf, Musik, Soaps) oder eine Sicherung wieder einspielen.</small></label>
          <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="exp">Sicherung speichern</button><button class="btn" id="imp">Sicherung laden</button></span></div>
        <div class="row"><label><b>Alles zurücksetzen</b><small>Löscht Einstellungen, Abos, Verlauf, Musik-Bibliothek</small></label><button class="btn danger" id="reset">Zurücksetzen</button></div>

        ${group('🔄', 'Updates')}
        <div class="row"><label><b>Strova ${esc(window.StrovaUpdate ? StrovaUpdate.label() : window.STROVA_VERSION || '')}</b><small>${window.StrovaOta && StrovaOta.native ? 'Die App sucht beim Start nach Updates. Kleine Korrekturen kommen als Hotfix direkt in die App.' : 'Die Web-App lädt neue Versionen von selbst.'}</small></label>
          <button class="btn primary" id="updBtn">Nach Updates suchen</button></div>
        <div class="row"><label><b>Update-Log</b><small>Was in welcher Version neu ist – auch für deine aktuelle Version</small></label>
          <button class="btn" id="logBtn">📝 Anzeigen</button></div>

        ${group('⌨️', 'Tastenkürzel')}
        <div class="row"><label><small>Leertaste/K Pause · J/L ±10 s · ←/→ ±5 s · F Vollbild · M Ton · C Untertitel · I Bild im Bild · &lt;/&gt; Tempo · / Suche</small></label></div>
        <div class="row"><label><b>Über Strova</b><small>Wer wir sind, was mit deinen Daten passiert, Kontakt</small></label><a class="btn" href="#/about">Über uns</a></div>
        <p class="sub" style="text-align:center;margin-top:10px">Strova ${esc(window.STROVA_VERSION || '')} · Inhalte stammen von YouTube und gehören ihren Urhebern. Strova ist nicht mit YouTube oder Google verbunden.</p>
      </div>`);

    if (window.Privat) Privat.bindSettings(view, pageSettings);
    if (window.StrovaDiscord) StrovaDiscord.bindSettings(view);
    const theme = document.getElementById('s_theme');
    theme.value = s.theme;
    theme.addEventListener('change', () => { Store.setSetting('theme', theme.value); applyTheme(); });
    view.querySelectorAll('[data-k]').forEach(i => i.addEventListener('change', () => {
      Store.setSetting(i.dataset.k, i.checked); toast('Gespeichert');
      if (i.dataset.k === 'sponsorBlock') view.querySelector('.sb-cats').hidden = !i.checked;
    }));
    view.querySelectorAll('[data-be]').forEach(b => b.addEventListener('click', () => {
      Store.setSetting('backend', b.dataset.be); toast('Quelle: ' + ({ invidious: 'Invidious', local: 'Lokal (YouTube.js)' }[b.dataset.be] || 'Piped')); pageSettings();
    }));
    view.querySelectorAll('[data-sb]').forEach(b => b.addEventListener('click', () => {
      const cur = new Set(Store.settings().sbCategories);
      cur.has(b.dataset.sb) ? cur.delete(b.dataset.sb) : cur.add(b.dataset.sb);
      Store.setSetting('sbCategories', [...cur]); b.classList.toggle('active');
    }));
    view.querySelectorAll('[data-unhide]').forEach(b => b.addEventListener('click', () => { Store.unhideChannel(b.dataset.unhide); toast('Kanal wird wieder angezeigt'); pageSettings(); }));
    document.getElementById('s_quality').addEventListener('change', (e) => { Store.setSetting('defaultQuality', e.target.value); toast('Gespeichert'); });
    document.getElementById('s_speed').addEventListener('change', (e) => { Store.setSetting('defaultSpeed', +e.target.value); toast('Gespeichert'); });
    document.getElementById('s_region').addEventListener('change', (e) => { Store.setSetting('region', e.target.value); toast('Region: ' + regionName(e.target.value)); });
    const instKey = be === 'invidious' ? 'invInstance' : 'instance';
    const custom = document.getElementById('s_custom');
    custom.addEventListener('change', () => {
      const v = custom.value.trim().replace(/\/$/, '');
      if (!/^https:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(v)) { toast('Bitte eine https-Adresse eingeben'); return; }
      Store.setSetting(instKey, v); toast('Instanz gesetzt'); pageSettings();
    });
    document.getElementById('testInst').addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = '…';
      const t0 = performance.now();
      try { await Piped.trending(Store.settings().region); toast(`✅ Instanz antwortet (${Math.round(performance.now() - t0)} ms)`); }
      catch (err) { toast('❌ Instanz antwortet nicht'); }
      b.disabled = false; b.textContent = 'Testen';
    });
    document.getElementById('exp').addEventListener('click', () => { StrovaBackup.download(); toast('💾 Sicherung gespeichert'); });
    document.getElementById('imp').addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'application/json,.json,.csv,.zip,.db';
      inp.onchange = async () => {
        try {
          const file = inp.files[0];
          const { subs, full } = await StrovaBackup.readSubsFile(file);
          if (full) { StrovaBackup.restore(full); applyTheme(); toast('✅ Sicherung geladen'); }
          else if (subs.length) { const r = StrovaBackup.addSubs(subs); toast(`📺 ${r.added} Abos importiert`); }
          else throw new Error('leer');
          pageSettings();
        } catch (e) { toast('Datei konnte nicht gelesen werden'); }
      };
      inp.click();
    });
    document.getElementById('logBtn').addEventListener('click', () => window.StrovaUpdate && StrovaUpdate.showLog());
    document.getElementById('updBtn').addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Suche …';
      try { await window.StrovaUpdate.check(true); } finally { b.disabled = false; b.textContent = 'Nach Updates suchen'; }
    });
    document.getElementById('reset').addEventListener('click', () => {
      if (!confirm('Wirklich alles zurücksetzen? Abos, Verlauf, Playlists und Einstellungen werden gelöscht.')) return;
      try { Object.keys(localStorage).filter(k => k.startsWith('strova.')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
      location.hash = '#/'; location.reload();
    });

    const sel = document.getElementById('s_instance');
    const list = await Piped.instances(be === 'local' ? 'piped' : be);
    if (!document.body.contains(sel)) return;
    const urls = list.map(i => i.url);
    sel.innerHTML = (urls.includes(curInst) ? '' : `<option value="${esc(curInst)}">${esc(curInst)}</option>`) +
      list.map(i => `<option value="${esc(i.url)}">${esc(i.name)}${i.locations ? ' · ' + esc(i.locations) : ''}</option>`).join('');
    sel.value = curInst;
    sel.addEventListener('change', () => { Store.setSetting(instKey, sel.value); toast('Instanz gewechselt'); });
  }

  // ───────── Router ─────────
  function route() {
    const token = ++routeToken;
    if (player) { player.destroy(); player = null; }
    if (window.Drama) Drama.leave();
    document.title = 'Strova';
    const hash = location.hash.replace(/^#/, '') || '/';
    const [path, query] = hash.split('?');
    const params = new URLSearchParams(query || '');
    const parts = path.split('/').filter(Boolean);
    const top = parts[0] || 'home';
    if (window.Privat) Privat.leave(top); // leaving the private area locks it again
    document.querySelectorAll('.nav a').forEach(a => {
      const r = a.dataset.route;
      a.classList.toggle('active', r === top || (r === 'moods' && top === 'mood') || (r === 'drama' && top === 'soap'));
      if (a.classList.contains('active')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (top !== 'search') document.getElementById('searchInput').value = '';
    switch (top) {
      case 'home': return pageHome(token);
      case 'music': return pageMusic(parts[1], parts[2], params, token);
      case 'drama': return Drama.page(parts[1], view, token);
      case 'soap': return Drama.openSoap(parts[1], parts[2], params, view, token);
      case 'moods': return pageMoods();
      case 'mood': return pageMood(parts[1], token);
      case 'search': return pageSearch(params.get('q') || '', params.get('f'), token);
      case 'watch': return pageWatch(parts[1], token, params.has('t') ? +params.get('t') : null);
      case 'channel': return pageChannel(parts[1], token);
      case 'feed': return pageFeed(token);
      case 'library': return pageLibrary(parts[1], parts[2]);
      case 'privat': return window.Privat ? Privat.page(parts, params, view, token, () => token === routeToken) : null;
      case 'settings': return pageSettings();
      case 'about': return pageAbout();
      case 'diag': return pageDiag();
      case 'listen': return window.StrovaDiscord ? StrovaDiscord.page(parts[1], params, view, token) : null;
      default: setView(emptyState('🧭', 'Seite nicht gefunden', 'Diese Adresse gibt es nicht.', '<a class="btn primary" href="#/">Zur Startseite</a>'));
    }
  }

  // ───────── Search + suggestions ─────────
  const form = document.getElementById('searchForm');
  const input = document.getElementById('searchInput');
  const sugBox = document.getElementById('suggestions');
  let sugTimer = null, sugIndex = -1;
  function hideSug() { sugBox.hidden = true; sugIndex = -1; }
  function runSearch(q) {
    q = q.trim(); if (!q) return;
    hideSug(); input.blur();
    const id = Piped.idFromUrl(q);
    if (/youtu\.?be/.test(q) && /^[\w-]{11}$/.test(id)) { location.hash = '#/watch/' + id; return; }
    location.hash = '#/search?q=' + encodeURIComponent(q);
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); const sel = sugBox.querySelector('[aria-selected="true"]'); runSearch(sel ? sel.textContent : input.value); });
  input.addEventListener('input', () => {
    clearTimeout(sugTimer);
    const q = input.value.trim();
    if (q.length < 2) { hideSug(); return; }
    sugTimer = setTimeout(async () => {
      const list = (await Piped.suggestions(q)).slice(0, 8);
      if (input.value.trim() !== q || !list.length || document.activeElement !== input) { if (!list.length) hideSug(); return; }
      sugBox.innerHTML = list.map(s => `<li role="option">${esc(s)}</li>`).join('');
      sugBox.hidden = false; sugIndex = -1;
    }, 180);
  });
  input.addEventListener('keydown', (e) => {
    const items = [...sugBox.querySelectorAll('li')];
    if (sugBox.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sugIndex = (sugIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((li, i) => li.setAttribute('aria-selected', i === sugIndex));
    } else if (e.key === 'Escape') hideSug();
  });
  sugBox.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); input.value = li.textContent; runSearch(li.textContent); } });
  input.addEventListener('blur', () => setTimeout(hideSug, 150));
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); }
  });

  // ───────── Theme ─────────
  function applyTheme() {
    const t = Store.settings().theme;
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    const dark = t === 'dark' || (t === 'system' && !matchMedia('(prefers-color-scheme: light)').matches);
    document.querySelector('meta[name=theme-color]').content = dark ? '#0c0b12' : '#f7f5fc';
  }
  document.getElementById('themeBtn').addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    Store.setSetting('theme', cur === 'dark' ? 'light' : 'dark');
    applyTheme();
  });
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);

  window.addEventListener('strova:instance', (e) => toast('Gewechselt auf ' + new URL(e.detail).hostname));
  window.addEventListener('hashchange', route);
  window.addEventListener('online', () => toast('Wieder online'));
  window.addEventListener('offline', () => toast('Keine Internetverbindung'));

  // Sharp images: step down maxres → hq720 → hqdefault when a size doesn't exist.
  // (YouTube answers a missing size with a tiny 120×90 grey placeholder instead of an error.)
  function stepDown(img) {
    const s = img.currentSrc || img.src;
    let next = null;
    if (/\/maxresdefault(_live)?\./.test(s)) next = s.replace(/\/maxresdefault(_live)?\./, '/hq720$1.');
    else if (/\/hq720(_live)?\./.test(s)) next = s.replace(/\/hq720(_live)?\./, '/hqdefault$1.');
    else if (/=s240(-|$)/.test(s) && !img.dataset.avfb) { img.dataset.avfb = '1'; next = s.replace(/=s240(-|$)/, '=s88$1'); }
    if (next && next !== s) img.src = next;
  }
  document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') stepDown(e.target); }, true);
  document.addEventListener('load', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.naturalWidth > 0 && img.naturalWidth <= 120 && /\/(maxresdefault|hq720)/.test(img.src)) stepDown(img);
  }, true);

  // Desktop app: open external links in the system browser instead of inside the app window
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[target="_blank"]');
    const opener = window.__TAURI__ && window.__TAURI__.opener;
    if (a && opener && /^https?:/i.test(a.href)) { e.preventDefault(); opener.openUrl(a.href); }
  });

  // small UI toolkit for the other page modules (drama.js, soaps.js)
  window.StrovaUI = { esc, num, toast, burst, setView, emptyState, errorState, bindRetry, videoCard, grid, skeletonGrid };

  applyTheme();
  if (window.Privat) Privat.updateNav();
  route();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
