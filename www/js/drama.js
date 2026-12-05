/* Strova – "Drama" tab: AI soaps & drama like on TikTok.
   🔥 Für dich: vertical swipe feed of AI soaps / drama shorts from YouTube (plus Strova Originals in between)
   🎭 Originals: soaps written for Strova · ✨ Selber machen: soap generator · ➕ Abos · ❤️ Gefällt mir */
(function () {
  const QUERIES = [
    '"KI-Soap"', '"KI-Seifenoper"', '"AI soap opera"', '"AI drama" shorts', '"KI generiert" Drama Serie',
    '"AI generated" drama short film', '"AI telenovela"', '"KI Story" Drama Folge', '"AI mini drama"', 'Reddit Drama Storytime deutsch',
    '"KI-Serie" Folge 1', '"AI soap" episode',
  ];
  // "Ki" is also a common Hindi/Urdu word – only keep videos that really are about AI soaps & drama
  const isAiDrama = (v) => {
    const t = v.title || '';
    return /\bKI\b|KI-|\bAI\b|A\.I\./.test(t) // upper case only: "Ki" (Hindi) doesn't count
      || /künstliche|generated|generiert|seifenoper|storytime|\bsora\b|\bveo\b/i.test(t);
  };
  let feedState = null; // { items, io, active, players:Map, token }

  const UI = () => window.StrovaUI;
  // Links always lead into Strova (web app; in the apps the same address opens the episode in place)
  const STROVA_WEB = 'https://alphamiro9.github.io/strova/app/';
  const strovaLink = (hash) => STROVA_WEB + hash;
  function shareLink(title, url) {
    (navigator.share ? navigator.share({ title, url }) : navigator.clipboard.writeText(url).then(() => UI().toast('Strova-Link kopiert'))).catch(() => {});
  }
  // ───────── TikTok clips in Strova's own player ─────────
  // The video file is looked up via tikwm.com (public TikTok stream lookup, like ProxiTok) and streamed straight
  // from TikTok's CDN into the Strova player – no redirect to the TikTok app. TikTok's embed only as last resort.
  const ttCache = new Map();
  let ttNext = 0;
  function tiktokStream(ttid) {
    if (ttCache.has(ttid)) return ttCache.get(ttid);
    // tikwm allows 1 request per second → requests wait in line, "limit" answers are retried
    const ask = async (tries) => {
      const wait = Math.max(0, ttNext - Date.now());
      ttNext = Math.max(Date.now(), ttNext) + 1150;
      if (wait) await new Promise(r => setTimeout(r, wait));
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      try {
        const r = await fetch('https://www.tikwm.com/api/?hd=1&url=' + encodeURIComponent('https://www.tiktok.com/@strova/video/' + ttid), { signal: ctrl.signal, referrerPolicy: 'no-referrer' });
        const j = r.ok ? await r.json() : null;
        if (j && j.code !== 0 && /limit/i.test(j.msg || '') && tries > 0) return ask(tries - 1);
        return j;
      } finally { clearTimeout(timer); }
    };
    const p = ask(3)
      .then(j => {
        const d = j && j.code === 0 && j.data;
        const url = d && (d.hdplay || d.play);
        if (!url) throw new Error((j && j.msg) || 'Kein Stream');
        const abs = (u) => (u && u.startsWith('/') ? 'https://www.tikwm.com' + u : u);
        return { url: abs(url), alt: abs(d.play), cover: abs(d.origin_cover || d.cover), duration: d.duration || 0, title: d.title || '', author: (d.author && d.author.nickname) || '' };
      });
    p.catch(() => ttCache.delete(ttid));
    ttCache.set(ttid, p);
    setTimeout(() => ttCache.delete(ttid), 30 * 60 * 1000); // CDN links expire
    return p;
  }
  /** Plays a TikTok clip in Strova's player inside host. Falls back to TikTok's embed (sandboxed: no redirects). */
  async function tiktokPlayer(host, v, opts = {}) {
    let s = null;
    try { s = await tiktokStream(v.ttid); } catch (e) { s = null; }
    if (opts.cancelled && opts.cancelled()) return null;
    const embed = () => {
      host.innerHTML = '';
      const ifr = document.createElement('iframe');
      ifr.className = 'dmedia';
      ifr.src = `https://www.tiktok.com/player/v1/${encodeURIComponent(v.ttid)}?autoplay=1&loop=1&controls=1&description=0&music_info=0&rel=0`;
      ifr.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
      // no allow-top-navigation / allow-popups → taps can't send you to the TikTok app or website
      ifr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      ifr.title = 'TikTok-Video';
      host.appendChild(ifr);
      return { destroy() { ifr.remove(); }, pause() {}, play() {} };
    };
    if (!s) return embed();
    const data = {
      id: v.id, title: v.title || s.title, uploaderName: s.author || v.uploaderName, uploaderUrl: '', thumbnail: s.cover, duration: s.duration,
      videoStreams: [s.url, s.alt].filter((u, i, a) => u && a.indexOf(u) === i).map((url, i) => ({ url, mimeType: 'video/mp4', quality: i ? '720p' : '1080p', videoOnly: false, codec: 'avc1' })),
      audioStreams: [], subtitles: [], related: [], live: false, source: 'tiktok',
    };
    let inner = null;
    const p = StrovaPlayer.create(host, { data, startAt: 0, autoplay: true, feed: !!opts.feed, loop: true, onFatal: () => setTimeout(() => { p.destroy(); inner = embed(); }, 0) });
    inner = { destroy() { p.destroy(); }, pause() { p.video.pause(); }, play() { p.video.play().catch(() => {}); } };
    return { destroy() { inner && inner.destroy(); }, pause() { inner && inner.pause(); }, play() { inner && inner.play(); } };
  }

  /** TikTok clip full screen inside Strova (own player). */
  function tiktokFull(v) {
    document.querySelectorAll('.tt-full').forEach(e => e.remove());
    const el = document.createElement('div');
    el.className = 'tt-full';
    el.innerHTML = `<div class="tt-full-box"><div class="p-spinner"></div></div><button class="soap-x" aria-label="Schließen">✕</button>`;
    document.body.appendChild(el);
    if (feedState) feedState.players.forEach(p => p.pause && p.pause());
    let open = true, ctl = null;
    const box = el.querySelector('.tt-full-box');
    tiktokPlayer(box, v, { cancelled: () => !open }).then(c => { box.querySelector('.p-spinner') && box.querySelector('.p-spinner').remove(); if (open) ctl = c; else if (c) c.destroy(); });
    const close = () => { open = false; if (ctl) ctl.destroy(); el.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    el.querySelector('.soap-x').addEventListener('click', close);
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', close, { once: true });
  }

  function leave() {
    if (!feedState) return;
    feedState.dead = true;
    if (feedState.io) feedState.io.disconnect();
    feedState.players.forEach(p => { try { p.destroy(); } catch (e) {} });
    document.removeEventListener('keydown', feedState.onKey);
    if (feedState.fit) window.removeEventListener('resize', feedState.fit);
    feedState = null;
    document.body.classList.remove('drama-feed-open');
  }

  function tabs(active) {
    const t = [['', '🔥 Für dich'], ['originals', '🎭 Originals'], ['create', '✨ Selber machen'], ['abos', '➕ Abos'], ['liked', '❤️ Gefällt mir']];
    return `<div class="tabs drama-tabs">${t.map(([k, l]) => `<button class="${k === active ? 'active' : ''}" data-dt="${k}">${l}</button>`).join('')}</div>`;
  }
  function bindTabs(view) {
    view.querySelector('.drama-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-dt]'); if (b) location.hash = '#/drama' + (b.dataset.dt ? '/' + b.dataset.dt : ''); });
  }

  // ───────── Feed ─────────
  const dayShuffle = (arr) => {
    let s = Math.floor(Date.now() / 36e5); // changes every hour
    const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    return arr.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  };

  // Feed categories. Kurzdramen: free, official uploads of short-drama studios on YouTube (often German dubbed).
  const KURZ_QUERIES = ['Kurzdrama deutsch ganze Folge', 'Kurzdrama deutsch synchronisiert', 'ReelShort deutsch', 'DramaBox deutsch',
    'Kurzdrama Milliardär deutsch', 'CEO Kurzdrama deutsch', 'Rache Kurzdrama deutsch', 'DramatizeMe Deutsch', 'Kurzdrama Mafia Boss deutsch', 'Kurzdrama heimliche Identität deutsch'];
  const isKurzdrama = (v) => {
    const t = v.title || '';
    const german = /deutsch|synchron|[äöüß]|\b(der|die|das|sie|er|und|mit|ihr|ihre|ein|eine|nicht|wird|für)\b/i.test(t);
    return german && /drama|synchron|deutsch|folge|serie|film|milliard|ceo|chef|mafia|hochzeit|rache|reelshort|dramabox|boss|erbin|ehe/i.test(t + ' ' + (v.uploaderName || ''));
  };
  const CATS = {
    alle: { label: '🔥 Alle' },
    kurz: { label: '🎬 Kurzdramen (DE)' },
    ki: { label: '🤖 KI-Soaps' },
    tiktok: { label: '🎵 TikTok' },
  };

  // ───────── TikToks (played with TikTok's official embed player) ─────────
  // 1) Shared list for ALL Strova apps: drama-tiktoks.json on the Strova website (only editable via the GitHub repo).
  // 2) The user's own links (only on this device).
  const SHARED_URL = 'https://alphamiro9.github.io/strova/app/drama-tiktoks.json';
  let sharedCache = null;
  const readLS = (k, d) => { try { const r = localStorage.getItem(k); return r == null ? d : JSON.parse(r); } catch (e) { return d; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  async function sharedTiktoks() {
    if (sharedCache) return sharedCache;
    const pick = (d) => (d && Array.isArray(d.tiktoks) ? d.tiktoks.filter(t => /^[0-9]{8,}$/.test(String(t.id))) : null);
    for (const url of [SHARED_URL + '?t=' + Math.floor(Date.now() / 6e5), 'drama-tiktoks.json']) { // website first (newest), bundled copy as fallback
      try {
        const r = await fetch(url, { cache: 'no-store' });
        const list = r.ok ? pick(await r.json()) : null;
        if (list) { sharedCache = list; writeLS('strova.tiktoksShared', list); return list; }
      } catch (e) { /* offline – try next */ }
    }
    return (sharedCache = readLS('strova.tiktoksShared', []));
  }
  const ownTiktoks = () => readLS('strova.tiktoks', []);
  const saveTiktoks = (l) => writeLS('strova.tiktoks', l.slice(0, 300));
  const hiddenTiktoks = () => readLS('strova.tiktoksHidden', []);
  async function tiktoks() {
    const hidden = new Set(hiddenTiktoks());
    const own = ownTiktoks().map(t => Object.assign({}, t, { own: true }));
    const seen = new Set(own.map(t => t.id));
    const shared = (await sharedTiktoks()).filter(t => !seen.has(String(t.id)));
    return [...own, ...shared].filter(t => !hidden.has(String(t.id)));
  }
  const tiktokId = (u) => { const m = /tiktok\.com\/.*?\/video\/(\d{8,})/.exec(u || '') || /^(\d{15,})$/.exec(String(u || '').trim()); return m ? m[1] : ''; };
  function tiktokItem(t) {
    return { type: 'video', tiktok: true, id: 'tt:' + t.id, ttid: String(t.id), title: t.title || 'TikTok-Video', uploaderName: (t.author || 'TikTok') + (t.own ? ' · von dir' : ' · Strova-Auswahl'), uploaderUrl: '', thumbnail: '', duration: 0, isShort: true };
  }

  async function searchMany(queries, keep, maxDur) {
    const res = await Promise.allSettled(queries.map(q => Piped.search(q, 'videos')));
    const seen = new Set(), out = [];
    res.forEach(r => { if (r.status === 'fulfilled') r.value.items.forEach(v => {
      if (v.type !== 'video' || v.live || seen.has(v.id)) return;
      if (maxDur && !(v.isShort || (v.duration > 0 && v.duration <= maxDur))) return;
      if (keep && !keep(v)) return;
      seen.add(v.id); out.push(v);
    }); });
    if (!out.length) { const err = res.find(r => r.status === 'rejected'); if (err) throw err.reason; }
    return out;
  }
  // episodes of one series follow each other, in order (Folge 1, 2, 3 …)
  const inOrder = (arr) => (window.StrovaSeries ? StrovaSeries.groupInOrder(arr) : arr);
  const shortsFirst = (arr) => dayShuffle(arr).sort((a, b) => (b.isShort ? 1 : 0) - (a.isShort ? 1 : 0));

  async function loadFeedItems(cat) {
    const tt = (await tiktoks()).map(tiktokItem);
    if (cat === 'tiktok') return tt;
    if (cat === 'kurz') return inOrder(dayShuffle(await searchMany(dayShuffle(KURZ_QUERIES).slice(0, 4), isKurzdrama, 0)).slice(0, 60));
    if (cat === 'ki') return shortsFirst(await searchMany(dayShuffle(QUERIES).slice(0, 4), isAiDrama, 900)).slice(0, 60);
    // alle: German short dramas + AI soaps, mixed, own TikToks on top
    const [kurz, ki] = await Promise.all([
      searchMany(dayShuffle(KURZ_QUERIES).slice(0, 2), isKurzdrama, 0).catch(() => []),
      searchMany(dayShuffle(QUERIES).slice(0, 3), isAiDrama, 900).catch(() => []),
    ]);
    if (!kurz.length && !ki.length && !tt.length) await searchMany(KURZ_QUERIES.slice(0, 1), null, 0); // throws the real error
    const mixed = [];
    const a = dayShuffle(kurz), b = shortsFirst(ki);
    while (a.length || b.length) { if (b.length) mixed.push(b.shift()); if (a.length) mixed.push(a.shift()); }
    return [...tt.slice(0, 5), ...inOrder(mixed)].slice(0, 70);
  }

  function feedItemHtml(v, i) {
    const esc = UI().esc;
    if (v.soapTeaser) {
      const s = v.series;
      return `<section class="ditem soap-teaser" data-i="${i}" style="background:linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.75)), url('${esc(Soaps.coverOf(s))}') center/cover, ${s.bg}">
        <div class="dteaser"><small>Strova Original · Kurzdrama</small><h2>${esc(s.name)}</h2><p>${esc(s.tagline)}</p>
        <button class="btn primary" data-play-series="${esc(s.id)}">▶ Folge 1 ansehen</button></div></section>`;
    }
    const liked = Store.isLiked(v.id), subbed = v.uploaderUrl && Store.isSubbed(v.uploaderUrl);
    if (v.tiktok) return `<section class="ditem" data-i="${i}" data-id="${esc(v.id)}">
      <div class="dframe tt"><div class="dplay">▶</div><span class="ttbadge">🎵 TikTok</span></div>
      <div class="dinfo"><div class="dch"><b>${esc(v.uploaderName)}</b></div><p>${esc(v.title)}</p></div>
      <div class="drail">
        <button data-act="like" class="${liked ? 'on' : ''}" aria-label="Gefällt mir"><span>${liked ? '❤️' : '🤍'}</span><small>${liked ? 'Geliked' : 'Like'}</small></button>
        <button data-act="watch" aria-label="Im Vollbild ansehen"><span>⛶</span><small>Vollbild</small></button>
        <button data-act="remove" aria-label="Aus dem Feed entfernen"><span>🗑</span><small>Entfernen</small></button>
      </div>
    </section>`;
    return `<section class="ditem" data-i="${i}" data-id="${esc(v.id)}">
      <div class="dbg" style="background-image:url('${esc(v.thumbnail)}')"></div>
      <div class="dframe ${v.isShort ? '' : 'wide'}"><img src="${esc(v.thumbnail)}" alt="" loading="lazy" referrerpolicy="no-referrer"><div class="dplay">▶</div></div>
      <div class="dinfo">
        <div class="dch">${v.uploaderAvatar ? `<img src="${esc(v.uploaderAvatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="avatar-letter">${esc((v.uploaderName || '?').charAt(0).toUpperCase())}</span>`}
          ${v.uploaderUrl ? `<a href="#/channel/${esc(v.uploaderUrl)}"><b>${esc(v.uploaderName)}</b></a><button class="dsub ${subbed ? 'on' : ''}" data-act="sub">${subbed ? 'Abonniert ✓' : 'Abonnieren'}</button>` : `<b>${esc(v.uploaderName)}</b>`}</div>
        ${(() => { const ep = window.StrovaSeries && StrovaSeries.parse(v.title); return ep ? `<span class="dep">📺 ${esc(ep.base)} · Folge ${ep.n}</span>` : ''; })()}
        <p>${esc(v.title)}</p>
      </div>
      <div class="drail">
        <button data-act="like" class="${liked ? 'on' : ''}" aria-label="Gefällt mir"><span>${liked ? '❤️' : '🤍'}</span><small>${liked ? 'Geliked' : 'Like'}</small></button>
        <button data-act="sub" class="${subbed ? 'on' : ''}" aria-label="Kanal abonnieren" ${v.uploaderUrl ? '' : 'disabled'}><span>${subbed ? '✅' : '➕'}</span><small>${subbed ? 'Abo' : 'Abo'}</small></button>
        <button data-act="watch" aria-label="Im Player öffnen"><span>🎬</span><small>Ganz</small></button>
        <button data-act="share" aria-label="Teilen"><span>↗</span><small>Teilen</small></button>
      </div>
    </section>`;
  }

  /** Mounts playback for a feed item – always Strova's own player; TikTok clips need TikTok's official player. */
  async function mountPlayer(sec, v) {
    const frame = sec.querySelector('.dframe');
    if (!frame || frame.querySelector('.dmedia')) return null;
    let ctl = null;
    if (v.tiktok) { // Strova's own player (TikTok's embed only as last resort)
      const st = feedState;
      frame.classList.add('busy');
      const host = document.createElement('div');
      host.className = 'dmedia dplayer';
      frame.appendChild(host);
      const c = await tiktokPlayer(host, v, { feed: true, cancelled: () => !st || st.dead || feedState !== st });
      frame.classList.remove('busy');
      if (!c) { host.remove(); return null; }
      frame.classList.add('playing');
      return { destroy() { c.destroy(); host.remove(); }, pause() { c.pause(); }, play() { c.play(); } };
    }
    // Strova's own player (Piped → Invidious → YouTube.js "Lokal" in the apps); YouTube's player only as last resort
    const state = feedState;
    frame.classList.add('busy');
    let d = null;
    try { d = await Promise.race([Piped.streams(v.id), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000))]); }
    catch (e) { d = null; }
    frame.classList.remove('busy');
    if (!state || state.dead || feedState !== state) return null;
    const host = document.createElement('div');
    host.className = 'dmedia dplayer';
    frame.appendChild(host);
    let inner = null;
    const embed = () => {
      if (inner) inner.destroy();
      host.innerHTML = '';
      const yt = StrovaYT.create(host, { id: v.id, start: 0, autoplay: true, loop: true, onError: () => {} });
      inner = { destroy() { yt.destroy(); }, pause() { yt.pause(); }, play() { yt.play(); } };
    };
    if (d) {
      const p = StrovaPlayer.create(host, { data: d, startAt: 0, autoplay: true, feed: true, loop: true, onFatal: () => setTimeout(embed, 0) });
      inner = { destroy() { p.destroy(); }, pause() { p.video.pause(); }, play() { p.video.play().catch(() => {}); } };
    } else embed();
    ctl = { destroy() { inner && inner.destroy(); host.remove(); }, pause() { inner && inner.pause(); }, play() { inner && inner.play(); } };
    frame.classList.add('playing');
    return ctl;
  }

  /** Adds one or many TikTok links (pasted all at once). */
  async function addTiktokLinks(text) {
    const links = [...new Set(String(text || '').split(/[s,;]+/).map(x => x.trim()).filter(x => /tiktok.com|^d{15,}$/.test(x)))];
    let added = 0;
    for (const url of links) {
      let id = tiktokId(url), title = '', author = '';
      if (!id || links.length <= 10) {
        try { // TikTok's public oEmbed: title & author, and resolves short links (vm.tiktok.com)
          const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url));
          if (r.ok) { const d = await r.json(); title = d.title || ''; author = d.author_name || ''; if (!id) id = String(d.embed_product_id || ''); }
        } catch (e) { /* offline or blocked – the id from the link is enough */ }
      }
      if (!id) continue;
      saveTiktoks([{ id, title, author, at: Date.now() }, ...ownTiktoks().filter(t => t.id !== id)]);
      writeLS('strova.tiktoksHidden', hiddenTiktoks().filter(h => h !== id));
      added++;
    }
    return { added, total: links.length };
  }
  function addTiktok() {
    const dlg = document.createElement('div');
    dlg.className = 'mdialog';
    dlg.innerHTML = `<div class="mdialog-box" role="dialog" aria-label="TikTok-Links hinzufügen">
      <h3>🎵 TikTok-Links hinzufügen</h3>
      <p class="sub">Auf TikTok bei einem Drama „Teilen → Link kopieren“. Du kannst <b>beliebig viele Links auf einmal</b> einfügen – einer pro Zeile.</p>
      <textarea class="tt-links" rows="6" placeholder="https://www.tiktok.com/@name/video/123…&#10;https://vm.tiktok.com/…"></textarea>
      <div class="bk-btns"><button class="btn" data-x>Abbrechen</button><button class="btn primary" data-add>Hinzufügen</button></div></div>`;
    document.body.appendChild(dlg);
    const close = () => dlg.remove();
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]')) close(); });
    const ta = dlg.querySelector('textarea');
    setTimeout(() => ta.focus(), 50);
    dlg.querySelector('[data-add]').addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Füge hinzu …';
      const r = await addTiktokLinks(ta.value);
      if (!r.added) { b.disabled = false; b.textContent = 'Hinzufügen'; UI().toast('Keine gültigen TikTok-Links gefunden'); return; }
      close();
      UI().toast(`🎵 ${r.added} TikTok${r.added === 1 ? '' : 's'} hinzugefügt`);
      location.hash = '#/drama?cat=tiktok';
      if (/cat=tiktok/.test(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  }

  async function pageFeed(view, token, cat) {
    cat = CATS[cat] ? cat : 'alle';
    UI().setView(`<div class="drama-head"><h1 class="page-title">Drama</h1>${tabs('')}</div>
      <div class="chips dcats">${Object.entries(CATS).map(([k, c]) => `<a class="chip ${k === cat ? 'active' : ''}" href="#/drama?cat=${k}">${c.label}</a>`).join('')}<button class="chip" id="addTT">＋ TikTok-Links</button></div>
      <div class="dfeed" id="dfeed"><section class="ditem loading"><div class="p-spinner"></div><p>Suche KI-Soaps & Drama …</p></section></div>`, 'drama-mode');
    bindTabs(view);
    document.getElementById('addTT').addEventListener('click', addTiktok);
    document.body.classList.add('drama-feed-open');
    const state = feedState = { items: [], players: new Map(), dead: false, token };
    let items;
    try { items = await loadFeedItems(cat); }
    catch (err) {
      if (state.dead) return;
      document.getElementById('dfeed').innerHTML = `<section class="ditem loading">${UI().errorState(err)}<a class="btn" href="#/drama/originals" style="margin-top:12px">🎭 Strova Originals ansehen</a></section>`;
      UI().bindRetry(() => pageFeed(view, token, cat));
      return;
    }
    if (state.dead) return;
    // Strova Originals between the videos, like sponsored posts – just better
    const mixed = [];
    let k = 0;
    items.forEach((v, idx) => { mixed.push(v); if (idx % 6 === 4) mixed.push({ soapTeaser: true, series: Soaps.ORIGINALS[k++ % Soaps.ORIGINALS.length] }); });
    if (cat === 'tiktok' && !mixed.length) {
      document.getElementById('dfeed').innerHTML = `<section class="ditem loading">${UI().emptyState('🎵', 'Noch keine TikToks', 'Kopiere auf TikTok bei einem Drama „Teilen → Link kopieren“ und füge ihn hier ein. Es läuft dann über den offiziellen TikTok-Player.', '<button class="btn primary" id="addTT2">＋ TikTok-Link einfügen</button>')}</section>`;
      document.getElementById('addTT2').addEventListener('click', addTiktok);
      return;
    }
    if (!mixed.length) Soaps.ORIGINALS.forEach(s => mixed.push({ soapTeaser: true, series: s }));
    state.items = mixed;
    const feed = document.getElementById('dfeed');
    feed.innerHTML = mixed.map(feedItemHtml).join('');
    state.fit = () => {
      const navBottom = matchMedia('(max-width: 900px)').matches ? (document.getElementById('nav').offsetHeight + 8) : 16;
      feed.style.height = Math.max(320, window.innerHeight - feed.getBoundingClientRect().top - navBottom) + 'px';
    };
    state.fit();
    window.addEventListener('resize', state.fit);

    const activate = async (sec) => {
      const i = +sec.dataset.i; if (state.active === i) return;
      state.active = i;
      // keep at most the current player alive
      state.players.forEach((p, j) => { if (j !== i) { p.destroy(); state.players.delete(j); const f = feed.querySelector(`.ditem[data-i="${j}"] .dframe`); if (f) f.classList.remove('playing'); } });
      const v = mixed[i]; if (!v || v.soapTeaser) return;
      const ctl = await mountPlayer(sec, v);
      if (!ctl) return;
      if (state.dead || state.active !== i) { ctl.destroy(); return; }
      state.players.set(i, ctl);
    };
    state.io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= 0.6) activate(e.target); });
    }, { root: feed, threshold: [0.6] });
    feed.querySelectorAll('.ditem').forEach(s => state.io.observe(s));

    feed.addEventListener('click', (e) => {
      const sec = e.target.closest('.ditem'); if (!sec) return;
      const ps = e.target.closest('[data-play-series]');
      if (ps) { const s = Soaps.findSeries(ps.dataset.playSeries); if (s) Soaps.play(s, 0); return; }
      const v = mixed[+sec.dataset.i]; if (!v || v.soapTeaser) return;
      const a = e.target.closest('[data-act]');
      if (!a) { if (e.target.closest('.dframe') && !state.players.has(+sec.dataset.i)) { state.active = -1; activate(sec); } return; }
      const act = a.dataset.act;
      if (act === 'like') {
        const on = Store.toggleLike(v);
        a.classList.toggle('on', on); a.querySelector('span').textContent = on ? '❤️' : '🤍'; a.querySelector('small').textContent = on ? 'Geliked' : 'Like';
        if (on) { const r = a.getBoundingClientRect(); UI().burst(r.left + r.width / 2, r.top + r.height / 2, '❤️'); }
        UI().toast(on ? '❤️ Gefällt dir – gespeichert unter „Gefällt mir“' : 'Like entfernt');
      } else if (act === 'sub' && v.uploaderUrl) {
        const on = Store.toggleSub({ id: v.uploaderUrl, name: v.uploaderName, avatar: v.uploaderAvatar });
        sec.querySelectorAll('[data-act="sub"]').forEach(b => {
          b.classList.toggle('on', on);
          if (b.classList.contains('dsub')) b.textContent = on ? 'Abonniert ✓' : 'Abonnieren';
          else b.querySelector('span').textContent = on ? '✅' : '➕';
        });
        UI().toast(on ? `${v.uploaderName} abonniert` : 'Abo entfernt');
      } else if (act === 'watch' && v.tiktok) tiktokFull(v);
      else if (act === 'remove' && v.tiktok) {
        saveTiktoks(ownTiktoks().filter(t => t.id !== v.ttid));
        writeLS('strova.tiktoksHidden', [...new Set([...hiddenTiktoks(), v.ttid])]); // shared clips are only hidden on this device
        sec.remove(); UI().toast('Aus deinem Feed entfernt');
      }
      else if (act === 'watch') location.hash = '#/watch/' + v.id;
      else if (act === 'share') {
        shareLink(v.title, strovaLink('#/watch/' + v.id));
      }
    });
    state.onKey = (e) => {
      if (/input|textarea|select/i.test(document.activeElement.tagName) || document.body.classList.contains('soap-open')) return;
      if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); feed.scrollBy({ top: feed.clientHeight, behavior: 'smooth' }); }
      if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); feed.scrollBy({ top: -feed.clientHeight, behavior: 'smooth' }); }
    };
    document.addEventListener('keydown', state.onKey);
  }

  // ───────── Series cards ─────────
  function seriesCard(s, i) {
    const esc = UI().esc;
    const total = Soaps.episodeCount(s), seen = Store.soapSeen();
    const watched = Array.from({ length: total }, (_, n) => !!seen[Soaps.episodeId(s, n)]);
    const next = Math.max(0, watched.indexOf(false));
    const subbed = Store.isSoapSubbed(s.id);
    const likes = Store.likes().filter(l => l.soap && l.soap.series === s.id).length;
    return `<article class="scard" style="animation-delay:${i * 50}ms">
      <div class="scover" style="background:url('${esc(Soaps.coverOf(s))}'), ${s.bg}"><span>${esc(s.emoji)}</span>${s.mine ? '<em>Meine Soap</em>' : '<em>Original</em>'}</div>
      <div class="sbody">
        <h3>${esc(s.name)}</h3><p>${esc(s.tagline)}</p>
        <div class="scast">${Object.values(s.cast).map(c => `<span title="${esc(c.name)}" style="--c:${c.color}">${c.emoji}</span>`).join('')}<small>${Object.values(s.cast).map(c => esc(c.name)).join(', ')}</small></div>
        <div class="seps">${Array.from({ length: total }, (_, n) => `<button class="sep ${watched[n] ? 'seen' : ''}" data-ep="${n}" data-s="${esc(s.id)}">${n + 1}</button>`).join('')}${s.mine ? `<button class="sep new" data-gen="${esc(s.id)}" title="Neue Folge erzeugen">＋</button>` : ''}</div>
        <div class="sbtns">
          <button class="btn primary" data-ep="${next}" data-s="${esc(s.id)}">▶ ${watched.every(Boolean) ? 'Nochmal' : next ? 'Weiter: Folge ' + (next + 1) : 'Folge 1'}</button>
          <button class="btn ${subbed ? '' : ''}" data-ssub="${esc(s.id)}">${subbed ? '✅ Abonniert' : '➕ Abonnieren'}</button>
          ${likes ? `<span class="sub">❤️ ${likes}</span>` : ''}
          ${s.mine ? `<button class="btn danger" data-sdel="${esc(s.id)}" aria-label="Soap löschen">🗑</button>` : ''}
        </div>
      </div>
    </article>`;
  }
  let currentRerender = () => {}, seriesBound = false;
  function bindSeries(view, rerender) {
    currentRerender = rerender;
    if (seriesBound) return; // #view lives forever – register the delegated handler only once
    seriesBound = true;
    view.addEventListener('click', (e) => {
      if (!/^#\/drama/.test(location.hash) || e.target.closest('.dfeed')) return;
      const rerender = currentRerender;
      const ep = e.target.closest('[data-ep]');
      if (ep) { const s = Soaps.findSeries(ep.dataset.s); if (s) playFrom(s, +ep.dataset.ep, rerender); return; }
      const g = e.target.closest('[data-gen]');
      if (g) { const s = Soaps.findSeries(g.dataset.gen); if (s) { s.episodeCount = (s.episodeCount || 1) + 1; Store.saveMySoap(s); UI().toast('✨ Folge ' + s.episodeCount + ' ist fertig'); playFrom(s, s.episodeCount - 1, rerender); } return; }
      const sub = e.target.closest('[data-ssub]');
      if (sub) { const s = Soaps.findSeries(sub.dataset.ssub); if (s) { const on = Store.toggleSoapSub(s); UI().toast(on ? `${s.name} abonniert` : 'Abo entfernt'); rerender(); } return; }
      const del = e.target.closest('[data-sdel]');
      if (del) { const s = Soaps.findSeries(del.dataset.sdel); if (s && confirm(`„${s.name}“ löschen?`)) { Store.deleteMySoap(s.id); if (Store.isSoapSubbed(s.id)) Store.toggleSoapSub(s); rerender(); } }
    });
  }
  function playFrom(s, n, rerender) {
    Soaps.play(s, n, { onClose: rerender, onNext: (m) => { const fresh = Soaps.findSeries(s.id) || s; playFrom(fresh, m, rerender); } });
  }

  function pageOriginals(view) {
    const render = () => {
      UI().setView(`<div class="drama-head"><h1 class="page-title">Drama</h1>${tabs('originals')}</div>
        <p class="page-sub">Soaps, die extra für Strova geschrieben wurden – mit Stimmen, Effekten und Cliffhangern. Tippe zum Pausieren, links/rechts zum Springen.</p>
        <div class="sgrid">${Soaps.ORIGINALS.map(seriesCard).join('')}</div>`, 'drama-mode');
      bindTabs(view);
    };
    render();
    bindSeries(view, () => { if (/^#\/drama\/originals/.test(location.hash)) render(); });
  }

  function pageCreate(view) {
    const esc = UI().esc;
    const render = () => {
      const mine = Store.mySoaps();
      UI().setView(`<div class="drama-head"><h1 class="page-title">Drama</h1>${tabs('create')}</div>
        <div class="panel soap-maker">
          <h2>✨ Eigene Soap erstellen</h2>
          <p class="sub">Der Soap-Generator schreibt dir ein deutsches Kurzdrama mit Figuren, Geheimnissen und Cliffhangern – und erzeugt dazu KI-Bilder, Kamerafahrten und Stimmen. Jede Folge neu.</p>
          <div class="genre-pick">${Object.entries(Soaps.GENRES).map(([k, g], i) => `<button class="gpick ${i === 0 ? 'active' : ''}" data-genre="${k}" style="background:${g.bg}">${esc(g.label)}</button>`).join('')}</div>
          <b class="maker-label">Trope (wie bei TikTok-Dramen)</b>
          <div class="chips wrap trope-pick"><button class="chip active" data-trope="">🎲 Überrasch mich</button>${Object.entries(Soaps.TROPES).map(([k, t]) => `<button class="chip" data-trope="${k}">${esc(t.label)}</button>`).join('')}</div>
          <div class="maker-row">
            <label><b>Hauptfigur</b><input id="mkHero" type="text" maxlength="18" placeholder="z. B. Aurelia (leer = zufällig)"></label>
            <label><b>Große Liebe</b><input id="mkLove" type="text" maxlength="18" placeholder="z. B. Leon (leer = zufällig)"></label>
          </div>
          <label class="maker-drama"><b>Drama-Level</b><input id="mkDrama" type="range" min="1" max="3" value="2"><span id="mkDramaV">🔥🔥</span></label>
          <button class="btn primary big-btn" id="mkGo">🎬 Soap erzeugen & ansehen</button>
        </div>
        <div class="section"><h2>Meine Soaps</h2></div>
        ${mine.length ? `<div class="sgrid">${mine.map(seriesCard).join('')}</div>` : UI().emptyState('🎭', 'Noch keine eigenen Soaps', 'Erzeuge oben deine erste Serie. Mit „＋“ entstehen beliebig viele neue Folgen.')}`, 'drama-mode');
      bindTabs(view);
      let genre = Object.keys(Soaps.GENRES)[0], trope = '';
      view.querySelector('.trope-pick').addEventListener('click', (e) => {
        const b = e.target.closest('[data-trope]'); if (!b) return;
        trope = b.dataset.trope; view.querySelectorAll('[data-trope]').forEach(x => x.classList.toggle('active', x === b));
      });
      view.querySelector('.genre-pick').addEventListener('click', (e) => {
        const b = e.target.closest('[data-genre]'); if (!b) return;
        genre = b.dataset.genre; view.querySelectorAll('.gpick').forEach(x => x.classList.toggle('active', x === b));
      });
      const range = document.getElementById('mkDrama');
      range.addEventListener('input', () => { document.getElementById('mkDramaV').textContent = '🔥'.repeat(+range.value); });
      document.getElementById('mkGo').addEventListener('click', () => {
        const s = Soaps.createSeries({ genre, hero: document.getElementById('mkHero').value, love: document.getElementById('mkLove').value, drama: +range.value, trope: trope || Object.keys(Soaps.TROPES)[Math.floor(Math.random() * Object.keys(Soaps.TROPES).length)] });
        Store.saveMySoap(s);
        UI().toast(`🎬 „${s.name}“ ist fertig`);
        playFrom(s, 0, () => { if (/^#\/drama\/create/.test(location.hash)) render(); });
      });
    };
    render();
    bindSeries(view, () => { if (/^#\/drama\/create/.test(location.hash)) render(); });
  }

  function pageAbos(view) {
    const esc = UI().esc;
    const render = () => {
      const subs = Store.soapSubs().map(x => Soaps.findSeries(x.id)).filter(Boolean);
      const seen = Store.soapSeen();
      const fresh = subs.map(s => ({ s, n: Array.from({ length: Soaps.episodeCount(s) }, (_, n) => n).find(n => !seen[Soaps.episodeId(s, n)]) })).filter(x => x.n != null);
      UI().setView(`<div class="drama-head"><h1 class="page-title">Drama</h1>${tabs('abos')}</div>
        ${fresh.length ? `<div class="section"><h2>🔔 Neue Folgen für dich</h2></div><div class="newlist">${fresh.map(({ s, n }) => `<button class="newep" data-ep="${n}" data-s="${esc(s.id)}" style="background:${s.bg}"><span>${esc(s.emoji)}</span><b>${esc(s.name)}</b><small>Folge ${n + 1}: ${esc(Soaps.episode(s, n).title)}</small></button>`).join('')}</div>` : ''}
        <div class="section"><h2>Abonnierte Serien</h2></div>
        ${subs.length ? `<div class="sgrid">${subs.map(seriesCard).join('')}</div>` : UI().emptyState('➕', 'Noch keine Serien abonniert', 'Abonniere Strova Originals oder deine eigenen Soaps – neue Folgen erscheinen dann hier.', '<a class="btn primary" href="#/drama/originals">Originals entdecken</a>')}
        <p class="sub" style="margin-top:18px">YouTube-Kanäle, die du im Drama-Feed abonnierst, findest du unter <a href="#/feed">Abos</a>.</p>`, 'drama-mode');
      bindTabs(view);
    };
    render();
    bindSeries(view, () => { if (/^#\/drama\/abos/.test(location.hash)) render(); });
  }

  function pageLiked(view) {
    const esc = UI().esc;
    const render = () => {
      const all = Store.likes();
      const eps = all.filter(l => l.soap), vids = all.filter(l => !l.soap && !String(l.id).startsWith('tt:'));
      UI().setView(`<div class="drama-head"><h1 class="page-title">Drama</h1>${tabs('liked')}</div>
        ${eps.length ? `<div class="section"><h2>❤️ Soap-Folgen</h2></div><div class="newlist">${eps.map(l => { const s = Soaps.findSeries(l.soap.series); return s ? `<button class="newep" data-ep="${l.soap.n}" data-s="${esc(s.id)}" style="background:${s.bg}"><span>${esc(s.emoji)}</span><b>${esc(s.name)}</b><small>Folge ${l.soap.n + 1}</small></button>` : ''; }).join('')}</div>` : ''}
        <div class="section"><h2>❤️ Videos</h2></div>
        ${vids.length ? `<div class="grid">${UI().grid(vids)}</div>` : UI().emptyState('🤍', 'Noch nichts geliked', 'Tippe im Feed oder unter einem Video auf „Gefällt mir“.')}`, 'drama-mode');
      bindTabs(view);
    };
    render();
    bindSeries(view, () => { if (/^#\/drama\/liked/.test(location.hash)) render(); });
  }

  function page(sub, view, token) {
    if (sub === 'originals') return pageOriginals(view);
    if (sub === 'create') return pageCreate(view);
    if (sub === 'abos') return pageAbos(view);
    if (sub === 'liked') return pageLiked(view);
    return pageFeed(view, token, new URLSearchParams((location.hash.split('?')[1]) || '').get('cat'));
  }

  /** Opens a soap episode from a Strova link: #/soap/<series>/<folge>, own soaps carry their recipe in the link. */
  function openSoap(seriesId, nStr, params, view, token) {
    let s = Soaps.findSeries(seriesId);
    if (!s && seriesId === 'my' && params.get('s')) {
      s = Soaps.createSeries({ seed: +params.get('s') >>> 0, genre: params.get('g'), trope: params.get('t') || '', hero: params.get('a'), love: params.get('b'), drama: +params.get('d') || 2 });
      const known = Soaps.findSeries(s.id);
      if (known) s = known; else { s.name = params.get('n') || s.name; s.shared = true; }
    }
    pageOriginals(view);
    if (!s) { UI().toast('Diese Soap gibt es nicht (mehr)'); return; }
    const n = Math.max(0, (parseInt(nStr) || 1) - 1);
    if (s.mine) s.episodeCount = Math.max(s.episodeCount || 1, n + 1);
    if (!s.mine && n >= s.episodes.length) { UI().toast('Diese Folge gibt es nicht'); return; }
    setTimeout(() => playFrom(s, n, () => {}), 50);
  }
  /** Strova link for an episode (own soaps: their seed & settings, so the link works on every device). */
  function soapLink(s, n) {
    if (!s.mine) return strovaLink(`#/soap/${s.id}/${n + 1}`);
    const q = new URLSearchParams({ s: s.seed, g: s.genre, t: s.trope || '', a: s.cast.A.name, b: s.cast.B.name, d: s.drama || 2, n: s.name });
    return strovaLink(`#/soap/my/${n + 1}?${q}`);
  }

  window.Drama = { page, leave, QUERIES, openSoap, soapLink };
})();
