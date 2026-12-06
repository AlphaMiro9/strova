/* Strova – custom video player (HLS via hls.js, progressive MP4 fallback) */
(function () {
  const I = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.1v13.8a1 1 0 0 0 1.5.9l10.8-6.9a1 1 0 0 0 0-1.7L9.5 4.2A1 1 0 0 0 8 5.1Z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8Z"/><text x="12" y="16.3" font-size="6.5" font-weight="700" text-anchor="middle" font-family="sans-serif">10</text></svg>',
    fwd: '<svg viewBox="0 0 24 24"><path d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8Z"/><text x="12" y="16.3" font-size="6.5" font-weight="700" text-anchor="middle" font-family="sans-serif">10</text></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 5V4L8 9H4Zm12.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4ZM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 5V4L8 9H4Zm16.6 3 2.1-2.1-1.4-1.4-2.1 2.1-2.1-2.1-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4L20.6 12Z"/></svg>',
    cc: '<svg viewBox="0 0 24 24"><path d="M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm-8 7H9.5v-.5h-2v3h2V13H11v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1Zm7 0h-1.5v-.5h-2v3h2V13H18v1a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1Z"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.7 7.7 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.7 7.7 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.6 7.6 0 0 0 1.7 1L11 21h4l.4-2.9a7.6 7.6 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>',
    pip: '<svg viewBox="0 0 24 24"><path d="M19 11h-8v6h8v-6Zm4 8V5a2 2 0 0 0-2-2H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2Zm-2 0H3V5h18v14Z"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M5 5h5V3H3v7h2V5Zm9-2v2h5v5h2V3h-7Zm5 16h-5v2h7v-7h-2v5ZM5 14H3v7h7v-2H5v-5Z"/></svg>',
    exitFull: '<svg viewBox="0 0 24 24"><path d="M8 8H3v2h7V3H8v5Zm8 0V3h-2v7h7V8h-5Zm-2 13h2v-5h5v-2h-7v7ZM3 16h5v5h2v-7H3v2Z"/></svg>',
  };
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3];

  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
  }

  /**
   * @param {HTMLElement} host
   * @param {object} opts { data (Piped streams), startAt, autoplay, onEnded }
   */
  function create(host, opts) {
    const data = opts.data;
    const settings = Store.settings();
    const el = document.createElement('div');
    el.className = 'player loading';
    el.tabIndex = 0;
    el.setAttribute('aria-label', 'Videoplayer');
    el.innerHTML = `
      <video playsinline webkit-playsinline preload="metadata"${Piped.backend() === 'piped' && data.source !== 'local' && data.source !== 'tiktok' && data.source !== 'private' ? ' crossorigin="anonymous"' : ''}></video>
      <div class="p-center"><div class="p-spinner"></div><div class="p-big"></div></div>
      <div class="p-seekhint left">« 10 s</div><div class="p-seekhint right">10 s »</div>
      <div class="p-overlay">
        <div class="p-bar">
          <div class="p-progress" role="slider" aria-label="Position" tabindex="0">
            <div class="p-track"><div class="p-buf"></div><div class="p-played"></div></div>
            <div class="p-knob"></div><div class="p-tip">0:00</div>
          </div>
          <div class="p-controls">
            <button class="p-btn" data-a="play" aria-label="Abspielen">${I.play}</button>
            <button class="p-btn" data-a="back" aria-label="10 Sekunden zurück">${I.back}</button>
            <button class="p-btn" data-a="fwd" aria-label="10 Sekunden vor">${I.fwd}</button>
            <div class="p-volwrap">
              <button class="p-btn" data-a="mute" aria-label="Ton aus">${I.vol}</button>
              <input class="p-vol" type="range" min="0" max="1" step="0.02" aria-label="Lautstärke">
            </div>
            <span class="p-time">0:00 / 0:00</span>
            <span class="p-spacer"></span>
            <button class="p-btn" data-a="cc" aria-label="Untertitel" hidden>${I.cc}</button>
            <button class="p-btn" data-a="settings" aria-label="Einstellungen">${I.gear}</button>
            <button class="p-btn" data-a="pip" aria-label="Bild im Bild">${I.pip}</button>
            <button class="p-btn" data-a="full" aria-label="Vollbild">${I.full}</button>
          </div>
        </div>
      </div>`;
    host.appendChild(el);

    const $ = (s) => el.querySelector(s);
    const video = $('video');
    const big = $('.p-big');
    const progress = $('.p-progress');
    const played = $('.p-played'), buf = $('.p-buf'), knob = $('.p-knob'), tip = $('.p-tip');
    const timeEl = $('.p-time');
    const btn = (a) => el.querySelector(`[data-a="${a}"]`);
    // Controls adapt to the player's OWN width (narrow 9:16 feed players, phones, small windows) – nothing gets cut off
    const fitControls = () => { const w = el.clientWidth; if (!w) return; el.classList.toggle('p-narrow', w < 560); el.classList.toggle('p-tiny', w < 400); el.classList.toggle('p-micro', w < 290); };
    let sizeObs = null;
    if (window.ResizeObserver) { sizeObs = new ResizeObserver(fitControls); sizeObs.observe(el); } else window.addEventListener('resize', fitControls);
    requestAnimationFrame(fitControls);
    let hls = null, menu = null, hideTimer = null, destroyed = false, saveTimer = null;
    let currentSource = null, hlsLevel = -1, activeCaption = -1, mse = null;

    // ── Sources ──
    const progressive = data.videoStreams
      .filter(s => !s.videoOnly && s.url && /mp4|webm/i.test(s.mimeType || s.format || ''))
      .sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0));
    const sources = [];
    if (data.hls) sources.push({ kind: 'hls', label: 'Auto', url: data.hls });
    const files = progressive.map(s => ({ kind: 'file', label: s.quality + (/webm/i.test(s.mimeType) ? ' (WebM)' : ''), url: s.url }));
    // Local source (YouTube.js, like FreeTube): separate video and audio tracks, played in sync.
    const probe = document.createElement('video');
    const audioTrack = (data.audioStreams || []).filter(a => a.url && /mp4/i.test(a.mimeType || '') && probe.canPlayType(a.mimeType)).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
    if (data.source === 'local') {
      // YouTube.js streams (like FreeTube): streamed in byte-range pieces through Media Source Extensions
      const ok = (t) => t && t.url && t.init && t.index && window.MediaSource && MediaSource.isTypeSupported(`${t.mimeType}; codecs="${t.codec}"`);
      // MP4 only: the chunked player reads the MP4 segment index (sidx) – WebM/Opus has none
      const aud = (data.audioStreams || []).filter(a => ok(a) && /mp4/i.test(a.mimeType || "")).sort((x, y) => (y.bitrate || 0) - (x.bitrate || 0))[0];
      const have = new Set();
      if (aud) (data.videoStreams || []).filter(s => s.videoOnly && ok(s) && /avc1/i.test(s.codec) && (parseInt(s.quality) || 0) <= 1080)
        .sort((x, y) => (parseInt(y.quality) || 0) - (parseInt(x.quality) || 0) || (y.bitrate || 0) - (x.bitrate || 0))
        .forEach(s => { const q = parseInt(s.quality) || 0; if (!q || have.has(q)) return; have.add(q); files.push({ kind: 'file', label: q + 'p', mse: { v: s, a: aud } }); });
      (data.videoStreams || []).filter(s => !s.videoOnly && ok(s)).forEach(s => { const q = parseInt(s.quality) || 0; if (have.has(q)) return; have.add(q); files.push({ kind: 'file', label: q + 'p', mse: { v: s } }); });
      for (let k = files.length - 1; k >= 0; k--) if (!files[k].mse) files.splice(k, 1); // plain links don't play for this source
    } else if (audioTrack) {
      const have = new Set(files.map(f => parseInt(f.label) || 0));
      (data.videoStreams || []).filter(s => s.videoOnly && s.url && /mp4/i.test(s.mimeType || '') && /avc1/i.test(s.codec || 'avc1') && (parseInt(s.quality) || 0) <= 1080)
        .sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0) || (b.bitrate || 0) - (a.bitrate || 0))
        .forEach(s => { const q = parseInt(s.quality) || 0; if (!q || have.has(q)) return; have.add(q); files.push({ kind: 'file', label: q + 'p', url: s.url, audio: audioTrack.url }); });
    }
    files.sort((a, b) => (parseInt(b.label) || 0) - (parseInt(a.label) || 0)).forEach(f => sources.push(f));
    const audio = new Audio();
    audio.preload = 'auto';
    let syncTimer = null;
    const dual = () => !!(currentSource && currentSource.audio);
    function syncAudio(hard) {
      if (!dual()) return;
      audio.playbackRate = video.playbackRate;
      audio.volume = video.volume; audio.muted = video.muted;
      if (hard || Math.abs(audio.currentTime - video.currentTime) > 0.3) audio.currentTime = video.currentTime;
      if (video.paused || video.readyState < 3) { if (!audio.paused) audio.pause(); }
      else if (audio.paused) audio.play().catch(() => {});
    }
    ['play', 'playing', 'pause', 'waiting', 'ratechange', 'volumechange'].forEach(ev => video.addEventListener(ev, () => syncAudio(false)));
    video.addEventListener('seeked', () => syncAudio(true));
    const canHlsJs = window.Hls && Hls.isSupported();
    const canNativeHls = !!video.canPlayType('application/vnd.apple.mpegurl');

    function pickInitial() {
      const hlsSrc = sources.find(s => s.kind === 'hls');
      const want = parseInt(settings.defaultQuality) || 0;
      if (want && !data.live) {
        const files = sources.filter(s => s.kind === 'file');
        const fit = files.find(s => (parseInt(s.label) || 0) <= want) || files[files.length - 1];
        if (fit) return fit;
      }
      if (hlsSrc && (canHlsJs || canNativeHls) && (settings.preferHls || !progressive.length || data.live)) return hlsSrc;
      return sources.find(s => s.kind === 'file') || hlsSrc || null;
    }

    function load(src, at, autoplay) {
      if (hls) { hls.destroy(); hls = null; }
      currentSource = src;
      clearInterval(syncTimer);
      if (src.audio) { audio.src = src.audio; syncTimer = setInterval(() => syncAudio(false), 1000); }
      else { audio.pause(); audio.removeAttribute('src'); }
      el.classList.add('loading');
      removeError();
      if (mse) { mse.stop(); mse = null; }
      if (src.mse) {
        mse = StrovaMSE.attach(video, src.mse, { duration: data.duration, at, onError: () => fallback(video.currentTime) });
        if (autoplay) playSafe();
      } else if (src.kind === 'hls' && canHlsJs) {
        hls = new Hls(Object.assign({ startPosition: at || -1, capLevelToPlayerSize: true, maxBufferLength: 30 }, data.hlsLoader ? { loader: data.hlsLoader } : {}));
        hls.on(Hls.Events.ERROR, (_, d) => {
          if (!d.fatal) return;
          if (d.type === Hls.ErrorTypes.MEDIA_ERROR) { hls.recoverMediaError(); return; }
          fallback(video.currentTime);
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => { if (autoplay) playSafe(); });
        hls.loadSource(src.url);
        hls.attachMedia(video);
      } else {
        video.src = src.url;
        if (at) video.addEventListener('loadedmetadata', () => { video.currentTime = at; }, { once: true });
        if (autoplay) playSafe();
      }
    }
    function fallback(at) {
      const idx = sources.indexOf(currentSource);
      const next = sources.slice(idx + 1).find(s => s.kind === 'file');
      if (next) { toastMsg('Wechsle auf ' + next.label); load(next, at, true); }
      else if (opts.onFatal) { toastMsg('Wechsle auf den YouTube-Player'); setTimeout(() => opts.onFatal(at || 0), 0); }
      else showError('Video kann nicht abgespielt werden', data.private ? 'Der Server hat den Stream abgelehnt. Bitte das Video erneut öffnen.' : 'Der Server hat den Stream abgelehnt. Wähle in den Einstellungen eine andere Instanz.');
    }
    function playSafe() {
      const p = video.play();
      if (p && p.catch) p.catch(() => { el.classList.remove('loading'); showUi(); });
    }

    // ── Captions ──
    // Subtitles are fetched by Strova itself and handed to the video as a local (blob) file.
    // Before, the <track> pointed straight at YouTube/Piped: without CORS (app sources, Invidious,
    // the chunked local player) the browser silently dropped it → no subtitles at all.
    const subs = (data.subtitles || []).filter(s => s.url && /vtt/i.test(s.mimeType || s.url));
    const trackEls = subs.map((s, i) => {
      const t = document.createElement('track');
      t.kind = 'subtitles'; t.label = s.name + (s.autoGenerated ? ' (auto)' : ''); t.srclang = s.code || 'xx';
      video.appendChild(t);
      t.track.mode = 'disabled';
      t.dataset.i = i;
      return t;
    });
    const subBlobs = [];
    const nativeFetch = window.__TAURI__ && window.__TAURI__.http && window.__TAURI__.http.fetch;
    async function ensureSub(i) {
      const t = trackEls[i]; if (!t || t.dataset.loaded) return;
      t.dataset.loaded = '1';
      const url = subs[i].url;
      try {
        const r = nativeFetch ? await nativeFetch(url, { method: 'GET', headers: { Origin: '' } }) : await fetch(url, { referrerPolicy: 'no-referrer' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const text = (await r.text()).replace(/^\uFEFF/, '');
        const vtt = /^WEBVTT/.test(text.trim()) ? text : xmlToVtt(text); // YouTube sometimes answers with XML (srv1/srv3)
        if (!vtt) throw new Error('kein VTT');
        const b = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
        subBlobs.push(b); t.src = b;
      } catch (e) {
        t.src = url; // last try: let the browser load it directly
      }
      if (activeCaption === i) t.track.mode = 'showing';
    }
    /** YouTube timedtext XML (format 3: <p t=ms d=ms>, format 1: <text start=s dur=s>) → WebVTT */
    function xmlToVtt(xml) {
      let doc; try { doc = new DOMParser().parseFromString(xml, 'text/xml'); } catch (e) { return null; }
      if (!doc || doc.querySelector('parsererror')) return null;
      const ts = (s) => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = (s % 60).toFixed(3).padStart(6, '0'); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + x; };
      const cues = [];
      doc.querySelectorAll('p').forEach(n => { const t = +n.getAttribute('t') / 1000, d = +(n.getAttribute('d') || 0) / 1000; const tx = n.textContent.trim(); if (tx && !isNaN(t)) cues.push([t, t + (d || 3), tx]); });
      if (!cues.length) doc.querySelectorAll('text').forEach(n => { const t = +n.getAttribute('start'), d = +(n.getAttribute('dur') || 3); const tx = n.textContent.trim(); if (tx && !isNaN(t)) cues.push([t, t + d, tx]); });
      if (!cues.length) return null;
      // overlapping lines (auto captions) → end each cue when the next one starts
      cues.sort((a, b) => a[0] - b[0]).forEach((c, i) => { const n = cues[i + 1]; if (n && c[1] > n[0]) c[1] = Math.max(c[0] + 0.3, n[0]); });
      return 'WEBVTT\n\n' + cues.map(([a, b, tx]) => ts(a) + ' --> ' + ts(b) + '\n' + tx.replace(/-->/g, '→')).join('\n\n') + '\n';
    }
    if (subs.length) btn('cc').hidden = false;
    function setCaption(i) {
      activeCaption = i;
      if (i >= 0) ensureSub(i);
      [...video.textTracks].forEach((t, j) => { t.mode = j === i ? 'showing' : 'disabled'; });
      btn('cc').classList.toggle('on', i >= 0);
    }
    function defaultCaption() {
      const lang = (navigator.language || 'de').slice(0, 2);
      let i = subs.findIndex(s => s.code && s.code.startsWith(lang) && !s.autoGenerated);
      if (i < 0) i = subs.findIndex(s => s.code && s.code.startsWith(lang));
      return i < 0 ? 0 : i;
    }

    // ── UI state ──
    function flash(icon) {
      big.innerHTML = icon; big.classList.remove('flash'); void big.offsetWidth; big.classList.add('flash');
      clearTimeout(flash.t); flash.t = setTimeout(() => big.classList.remove('flash'), 450);
    }
    function showUi() {
      el.classList.remove('hide-ui');
      clearTimeout(hideTimer);
      if (!video.paused && !menu) hideTimer = setTimeout(() => el.classList.add('hide-ui'), 2600);
    }
    function togglePlay() {
      if (video.paused) { playSafe(); flash(I.play); } else { pauseByUser(); flash(I.pause); }
    }
    function seekBy(sec) {
      video.currentTime = Math.max(0, Math.min((video.duration || 0), video.currentTime + sec));
      const hint = el.querySelector(sec < 0 ? '.p-seekhint.left' : '.p-seekhint.right');
      hint.classList.add('show'); clearTimeout(hint.t); hint.t = setTimeout(() => hint.classList.remove('show'), 600);
      showUi();
    }
    function updateTime() {
      const d = video.duration, t = video.currentTime;
      const pct = d ? (t / d) * 100 : 0;
      played.style.width = pct + '%'; knob.style.left = pct + '%';
      timeEl.textContent = data.live && !isFinite(d) ? '● LIVE' : `${fmt(t)} / ${fmt(d)}`;
      progress.setAttribute('aria-valuenow', Math.floor(t));
    }
    function updateBuffer() {
      const d = video.duration;
      if (!d || !video.buffered.length) return;
      let end = 0;
      for (let i = 0; i < video.buffered.length; i++) if (video.buffered.start(i) <= video.currentTime + 1) end = video.buffered.end(i);
      buf.style.width = (end / d) * 100 + '%';
    }
    function updateVolume() {
      btn('mute').innerHTML = video.muted || video.volume === 0 ? I.mute : I.vol;
      $('.p-vol').value = video.muted ? 0 : video.volume;
    }
    function showError(title, text) {
      removeError();
      el.classList.remove('loading');
      const e = document.createElement('div');
      e.className = 'p-error'; e.innerHTML = `<div><b></b><span></span></div>`;
      e.querySelector('b').textContent = title; e.querySelector('span').textContent = text;
      el.appendChild(e);
    }
    function removeError() { const e = el.querySelector('.p-error'); if (e) e.remove(); }
    function toastMsg(t) { if (window.toast) window.toast(t); }

    // ── Progress dragging ──
    function posFromEvent(ev) {
      const r = progress.getBoundingClientRect();
      return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
    }
    function showTip(p) {
      tip.textContent = fmt(p * (video.duration || 0));
      tip.style.left = Math.max(20, Math.min(progress.clientWidth - 20, p * progress.clientWidth)) + 'px';
    }
    progress.addEventListener('pointermove', (ev) => showTip(posFromEvent(ev)));
    progress.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      progress.setPointerCapture(ev.pointerId);
      progress.classList.add('drag');
      const move = (e) => {
        const p = posFromEvent(e); showTip(p);
        played.style.width = knob.style.left = p * 100 + '%';
        if (video.duration) video.currentTime = p * video.duration;
      };
      move(ev);
      const up = () => { progress.classList.remove('drag'); progress.removeEventListener('pointermove', move); progress.removeEventListener('pointerup', up); progress.removeEventListener('pointercancel', up); };
      progress.addEventListener('pointermove', move);
      progress.addEventListener('pointerup', up);
      progress.addEventListener('pointercancel', up);
    });
    progress.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { seekBy(-5); e.preventDefault(); e.stopPropagation(); }
      if (e.key === 'ArrowRight') { seekBy(5); e.preventDefault(); e.stopPropagation(); }
    });

    // ── Menu ──
    function closeMenu() { if (menu) { menu.remove(); menu = null; showUi(); } }
    function openMenu(kind) {
      if (menu) { const same = menu.dataset.kind === kind; closeMenu(); if (same) return; }
      menu = document.createElement('div');
      menu.className = 'p-menu'; menu.dataset.kind = kind;
      const add = (label, sel, fn, right) => {
        const b = document.createElement('button');
        b.textContent = label; if (sel) b.className = 'sel';
        if (right) { const s = document.createElement('small'); s.textContent = right; s.style.opacity = .6; b.appendChild(s); }
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        menu.appendChild(b);
      };
      const head = (t) => { const h = document.createElement('h4'); h.textContent = t; menu.appendChild(h); };
      if (kind === 'settings') {
        head('Geschwindigkeit');
        SPEEDS.forEach(s => add(s === 1 ? 'Normal' : s + '×', video.playbackRate === s, () => { video.playbackRate = s; closeMenu(); }));
        head('Qualität');
        if (hls && hls.levels && hls.levels.length) {
          add('Auto', hlsLevel === -1, () => { hlsLevel = -1; hls.currentLevel = -1; closeMenu(); }, hls.currentLevel >= 0 && hls.levels[hls.currentLevel] ? hls.levels[hls.currentLevel].height + 'p' : '');
          hls.levels.map((l, i) => ({ l, i })).sort((a, b) => b.l.height - a.l.height)
            .forEach(({ l, i }) => add(l.height + 'p' + (l.frameRate > 30 ? Math.round(l.frameRate) : ''), hlsLevel === i, () => { hlsLevel = i; hls.currentLevel = i; closeMenu(); }));
        } else if (currentSource && currentSource.kind === 'hls') {
          add('Auto', true, closeMenu);
        }
        sources.filter(s => s.kind === 'file').forEach(s => add(s.label + ' · MP4', currentSource === s, () => {
          const at = video.currentTime, wasPaused = video.paused; closeMenu(); load(s, at, !wasPaused);
        }));
        if (currentSource && currentSource.kind === 'file' && sources[0] && sources[0].kind === 'hls' && (canHlsJs || canNativeHls)) {
          add('Adaptiv (HLS)', false, () => { const at = video.currentTime; closeMenu(); load(sources[0], at, true); });
        }
      } else if (kind === 'cc') {
        head('Untertitel');
        add('Aus', activeCaption < 0, () => { setCaption(-1); Store.setSetting('captions', false); closeMenu(); });
        subs.forEach((s, i) => add(s.name + (s.autoGenerated ? ' (automatisch)' : ''), activeCaption === i, () => { setCaption(i); Store.setSetting('captions', true); closeMenu(); }));
      }
      el.appendChild(menu);
      clearTimeout(hideTimer);
      el.classList.remove('hide-ui');
    }

    // ── Buttons ──
    el.querySelector('.p-controls').addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      e.stopPropagation();
      switch (b.dataset.a) {
        case 'play': togglePlay(); break;
        case 'back': seekBy(-10); break;
        case 'fwd': seekBy(10); break;
        case 'mute': video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = .5; break;
        case 'cc': subs.length === 1 ? (setCaption(activeCaption < 0 ? 0 : -1)) : openMenu('cc'); break;
        case 'settings': openMenu('settings'); break;
        case 'pip': togglePip(); break;
        case 'full': toggleFull(); break;
      }
    });
    $('.p-vol').addEventListener('input', (e) => { video.volume = +e.target.value; video.muted = video.volume === 0; });
    $('.p-vol').addEventListener('click', e => e.stopPropagation());

    // Picture-in-picture: the classic PiP window of Chromium/WebView2 never draws subtitles.
    // With subtitles on, the whole player moves into a "document" PiP window instead – it
    // renders the subtitles (and Strova's own controls) exactly like in the app.
    let pipWin = null;
    async function docPip() {
      const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
      const w = Math.min(640, Math.max(360, vw)), h = Math.round(w * vh / vw);
      pipWin = await window.documentPictureInPicture.requestWindow({ width: w, height: h });
      const pd = pipWin.document;
      for (const ss of document.styleSheets) {
        try { const st = pd.createElement('style'); st.textContent = [...ss.cssRules].map(r => r.cssText).join(' '); pd.head.appendChild(st); }
        catch (e) { if (ss.href) { const l = pd.createElement('link'); l.rel = 'stylesheet'; l.href = ss.href; pd.head.appendChild(l); } }
      }
      [...document.documentElement.attributes].forEach(a => { if (a.name !== 'style') pd.documentElement.setAttribute(a.name, a.value); });
      pd.title = data.title || 'Strova';
      pd.body.className = 'pip-body';
      const holder = document.createElement('div');
      holder.className = 'p-pip-holder';
      holder.innerHTML = '<span>Läuft im Bild-im-Bild-Fenster</span>';
      el.before(holder);
      pd.body.appendChild(el);
      el.classList.add('in-pip');
      pd.addEventListener('keydown', onKey);
      btn('pip').classList.add('on');
      pipWin.addEventListener('pagehide', () => {
        pipWin = null;
        btn('pip').classList.remove('on');
        el.classList.remove('in-pip');
        if (!destroyed && holder.isConnected) holder.replaceWith(el); else holder.remove();
        requestAnimationFrame(fitControls);
      }, { once: true });
      requestAnimationFrame(fitControls);
    }
    // Second way (desktop app / WebView2 has no document PiP window): a canvas gets every video
    // frame plus the current subtitle line painted on it, and that canvas goes into the PiP window.
    let canvasPipStop = null;
    async function canvasPip() {
      const vw = video.videoWidth, vh = video.videoHeight;
      if (!vw || !vh || !HTMLCanvasElement.prototype.captureStream) throw new Error('kein Canvas-PiP');
      const k = Math.min(1, 1280 / vw);
      const c = document.createElement('canvas'); c.width = Math.round(vw * k); c.height = Math.round(vh * k);
      const ctx = c.getContext('2d');
      ctx.drawImage(video, 0, 0, c.width, c.height);
      ctx.getImageData(0, 0, 1, 1); // throws if the video is from a foreign server without CORS → plain PiP instead
      const stream = c.captureStream(30);
      const pv = document.createElement('video');
      pv.muted = true; pv.playsInline = true; pv.srcObject = stream;
      pv.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0';
      document.body.appendChild(pv);
      const fs = Math.max(16, Math.round(c.height * 0.055));
      const draw = () => {
        ctx.drawImage(video, 0, 0, c.width, c.height);
        const tr = activeCaption >= 0 ? video.textTracks[activeCaption] : null;
        const cues = tr && tr.activeCues ? [...tr.activeCues] : [];
        if (!cues.length) return;
        const lines = cues.map(q => q.text.replace(/<[^>]+>/g, '')).join('\n').split('\n').map(s => s.trim()).filter(Boolean);
        ctx.font = `600 ${fs}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        // wrap long lines
        const out = [];
        lines.forEach(l => { let cur = ''; l.split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > c.width * 0.9 && cur) { out.push(cur); cur = wd; } else cur = t; }); if (cur) out.push(cur); });
        const lh = fs * 1.25; let y = c.height - fs * 0.8;
        out.reverse().forEach(l => {
          const w = ctx.measureText(l).width + fs * 0.6;
          ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect((c.width - w) / 2, y - lh, w, lh);
          ctx.fillStyle = '#fff'; ctx.fillText(l, c.width / 2, y - fs * 0.12);
          y -= lh;
        });
      };
      // a page playing sound isn't throttled, so a plain timer keeps drawing while minimised
      const iv = setInterval(draw, 33);
      const onPause = () => { if (!pv.paused) pv.pause(); };
      const onPlay = () => { if (pv.paused) pv.play().catch(() => {}); };
      video.addEventListener('pause', onPause); video.addEventListener('play', onPlay);
      pv.addEventListener('pause', () => { if (!video.paused && canvasPipStop) pauseByUser(); });
      pv.addEventListener('play', () => { if (video.paused && canvasPipStop) playSafe(); });
      canvasPipStop = () => {
        canvasPipStop = null;
        clearInterval(iv);
        video.removeEventListener('pause', onPause); video.removeEventListener('play', onPlay);
        stream.getTracks().forEach(t => t.stop()); pv.remove();
        btn('pip').classList.remove('on');
      };
      pv.addEventListener('leavepictureinpicture', () => canvasPipStop && canvasPipStop(), { once: true });
      try {
        await pv.play();
        await pv.requestPictureInPicture();
        if (video.paused) pv.pause();
        btn('pip').classList.add('on');
      } catch (e) { canvasPipStop(); throw e; }
    }
    async function togglePip() {
      try {
        if (pipWin) { pipWin.close(); return; }
        if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return; }
        if (activeCaption >= 0 && !destroyed) {
          // subtitles on: classic PiP would drop them → document PiP, else canvas PiP
          // WebView2 (desktop app) has the API but can't open the window – and a failed try uses up the click
          const docOk = window.documentPictureInPicture && !window.__TAURI__ && localStorage.getItem('strova.noDocPip') !== '1';
          if (docOk) { try { await docPip(); return; } catch (e) { pipWin = null; try { localStorage.setItem('strova.noDocPip', '1'); } catch (x) {} toastMsg('Bitte noch einmal tippen'); return; } }
          try { await canvasPip(); return; } catch (e) { toastMsg('Untertitel gehen bei diesem Video nicht im Bild im Bild'); }
        }
        if (video.requestPictureInPicture) await video.requestPictureInPicture();
        else if (video.webkitSetPresentationMode) video.webkitSetPresentationMode('picture-in-picture');
      } catch (e) { toastMsg('Bild im Bild ist hier nicht verfügbar'); }
    }
    async function toggleFull() {
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else if (el.requestFullscreen) {
          await el.requestFullscreen({ navigationUI: 'hide' });
          if (screen.orientation && screen.orientation.lock && video.videoWidth > video.videoHeight) screen.orientation.lock('landscape').catch(() => {});
        } else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      } catch (e) { /* ignore */ }
    }
    const onFs = () => { btn('full').innerHTML = (document.fullscreenElement === el) ? I.exitFull : I.full; };
    document.addEventListener('fullscreenchange', onFs);
    if (!document.pictureInPictureEnabled && !video.webkitSetPresentationMode) btn('pip').hidden = true;

    // ── Gestures: click / tap / double-tap ──
    let lastTap = 0, tapTimer = null;
    el.addEventListener('pointerup', (e) => {
      if (e.target.closest('.p-bar, .p-menu, .p-error')) return;
      if (menu) { closeMenu(); return; }
      const now = Date.now();
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const touch = e.pointerType !== 'mouse';
      if (now - lastTap < 300) {
        clearTimeout(tapTimer); lastTap = 0;
        if (x < 0.35) seekBy(-10);
        else if (x > 0.65) seekBy(10);
        else toggleFull();
        return;
      }
      lastTap = now;
      tapTimer = setTimeout(() => {
        if (!touch) togglePlay();
        else if (el.classList.contains('hide-ui')) showUi();
        else if (x > 0.35 && x < 0.65) togglePlay();
        else if (!video.paused) el.classList.add('hide-ui');
      }, touch ? 260 : 200);
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showUi(); });
    el.addEventListener('mouseleave', () => { if (!video.paused && !menu) el.classList.add('hide-ui'); });

    // ── Keyboard ──
    function onKey(e) {
      if (destroyed) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest && e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
      const k = e.key;
      if (opts.feed && (k === 'ArrowUp' || k === 'ArrowDown' || k === 'j' || k === 'k')) return; // the feed swipes with these
      if (opts.feed && !el.isConnected) return;
      const handled = true;
      if (k === ' ' || k === 'k' || k === 'K') togglePlay();
      else if (k === 'j' || k === 'J' || k === 'ArrowLeft') seekBy(k === 'ArrowLeft' ? -5 : -10);
      else if (k === 'l' || k === 'L' || k === 'ArrowRight') seekBy(k === 'ArrowRight' ? 5 : 10);
      else if (k === 'ArrowUp') { video.volume = Math.min(1, video.volume + .05); video.muted = false; showUi(); }
      else if (k === 'ArrowDown') { video.volume = Math.max(0, video.volume - .05); showUi(); }
      else if (k === 'm' || k === 'M') video.muted = !video.muted;
      else if (k === 'f' || k === 'F') toggleFull();
      else if (k === 'i' || k === 'I') togglePip();
      else if ((k === 'c' || k === 'C') && subs.length) setCaption(activeCaption < 0 ? defaultCaption() : -1);
      else if (k === '>' || k === '<') {
        const i = SPEEDS.indexOf(video.playbackRate);
        const n = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, (i < 0 ? 3 : i) + (k === '>' ? 1 : -1)))];
        video.playbackRate = n; toastMsg('Geschwindigkeit ' + n + '×');
      } else if (/^[0-9]$/.test(k) && video.duration) video.currentTime = video.duration * (+k / 10);
      else if (k === 'Escape' && menu) closeMenu();
      else return;
      if (handled) e.preventDefault();
    }
    document.addEventListener('keydown', onKey);

    // ── Video events ──
    const onMusic = () => { if (!video.paused) pauseByUser(); };
    // ── Background playback (Android app, like Spotify): keep going with the screen off / in other apps ──
    let userPaused = false;
    function pauseByUser() { userPaused = true; video.pause(); }
    const N = window.StrovaNative;
    function nativeSync(playing) {
      if (!N || !N.available || destroyed) return;
      if (!playing && N.owner() !== 'video') return;
      N.update('video', {
        title: data.private ? 'Strova' : data.title, artist: data.private ? 'Video' : data.uploaderName, playing, hasNext: !!opts.onEnded, hasPrev: false,
        // private videos show no picture on the lock screen
        cover: data.private ? '' : (data.thumbnail || (data.id ? `https://i.ytimg.com/vi/${data.id}/hqdefault.jpg` : '')),
        duration: data.live ? 0 : (video.duration || data.duration || 0), position: data.live ? -1 : video.currentTime,
        on: {
          play: () => playSafe(), pause: () => pauseByUser(), next: opts.onEnded ? () => opts.onEnded(true) : null, prev: () => seekBy(-10),
          seek: (s) => { if (s >= 0 && !data.live) { video.currentTime = s; } },
        },
      });
    }
    video.addEventListener('loadedmetadata', () => nativeSync(!video.paused));
    video.addEventListener('seeked', () => { if (N && N.owner() === 'video') nativeSync(!video.paused); });
    video.addEventListener('play', () => { userPaused = false; nativeSync(true); });
    // when the app/tab goes to the background (home button, other app, screen off) the system pauses videos –
    // not a pause by the user, so just keep playing (app, browser and installed web app alike)
    let hiddenAt = document.hidden ? Date.now() : 0;
    const onVis = () => { hiddenAt = document.hidden ? Date.now() : 0; };
    document.addEventListener('visibilitychange', onVis);
    video.addEventListener('pause', () => {
      const bySystem = !userPaused && !video.ended && !destroyed && (document.hidden || (hiddenAt && Date.now() - hiddenAt < 2000));
      if (bySystem) {
        let tries = 0;
        const again = () => {
          if (destroyed || !video.paused || userPaused || video.ended) return;
          video.play().catch(() => { if (++tries < 4) setTimeout(again, 400 * tries); });
        };
        setTimeout(again, 50);
        if (N && N.available && N.owner() === 'video') return;
      }
      nativeSync(false);
    });
    window.addEventListener('strova:music-play', onMusic);
    video.addEventListener('play', () => { window.dispatchEvent(new Event('strova:video-play')); btn('play').innerHTML = I.pause; btn('play').setAttribute('aria-label', 'Pause'); showUi(); });
    video.addEventListener('pause', () => { btn('play').innerHTML = I.play; btn('play').setAttribute('aria-label', 'Abspielen'); showUi(); savePos(); });
    video.addEventListener('waiting', () => el.classList.add('loading'));
    video.addEventListener('playing', () => el.classList.remove('loading'));
    video.addEventListener('canplay', () => el.classList.remove('loading'));
    video.addEventListener('loadedmetadata', () => { progress.setAttribute('aria-valuemax', Math.floor(video.duration || 0)); updateTime(); });
    video.addEventListener('timeupdate', updateTime);
    video.addEventListener('progress', updateBuffer);
    video.addEventListener('volumechange', () => { updateVolume(); try { localStorage.setItem('strova.volume', JSON.stringify({ v: video.volume, m: video.muted })); } catch (e) {} });
    video.addEventListener('ratechange', () => Store.setSetting('defaultSpeed', video.playbackRate));
    video.addEventListener('ended', () => { if (!data.private) Store.setPosition(data.id, 0, 0); if (opts.onEnded) opts.onEnded(); });
    video.addEventListener('error', () => {
      if (hls) return; // handled by hls.js
      fallback(video.currentTime);
    });

    function savePos() { if (Store.settings().resume && !data.live && !data.private) Store.setPosition(data.id, video.currentTime, video.duration); }
    saveTimer = setInterval(() => { if (!video.paused) savePos(); }, 5000);

    // restore volume & speed
    try { const v = JSON.parse(localStorage.getItem('strova.volume') || 'null'); if (v) { video.volume = v.v; video.muted = v.m; } } catch (e) {}
    video.playbackRate = settings.defaultSpeed || 1;
    if (opts.loop) video.loop = true;
    video.defaultPlaybackRate = 1;
    updateVolume();
    if (data.thumbnail) video.poster = data.thumbnail;

    // ── Media Session (lock screen / media keys) ──
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = data.private ? new MediaMetadata({ title: 'Strova', artist: 'Video' }) : new MediaMetadata({ title: data.title, artist: data.uploaderName, artwork: data.thumbnail ? [{ src: data.thumbnail, sizes: '480x360' }] : [] });
        navigator.mediaSession.setActionHandler('play', () => playSafe());
        navigator.mediaSession.setActionHandler('pause', () => pauseByUser());
        navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-10));
        navigator.mediaSession.setActionHandler('seekforward', () => seekBy(10));
        navigator.mediaSession.setActionHandler('nexttrack', opts.onEnded ? () => opts.onEnded(true) : null);
      } catch (e) {}
    }

    // ── SponsorBlock: skip sponsor / intro segments (community data from sponsor.ajay.app) ──
    const SB_NAMES = { sponsor: 'Sponsor', selfpromo: 'Eigenwerbung', interaction: 'Abo-Erinnerung', intro: 'Intro', outro: 'Abspann', preview: 'Vorschau', music_offtopic: 'Nicht-Musik', filler: 'Füller' };
    let segments = [];
    if (settings.sponsorBlock && !data.live && !data.private && (settings.sbCategories || []).length) {
      const cats = encodeURIComponent(JSON.stringify(settings.sbCategories));
      fetch(`https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(data.id)}&categories=${cats}`, { referrerPolicy: 'no-referrer' })
        .then(r => (r.ok ? r.json() : []))
        .then(list => {
          if (destroyed || !Array.isArray(list)) return;
          segments = list.filter(s => s.actionType !== 'full' && s.segment[1] - s.segment[0] > 1)
            .map(s => ({ start: s.segment[0], end: s.segment[1], cat: s.category, done: false }));
          drawSegments();
        }).catch(() => {});
    }
    function drawSegments() {
      const d = video.duration || data.duration;
      if (!d || !segments.length) return;
      el.querySelectorAll('.p-seg').forEach(x => x.remove());
      const track = el.querySelector('.p-track');
      segments.forEach(s => {
        const m = document.createElement('div');
        m.className = 'p-seg';
        m.style.left = (s.start / d) * 100 + '%'; m.style.width = ((s.end - s.start) / d) * 100 + '%';
        track.appendChild(m);
      });
    }
    video.addEventListener('loadedmetadata', drawSegments);
    video.addEventListener('timeupdate', () => {
      if (!segments.length || video.paused) return;
      const t = video.currentTime;
      for (const s of segments) {
        if (!s.done && t >= s.start && t < s.end - 0.5) {
          s.done = true;
          video.currentTime = s.end;
          toastMsg('⏭ ' + (SB_NAMES[s.cat] || 'Abschnitt') + ' übersprungen');
          break;
        }
      }
    });
    video.addEventListener('seeked', () => { segments.forEach(s => { if (video.currentTime < s.start) s.done = false; }); });

    // ── Start ──
    const first = pickInitial();
    if (!first && opts.onFatal) setTimeout(() => opts.onFatal(opts.startAt || 0), 0);
    else if (!first) showError('Keine abspielbaren Streams', data.live ? 'Livestreams werden von dieser Instanz nicht unterstützt.' : 'Probiere eine andere Instanz in den Einstellungen.');
    else load(first, opts.startAt || 0, opts.autoplay !== false);
    if (settings.captions && subs.length) setCaption(defaultCaption());

    return {
      el, video,
      seek(t) { video.currentTime = t; playSafe(); },
      destroy() {
        destroyed = true;
        savePos();
        if (sizeObs) sizeObs.disconnect(); else window.removeEventListener('resize', fitControls);
        if (window.StrovaNative) StrovaNative.stop('video');
        clearInterval(saveTimer); clearTimeout(hideTimer);
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('fullscreenchange', onFs);
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('strova:music-play', onMusic);
        if (document.pictureInPictureElement === video) document.exitPictureInPicture().catch(() => {});
        if (pipWin) { try { pipWin.close(); } catch (e) {} }
        if (canvasPipStop) { if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); canvasPipStop(); }
        subBlobs.forEach(b => URL.revokeObjectURL(b));
        if (hls) hls.destroy();
        clearInterval(syncTimer); audio.pause(); audio.removeAttribute('src');
        if (mse) mse.stop();
        video.removeAttribute('src'); video.load();
        el.remove();
      },
    };
  }

  // ───────── Chunked streaming for the local (YouTube.js) source ─────────
  // YouTube only answers bounded byte ranges for these links, so – like FreeTube's player – we read the MP4's
  // segment index (sidx) and feed the segments one by one into Media Source Extensions.
  const StrovaMSE = (() => {
    const nativeFetch = window.__TAURI__ && window.__TAURI__.http && window.__TAURI__.http.fetch;
    async function get(url, a, b, signal) {
      const u = url + (url.includes('?') ? '&' : '?') + 'range=' + a + '-' + b;
      // Origin '' = send no Origin (the app's own one makes YouTube answer 403)
      const r = nativeFetch ? await nativeFetch(u, { method: 'GET', signal, headers: { Origin: '' } }) : await fetch(u, { signal, referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return new Uint8Array(await r.arrayBuffer());
    }
    function parseSidx(buf, at, indexEnd) {
      const dv = new DataView(buf.buffer, buf.byteOffset + at);
      if (String.fromCharCode(buf[at + 4], buf[at + 5], buf[at + 6], buf[at + 7]) !== 'sidx') {
        const head = String.fromCharCode(...buf.slice(4, 8)); const atTxt = String.fromCharCode(...buf.slice(at + 4, at + 8));
        throw new Error(`kein sidx (Länge ${buf.length}, Index ab ${at}, Anfang "${head}", an Stelle "${atTxt}")`);
      }
      const version = dv.getUint8(8);
      const timescale = dv.getUint32(16);
      let p = 20, time, first;
      if (version === 0) { time = dv.getUint32(p); first = dv.getUint32(p + 4); p += 8; }
      else { time = Number(dv.getBigUint64(p)); first = Number(dv.getBigUint64(p + 8)); p += 16; }
      p += 2; const count = dv.getUint16(p); p += 2;
      let offset = indexEnd + 1 + first;
      const segs = [];
      for (let k = 0; k < count; k++) {
        const size = dv.getUint32(p) & 0x7fffffff, dur = dv.getUint32(p + 4); p += 12;
        segs.push({ start: offset, end: offset + size - 1, t: time / timescale, d: dur / timescale });
        offset += size; time += dur;
      }
      return segs;
    }
    function attach(video, tracks, opts) {
      const ms = new MediaSource();
      const ctrl = new AbortController();
      let stopped = false, timer = null;
      video.src = URL.createObjectURL(ms);
      if (opts.at) video.addEventListener('loadedmetadata', () => { video.currentTime = opts.at; }, { once: true });
      const list = [tracks.v, tracks.a].filter(Boolean).map(t => ({ t, sb: null, segs: [], next: 0, busy: false, done: false }));
      const append = (sb, data) => new Promise((res, rej) => {
        const ok = () => { sb.removeEventListener('updateend', ok); sb.removeEventListener('error', bad); res(); };
        const bad = () => { sb.removeEventListener('updateend', ok); sb.removeEventListener('error', bad); rej(new Error('append')); };
        sb.addEventListener('updateend', ok); sb.addEventListener('error', bad);
        sb.appendBuffer(data);
      });
      const segAt = (tr, time) => { const k = tr.segs.findIndex(s => time < s.t + s.d); return k < 0 ? tr.segs.length : k; };
      const bufferedAhead = (sb) => { const t = video.currentTime; for (let k = 0; k < sb.buffered.length; k++) if (sb.buffered.start(k) <= t + 0.3 && sb.buffered.end(k) > t) return sb.buffered.end(k) - t; return 0; };
      async function pump(tr) {
        if (stopped || tr.busy || tr.done) return;
        if (bufferedAhead(tr.sb) > 30 || tr.next >= tr.segs.length) { if (tr.next >= tr.segs.length && !tr.done) { tr.done = true; finish(); } return; }
        tr.busy = true;
        try {
          const s = tr.segs[tr.next];
          let data;
          for (let tries = 0; ; tries++) { try { data = await get(tr.t.url, s.start, s.end, ctrl.signal); break; } catch (e) { if (stopped || tries >= 2) throw e; await new Promise(r => setTimeout(r, 800)); } }
          if (stopped) return;
          // keep memory low: drop what is far behind
          if (tr.sb.buffered.length && video.currentTime - tr.sb.buffered.start(0) > 90 && !tr.sb.updating) await new Promise(r => { tr.sb.addEventListener('updateend', r, { once: true }); tr.sb.remove(0, video.currentTime - 60); });
          await append(tr.sb, data);
          tr.next++;
        } catch (e) { if (window.__diagErrs) window.__diagErrs.push('MSE Teil: ' + (e && e.message || e)); if (!stopped) { stop(); opts.onError && opts.onError(e); } }
        finally { tr.busy = false; }
      }
      function finish() { if (list.every(tr => tr.done) && ms.readyState === 'open' && !list.some(tr => tr.sb.updating)) { try { ms.endOfStream(); } catch (e) {} } }
      function onSeek() { list.forEach(tr => { tr.done = false; tr.next = segAt(tr, video.currentTime); }); list.forEach(pump); }
      ms.addEventListener('sourceopen', async () => {
        try {
          if (opts.duration) ms.duration = opts.duration;
          await Promise.all(list.map(async (tr) => {
            const t = tr.t;
            tr.sb = ms.addSourceBuffer(`${t.mimeType}; codecs="${t.codec}"`);
            const head = await get(t.url, 0, t.index[1], ctrl.signal);
            tr.segs = parseSidx(head, t.index[0], t.index[1]);
            await append(tr.sb, head.slice(0, t.init[1] + 1));
            tr.next = segAt(tr, opts.at || 0);
          }));
          if (stopped) return;
          list.forEach(pump);
          timer = setInterval(() => list.forEach(pump), 400);
          video.addEventListener('seeking', onSeek);
        } catch (e) { if (window.__diagErrs) window.__diagErrs.push('MSE start: ' + (e && e.message || e)); if (!stopped) { stop(); opts.onError && opts.onError(e); } }
      }, { once: true });
      function stop() { stopped = true; clearInterval(timer); ctrl.abort(); video.removeEventListener('seeking', onSeek); }
      return { stop };
    }
    return { attach, parseSidx };
  })();
  window.StrovaMSE = StrovaMSE;

  window.StrovaPlayer = { create, fmt };
})();
