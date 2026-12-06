/* Strova – privater Bereich (18+): Pornhub, xHamster, YouPorn und RedTube im eigenen Strova-Player, Eporner
   über seine offene Schnittstelle und den offiziellen Einbett-Player. Hetero/Lesbisch/Gay, Kategorien, gemerkte Suchen.
   Standardmäßig aus (Einstellungen), optional mit Passwort gesperrt. Kein Verlauf, keine Fortsetzen-Punkte,
   neutrale Anzeige auf dem Sperrbildschirm. Alles außer Eporner braucht native Anfragen (Desktop- und Android-App). */
(function (root) {
  'use strict';
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
  const PH = 'https://www.pornhub.com';
  const PH_HEAD = { 'User-Agent': UA, Referer: PH + '/', Cookie: 'age_verified=1; accessAgeDisclaimerPH=1; accessAgeDisclaimerUK=1; accessPH=1; platform=pc' };
  const XH_HOSTS = ['https://xhamster.com', 'https://xhamster.desi', 'https://xhamster2.com'];
  const XH_HEAD = { 'User-Agent': UA };

  // ───────── Parsing (pure functions, also tested with Node) ─────────
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#039': "'", nbsp: ' ' };
  const unent = (s) => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m;
  });
  /** Returns the JSON object/array that starts at s[from] ('{' or '['), respecting strings. */
  function balanced(s, from) {
    const open = s[from], close = open === '[' ? ']' : '}';
    let d = 0, inS = false, esc = false;
    for (let i = from; i < s.length; i++) {
      const c = s[i];
      if (inS) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inS = false; continue; }
      if (c === '"') inS = true; else if (c === open) d++; else if (c === close) { d--; if (!d) return s.slice(from, i + 1); }
    }
    return null;
  }
  function jsonAfter(s, marker, opener) {
    const k = s.indexOf(marker); if (k < 0) return null;
    const j = s.indexOf(opener || '{', k + marker.length); if (j < 0) return null;
    try { return JSON.parse(balanced(s, j)); } catch (e) { return null; }
  }
  const toSec = (t) => String(t || '').trim().split(':').reduce((a, x) => a * 60 + (parseInt(x, 10) || 0), 0);
  const kNum = (t) => { const m = String(t || '').trim().match(/^([\d.,]+)\s*([KMB])?/i); if (!m) return null; const n = parseFloat(m[1].replace(',', '.')); return Math.round(n * ({ k: 1e3, m: 1e6, b: 1e9 }[(m[2] || '').toLowerCase()] || 1)); };
  const attr = (block, name) => { const m = block.match(new RegExp('\\s' + name + '="([^"]*)"')); return m ? unent(m[1]) : ''; };

  /** Pornhub list page (search, categories, related) → [{id, title, thumbnail, duration, uploaderName, views}] */
  function phList(html) {
    const out = [], seen = new Set();
    const parts = String(html).split(/<li\s[^>]*?class="[^"]*pcVideoListItem/);
    for (let k = 1; k < parts.length; k++) {
      const b = parts[k].slice(0, 6000);
      const id = (b.match(/data-video-vkey="([^"]+)"/) || [])[1];
      if (!id || seen.has(id)) continue;
      const img = (b.match(/<img[^>]*>/) || [''])[0];
      const thumb = [attr(img, 'data-mediumthumb'), attr(img, 'data-image'), attr(img, 'data-src'), attr(img, 'src')].find(u => /^https:/.test(u)) || '';
      const title = attr(img, 'alt') || attr(b.match(/<a[^>]*linkVideoThumb[^>]*>/) ? b.match(/<a[^>]*linkVideoThumb[^>]*>/)[0] : '', 'title') || attr(img, 'title');
      if (!title) continue;
      const user = b.match(/usernameWrap[\s\S]*?<a[^>]*>([^<]+)<\/a>/);
      const views = b.match(/class="views"><var>([^<]+)<\/var>/);
      seen.add(id);
      out.push({ id, title, thumbnail: thumb, duration: toSec((b.match(/<var class="[^"]*\bduration\b[^"]*"[^>]*>\s*([\d:]+)\s*<\/var>/) || [])[1]), uploaderName: user ? unent(user[1]).trim() : '', views: views ? kNum(views[1]) : null });
    }
    return out;
  }

  /** Pornhub video page → {title, duration, thumbnail, uploaderName, hls: [{quality, url}]} */
  function phVideo(html) {
    const s = String(html);
    const defs = jsonAfter(s, '"mediaDefinitions":', '[') || [];
    const hls = defs.filter(d => d && d.format === 'hls' && typeof d.videoUrl === 'string' && d.videoUrl)
      .map(d => ({ quality: parseInt(d.quality, 10) || parseInt(d.height, 10) || 0, height: d.height, width: d.width, url: d.videoUrl }))
      .sort((a, b) => b.quality - a.quality);
    const str = (key) => { const m = s.match(new RegExp('"' + key + '":"((?:[^"\\\\]|\\\\.)*)"')); if (!m) return ''; try { return JSON.parse('"' + m[1] + '"'); } catch (e) { return m[1]; } };
    const user = s.match(/class="usernameWrap[^"]*"[\s\S]*?<a[^>]*>([^<]+)<\/a>/);
    return { title: unent(str('video_title')), duration: parseInt((s.match(/"video_duration":"?(\d+)/) || [])[1], 10) || 0, thumbnail: str('image_url'), uploaderName: user ? unent(user[1]).trim() : '', hls };
  }

  // xHamster hides its stream links behind a small XOR scrambler (byte 0 = algorithm, 1-4 = seed)
  const i32 = (x) => x | 0;
  const XH_ALGO = {
    1: (g) => (g.s = i32(Math.imul(g.s, 1664525) + 1013904223)),
    2: (g) => { let s = g.s; s = i32(s ^ (s << 13)); s = i32(s ^ (s >>> 17)); s = g.s = i32(s ^ (s << 5)); return s; },
    3: (g) => { let s = g.s = i32(g.s + 0x9e3779b9); s = i32(s ^ (s >>> 16)); s = Math.imul(s, 0x85ebca77); s = i32(s ^ (s >>> 13)); s = Math.imul(s, 0xc2b2ae3d); return i32(s ^ (s >>> 16)); },
    4: (g) => { let s = g.s = i32(g.s + 0x6d2b79f5); s = i32((s << 7) | (s >>> 25)); s = i32(s + 0x9e3779b9); s = i32(s ^ (s >>> 11)); return Math.imul(s, 0x27d4eb2d); },
    5: (g) => { let s = g.s; s = i32(s ^ (s << 7)); s = i32(s ^ (s >>> 9)); s = i32(s ^ (s << 8)); s = g.s = i32(s + 0xa5a5a5a5); return s; },
    6: (g) => { const s = g.s = i32(Math.imul(g.s, 0x2c9277b5) + 0xac564b05); const s2 = i32(s ^ (s >>> 18)); return i32(s2 >>> ((s >>> 27) & 31)); },
    7: (g) => { const s = g.s = i32(g.s + 0x9e3779b9); let e = i32(s ^ (s << 5)); e = Math.imul(e, 0x7feb352d); e = i32(e ^ (e >>> 15)); return Math.imul(e, 0x846ca68b); },
  };
  function xhUrl(v) {
    if (!v || typeof v !== 'string') return '';
    if (/^https?:\/\//.test(v)) return v;
    if (!/^[0-9a-f]+$/i.test(v) || v.length < 12) return '';
    const b = v.match(/../g).map(h => parseInt(h, 16));
    const algo = XH_ALGO[b[0]]; if (!algo) return '';
    const g = { s: i32(b[1] | (b[2] << 8) | (b[3] << 16) | (b[4] << 24)) };
    let out = '';
    for (let k = 5; k < b.length; k++) out += String.fromCharCode(b[k] ^ (algo(g) & 0xff));
    return /^https?:\/\//.test(out) ? out : '';
  }
  const xhInitials = (html) => jsonAfter(String(html), 'window.initials', '{');
  const xhIdOf = (pageURL) => { const m = String(pageURL || '').match(/\/videos\/([^/?#]+)/); return m ? m[1] : ''; };
  function xhItem(v) {
    const id = xhIdOf(v && v.pageURL);
    if (!id || !v.title) return null;
    return { id, title: unent(v.title), thumbnail: v.thumbURL || v.imageURL || '', duration: v.duration || 0, uploaderName: (v.landing && v.landing.name) || '', views: v.views != null ? v.views : null };
  }
  /** xHamster page → every list of video thumbs (main list first), shorts skipped */
  function xhList(htmlOrInitials, skipId) {
    const o = typeof htmlOrInitials === 'string' ? xhInitials(htmlOrInitials) : htmlOrInitials;
    const out = [], seen = new Set(skipId ? [skipId] : []);
    const walk = (x, depth) => {
      if (!x || typeof x !== 'object' || depth > 12) return;
      if (Array.isArray(x.videoThumbProps)) x.videoThumbProps.forEach(v => { const it = xhItem(v); if (it && !seen.has(it.id)) { seen.add(it.id); out.push(it); } });
      for (const k in x) if (k !== 'videoThumbProps') walk(x[k], depth + 1);
    };
    walk(o, 0);
    return out;
  }
  /** xHamster video page → {title, duration, thumbnail, uploaderName, hls, related} */
  function xhVideo(html) {
    const o = xhInitials(html) || {};
    const src = (o.xplayerSettings && o.xplayerSettings.sources) || {};
    const h = (src.hls && (src.hls.h264 || src.hls.av1)) || {};
    const hls = [xhUrl(h.url), xhUrl(h.fallback)].filter(Boolean);
    const m = o.videoModel || {};
    const author = m.author || {};
    return { title: unent(m.title || m.titleLocalized || ''), duration: m.duration || 0, thumbnail: m.thumbURL || (o.xplayerSettings && o.xplayerSettings.poster && o.xplayerSettings.poster.url) || '', uploaderName: author.name || '', hls, related: xhList(o, xhIdOf(m.pageURL)) };
  }

  /** Several single-quality HLS playlists → one master playlist (lets hls.js switch quality itself). */
  function mergeMasters(items) {
    const lines = ['#EXTM3U', '#EXT-X-VERSION:3'];
    items.forEach(({ text, url, quality }) => {
      const rows = String(text).split(/\r?\n/);
      for (let k = 0; k < rows.length; k++) {
        if (!/^#EXT-X-STREAM-INF:/.test(rows[k])) continue;
        let uri = rows[k + 1] || ''; for (let j = k + 1; j < rows.length && (!uri || uri[0] === '#'); j++) uri = rows[j];
        if (!uri || uri[0] === '#') continue;
        let inf = rows[k];
        if (!/RESOLUTION=/.test(inf) && quality) inf += ',RESOLUTION=' + Math.round(quality * 16 / 9) + 'x' + quality;
        lines.push(inf, new URL(uri.trim(), url).href);
        break;
      }
    });
    return lines.length > 2 ? lines.join('\n') + '\n' : '';
  }

  /** Eporner API (search or single video) → [{id, title, thumbnail, duration, uploaderName, views, keywords}] */
  function epItem(v) {
    if (!v || !v.id || !v.title) return null;
    const th = (v.default_thumb && v.default_thumb.src) || (Array.isArray(v.thumbs) && v.thumbs[0] && v.thumbs[0].src) || '';
    return { id: String(v.id), title: unent(v.title), thumbnail: th, duration: v.length_sec || toSec(v.length_min), uploaderName: '', views: v.views != null ? v.views : null, keywords: String(v.keywords || '') };
  }
  const epList = (j) => ((j && j.videos) || []).map(epItem).filter(Boolean);

  /** YouPorn / RedTube list page (same network as Pornhub) → [{id, title, thumbnail, duration, uploaderName}] */
  function ayList(html) {
    const out = [], seen = new Set();
    const parts = String(html).split(/(?=<(?:article|li)\s[^>]*?data-video-id="\d+")/);
    for (let k = 1; k < parts.length; k++) {
      const b = parts[k].slice(0, 7000);
      const head = (b.match(/^<[^>]*>/) || [''])[0];
      // the link holds the id of the watch page (YouPorn's data-video-id is sometimes a different, internal one)
      const link = b.match(/<a\s[^>]*href="(?:https:\/\/[^"/]+)?\/(?:watch\/)?(\d+)(?:[/?"])/);
      const id = link ? link[1] : attr(head, 'data-video-id');
      if (!id || seen.has(id)) continue;
      const img = (b.match(/<img[^>]*>/) || [''])[0];
      const thumb = [attr(img, 'data-o_thumb'), attr(img, 'data-poster'), attr(img, 'data-src'), attr(img, 'src')].find(u => /^https:/.test(u)) || '';
      const title = attr(head, 'aria-label') || attr(img, 'alt') || ((b.match(/video-title-text[^>]*>\s*(?:<span>)?([^<]+)/) || [])[1] || '');
      if (!title.trim()) continue;
      seen.add(id);
      out.push({ id, title: unent(title).trim(), thumbnail: thumb, duration: toSec((b.match(/tm_video_duration[^>]*>(?:\s*<span>)?\s*([\d:]+)/) || [])[1]), uploaderName: attr(head, 'data-uploader-name'), views: null });
    }
    return out;
  }
  /** YouPorn / RedTube video page → {title, duration, thumbnail, uploaderName, hls: [{url}]} (url = list of qualities as JSON) */
  function ayVideo(html) {
    const v = phVideo(html);
    const mp4 = (jsonAfter(String(html), '"mediaDefinitions":', '[') || []).find(d => d && d.format === 'mp4' && typeof d.videoUrl === 'string' && d.videoUrl);
    v.mp4 = mp4 ? mp4.videoUrl : ''; // some videos only come as MP4 files
    if (!v.uploaderName) {
      const s = String(html);
      const m = s.match(/video-infobox-link[^>]*>([^<]+)</) || s.match(/"author":"((?:[^"\\]|\\.)*)"/);
      v.uploaderName = m ? unent(m[1]).trim() : '';
    }
    return v;
  }

  const parse = { phList, phVideo, xhList, xhVideo, xhUrl, mergeMasters, balanced, unent, epItem, epList, ayList, ayVideo };
  if (typeof module !== 'undefined' && module.exports) { module.exports = parse; }
  if (typeof window === 'undefined') return;

  // ───────── Native network (no browser limits; Referer/Cookie allowed) ─────────
  const tauriFetch = root.__TAURI__ && root.__TAURI__.http && root.__TAURI__.http.fetch;
  const cap = root.Capacitor;
  const isAndroid = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.nativePromise);
  const native = !!tauriFetch || isAndroid;
  const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); return u; };

  /** GET with native HTTP. type: 'text' | 'bytes'. Returns {status, url, data}. */
  async function nget(url, { headers = {}, type = 'text', signal, timeout = 20000 } = {}) {
    if (/^(blob|data):/.test(url)) {
      const r = await fetch(url, { signal });
      return { status: r.status, url, data: type === 'bytes' ? new Uint8Array(await r.arrayBuffer()) : await r.text() };
    }
    if (tauriFetch) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      const stop = () => ctrl.abort();
      if (signal) { if (signal.aborted) ctrl.abort(); else signal.addEventListener('abort', stop, { once: true }); }
      try {
        const r = await tauriFetch(url, { method: 'GET', headers: Object.assign({ Origin: '' }, headers), signal: ctrl.signal });
        return { status: r.status, url: r.url || url, data: type === 'bytes' ? new Uint8Array(await r.arrayBuffer()) : await r.text() };
      } finally { clearTimeout(timer); if (signal) signal.removeEventListener('abort', stop); }
    }
    if (isAndroid) {
      const res = await Promise.race([
        cap.nativePromise('CapacitorHttp', 'request', { url, method: 'GET', headers, responseType: type === 'bytes' ? 'arraybuffer' : 'text', connectTimeout: timeout, readTimeout: timeout }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung')), timeout + 1000)),
      ]);
      if (signal && signal.aborted) throw new DOMException('aborted', 'AbortError');
      let data = res.data;
      if (type === 'bytes') data = typeof data === 'string' ? b64ToBytes(data) : new Uint8Array(data || []);
      else if (typeof data !== 'string') data = JSON.stringify(data);
      return { status: res.status, url: res.url || url, data };
    }
    const r = await fetch(url, { signal, referrerPolicy: 'no-referrer' });
    return { status: r.status, url: r.url || url, data: type === 'bytes' ? new Uint8Array(await r.arrayBuffer()) : await r.text() };
  }
  async function getPage(url, headers) {
    const r = await nget(url, { headers });
    if (r.status === 404) throw new Error('Nicht gefunden (404)');
    if (r.status >= 400) throw new Error('Server antwortet mit Fehler ' + r.status);
    return r.data;
  }

  /** hls.js loader that loads playlists and segments natively with the Pornhub Referer. */
  function makeLoader(headers) {
    return class NativeLoader {
      constructor() { this.context = null; this.ctrl = null; this.timer = null; this.stats = NativeLoader.blankStats(); }
      static blankStats() { return { aborted: false, loaded: 0, retry: 0, total: 0, chunkCount: 0, bwEstimate: 0, loading: { start: 0, first: 0, end: 0 }, parsing: { start: 0, end: 0 }, buffering: { start: 0, first: 0, end: 0 } }; }
      load(context, config, callbacks) {
        this.context = context; this.stats = NativeLoader.blankStats();
        const stats = this.stats; stats.loading.start = performance.now();
        const ctrl = this.ctrl = new AbortController();
        const h = Object.assign({}, headers);
        if (context.rangeEnd) h.Range = 'bytes=' + (context.rangeStart || 0) + '-' + (context.rangeEnd - 1);
        const policy = (config && config.loadPolicy) || {};
        const ms = policy.maxLoadTimeMs || policy.maxTimeToFirstByteMs || (config && config.timeout) || 20000;
        let finished = false;
        this.timer = setTimeout(() => { if (finished) return; finished = true; ctrl.abort(); callbacks.onTimeout(stats, context, null); }, ms);
        const bytes = context.responseType === 'arraybuffer';
        nget(context.url, { headers: h, type: bytes ? 'bytes' : 'text', signal: ctrl.signal, timeout: ms }).then(r => {
          if (finished || stats.aborted) return;
          finished = true; clearTimeout(this.timer);
          if (r.status < 200 || r.status >= 300) { callbacks.onError({ code: r.status, text: 'HTTP ' + r.status }, context, null, stats); return; }
          const data = bytes ? r.data.buffer.slice(r.data.byteOffset, r.data.byteOffset + r.data.byteLength) : r.data;
          const len = bytes ? data.byteLength : data.length;
          stats.loading.first = stats.loading.end = performance.now();
          stats.loaded = stats.total = len; stats.chunkCount = 1;
          callbacks.onSuccess({ url: r.url && !/^(blob|data):/.test(context.url) ? r.url : context.url, data, code: r.status }, stats, context, null);
        }).catch(err => {
          if (finished || stats.aborted) return;
          finished = true; clearTimeout(this.timer);
          callbacks.onError({ code: 0, text: String(err && err.message || err) }, context, null, stats);
        });
      }
      abort() { this.stats.aborted = true; clearTimeout(this.timer); if (this.ctrl) this.ctrl.abort(); }
      destroy() { this.abort(); this.context = null; }
    };
  }

  // ───────── Sources ─────────
  let xhBase = XH_HOSTS[0];
  async function xhGet(path) {
    let last;
    for (const base of [xhBase, ...XH_HOSTS.filter(h => h !== xhBase)]) {
      try { const html = await getPage(base + path, XH_HEAD); if (html.includes('window.initials')) { xhBase = base; return html; } last = new Error('Seite ohne Inhalt'); }
      catch (e) { last = e; }
    }
    throw last || new Error('xHamster nicht erreichbar');
  }
  /** Fetches every single-quality HLS playlist (≤ 1080p) and merges them into one master playlist (blob URL). */
  async function mergedHls(defs, headers) {
    const seen = new Set();
    const pick = defs.filter(d => d.quality <= 1080 && !seen.has(d.quality) && seen.add(d.quality));
    const masters = await Promise.all(pick.map(d => nget(d.url, { headers }).then(r => (r.status === 200 && /#EXTM3U/.test(r.data) ? { text: r.data, url: r.url || d.url, quality: d.quality } : null)).catch(() => null)));
    const merged = mergeMasters(masters.filter(Boolean));
    return merged ? URL.createObjectURL(new Blob([merged], { type: 'application/vnd.apple.mpegurl' })) : '';
  }
  /** YouPorn and RedTube work like Pornhub: list pages in HTML, the video page names a JSON list of HLS qualities. */
  function ayloSource(name, base, urls) {
    const head = { 'User-Agent': UA, Referer: base + '/', Cookie: 'age_verified=1; platform=pc' };
    return {
      name,
      sorts: [['mv', 'Beliebt'], ['tr', 'Top bewertet'], ['new', 'Neu']],
      async list(o) { return ayList(await getPage(base + urls.list(o), head)); },
      async video(id) {
        const html = await getPage(base + urls.watch(id), head);
        const v = ayVideo(html);
        if (!v.hls.length && !v.mp4) throw new Error(/mediaDefinitions/.test(html) ? 'Kein Stream gefunden' : 'Dieses Video ist nicht (mehr) verfügbar');
        const related = ayList(html).filter(x => x.id !== id).slice(0, 24);
        const remote = async (url) => { const r = await nget(new URL(url, base).href, { headers: head }); const j = JSON.parse(r.data); return Array.isArray(j) ? j : []; };
        let lastErr = null;
        for (let attempt = 0; attempt < 2 && v.hls.length; attempt++) {
          let defs = [];
          try {
            defs = (await remote(v.hls[0].url)).filter(d => d && d.format === 'hls' && d.videoUrl).map(d => ({ quality: parseInt(d.quality, 10) || 0, url: d.videoUrl })).sort((a, b) => b.quality - a.quality);
          } catch (e) { lastErr = e; continue; }
          if (!defs.length) { lastErr = new Error('Kein Stream gefunden'); continue; }
          const hls = await mergedHls(defs, head);
          if (!hls) { lastErr = new Error(`Der ${name}-Server hat den Stream abgelehnt – bitte erneut versuchen`); continue; }
          return { title: v.title, duration: v.duration, thumbnail: v.thumbnail, uploaderName: v.uploaderName, hls, blob: hls, loader: makeLoader(head), related, thumbHeaders: head };
        }
        // fallback: plain MP4 files (the CDN allows them without Referer)
        if (v.mp4) {
          try {
            const seen = new Set();
            const videoStreams = (await remote(v.mp4)).filter(d => d && d.videoUrl && d.format === 'mp4')
              .map(d => ({ quality: (parseInt(d.quality, 10) || 0) + 'p', url: d.videoUrl, mimeType: 'video/mp4', videoOnly: false }))
              .filter(s => parseInt(s.quality, 10) <= 1080 && !seen.has(s.quality) && seen.add(s.quality));
            if (videoStreams.length) return { title: v.title, duration: v.duration, thumbnail: v.thumbnail, uploaderName: v.uploaderName, hls: '', videoStreams, loader: null, related, thumbHeaders: head };
          } catch (e) { lastErr = e; }
        }
        throw lastErr || new Error('Kein Stream gefunden');
      },
      thumbHeaders: head, // the image CDN wants the site as Referer

      page: (id) => base + urls.watch(id),
    };
  }
  const qs = (path, params) => { const p = Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&'); return p ? path + (path.includes('?') ? '&' : '?') + p : path; };
  const pg = (page) => (page > 1 ? page : null);
  const EP = 'https://www.eporner.com';
  async function epApi(path, query) {
    const url = EP + '/api/v2/video/' + path + '?' + new URLSearchParams(Object.assign({ thumbsize: 'big', format: 'json' }, query));
    const r = await fetch(url, { referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error('Server antwortet mit Fehler ' + r.status);
    return r.json();
  }
  const SOURCES = {
    ph: {
      name: 'Pornhub',
      sorts: [['mv', 'Beliebt'], ['tr', 'Top bewertet'], ['cm', 'Neu']],
      async list({ q, sort, page, gay }) {
        const p = page > 1 ? '&page=' + page : '';
        const g = gay ? '/gay' : '';
        // "lesbian" alone → Pornhub's own lesbian category (better than the search)
        const c = !gay && q === 'lesbian' ? 'c=27&' : '';
        const url = q && !c ? `${PH}${g}/video/search?search=${encodeURIComponent(q)}${p}`
          : sort === 'cm' ? `${PH}${g}/video?${c}o=cm${p}` : `${PH}${g}/video?${c}o=${sort === 'tr' ? 'tr' : 'mv'}&t=w${p}`;
        const html = await getPage(url, PH_HEAD);
        // the page header carries a menu of "hottest" videos → only read the real result list
        let at = html.indexOf('id="videoSearchResult"');
        if (at < 0) at = html.indexOf('id="videoCategory"');
        const end = at >= 0 ? html.indexOf('id="bottomVideos"', at) : -1;
        const list = phList(at >= 0 ? html.slice(at, end > at ? end : undefined) : html);
        if (!list.length && /leastFactor|RNKEY/.test(html)) throw new Error('Pornhub hat eine Sicherheitsabfrage geschickt – bitte gleich noch einmal versuchen');
        return list;
      },
      async video(id) {
        // Pornhub hands out links on two CDNs; now and then one of them refuses them → load the page again (max. 3×)
        let lastErr = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          const html = await getPage(`${PH}/view_video.php?viewkey=${encodeURIComponent(id)}`, PH_HEAD);
          const v = phVideo(html);
          if (!v.hls.length) {
            if (/leastFactor|RNKEY/.test(html)) { lastErr = new Error('Pornhub hat eine Sicherheitsabfrage geschickt – bitte gleich noch einmal versuchen'); continue; }
            throw new Error(/mediaDefinitions/.test(html) ? 'Kein Stream gefunden' : 'Dieses Video ist nicht (mehr) verfügbar');
          }
          // one master playlist with every quality → adaptive quality in the Strova player
          const hls = await mergedHls(v.hls, PH_HEAD);
          if (!hls) { lastErr = new Error('Der Pornhub-Server hat den Stream abgelehnt – bitte erneut versuchen'); continue; }
          return { title: v.title, duration: v.duration, thumbnail: v.thumbnail, uploaderName: v.uploaderName, hls, blob: hls, loader: makeLoader(PH_HEAD), related: phList(html).filter(x => x.id !== id).slice(0, 24), thumbHeaders: PH_HEAD };
        }
        throw lastErr || new Error('Kein Stream gefunden');
      },
      thumbHeaders: PH_HEAD,
      page: (id) => `${PH}/view_video.php?viewkey=${id}`,
    },
    xh: {
      name: 'xHamster',
      sorts: [['best', 'Beliebt'], ['new', 'Neu'], ['home', 'Empfohlen']],
      async list({ q, sort, page, gay }) {
        const p = page > 1 ? (q ? '?page=' + page : '/' + page) : '';
        const path = q ? '/search/' + encodeURIComponent(q) + p : sort === 'new' ? '/newest' + p : sort === 'home' ? (page > 1 ? '/' + page : (gay ? '' : '/')) : '/best/weekly' + p;
        return xhList(await xhGet((gay ? '/gay' : '') + path));
      },
      async video(id) {
        const v = xhVideo(await xhGet('/videos/' + encodeURIComponent(id)));
        if (!v.hls.length) throw new Error('Kein Stream gefunden – das Video ist evtl. nicht mehr verfügbar');
        return { title: v.title, duration: v.duration, thumbnail: v.thumbnail, uploaderName: v.uploaderName, hls: v.hls[0], loader: null, related: v.related.slice(0, 24), thumbHeaders: null };
      },
      thumbHeaders: null,
      page: (id) => `${xhBase}/videos/${id}`,
    },
    ep: {
      name: 'Eporner',
      web: true, // open API (CORS) + official embed player → works in the browser too
      sorts: [['top-weekly', 'Beliebt'], ['top-rated', 'Top bewertet'], ['latest', 'Neu']],
      async list({ q, sort, page, gay }) {
        return epList(await epApi('search/', { query: q || 'all', per_page: 36, page: page || 1, order: q ? 'top-weekly' : (sort || 'top-weekly'), lq: 1, gay: gay ? 2 : 0 })); // 'top-weekly' gives the most fitting hits for searches
      },
      async video(id) {
        const v = epItem(await epApi('id/', { id }));
        if (!v) throw new Error('Dieses Video ist nicht (mehr) verfügbar');
        // related: same keywords (and the same section)
        const kw = v.keywords.split(',').map(x => x.trim()).filter(Boolean).slice(0, 2).join(' ');
        const related = kw ? await epApi('search/', { query: kw, per_page: 25, order: 'most-popular', lq: 1, gay: mode() === 'gay' ? 2 : 0 }).then(epList).catch(() => []) : [];
        return { title: v.title, duration: v.duration, thumbnail: v.thumbnail, uploaderName: '', embed: `${EP}/embed/${encodeURIComponent(id)}/`, related: related.filter(x => x.id !== id).slice(0, 24), thumbHeaders: null };
      },
      thumbHeaders: null,
      page: (id) => `${EP}/video-${id}/`,
    },
    yp: ayloSource('YouPorn', 'https://www.youporn.com', {
      list: ({ q, sort, page, gay }) => {
        const g = gay ? '/gay' : '';
        if (q) return qs(g + '/search/', { query: q, page: pg(page) });
        return qs(g + (sort === 'tr' ? '/top_rated/' : sort === 'new' ? '/browse/time/' : '/most_viewed/'), { page: pg(page) });
      },
      watch: (id) => `/watch/${encodeURIComponent(id)}/`,
    }),
    rt: ayloSource('RedTube', 'https://www.redtube.com', {
      list: ({ q, sort, page, gay }) => {
        if (q) return qs(gay ? '/gay' : '/', { search: q, page: pg(page) });
        if (gay) return qs('/gay', { sorting: sort === 'tr' ? 'rating' : sort === 'new' ? 'newest' : 'mostviewed', period: sort === 'new' ? null : 'weekly', page: pg(page) });
        return qs(sort === 'tr' ? '/top' : sort === 'new' ? '/newest' : '/mostviewed', { period: sort === 'new' ? null : 'weekly', page: pg(page) });
      },
      watch: (id) => '/' + encodeURIComponent(id),
    }),
  };
  /** Sources usable here: everything in the apps, only the open ones in the browser. */
  const available = () => Object.keys(SOURCES).filter(k => native || SOURCES[k].web);

  // ───────── Thumbnails that need a Referer → loaded natively, shown as blob ─────────
  const thumbCache = new Map();
  let thumbQueue = [], thumbBusy = 0, observer = null;
  function thumbPump() {
    while (thumbBusy < 6 && thumbQueue.length) {
      const { img, url, headers } = thumbQueue.shift();
      if (!img.isConnected) continue;
      thumbBusy++;
      loadThumb(url, headers).then(src => { if (src && img.isConnected) img.src = src; }).finally(() => { thumbBusy--; thumbPump(); });
    }
  }
  async function loadThumb(url, headers) {
    if (thumbCache.has(url)) return thumbCache.get(url);
    try {
      const r = await nget(url, { headers, type: 'bytes', timeout: 15000 });
      if (r.status !== 200) return null;
      const src = URL.createObjectURL(new Blob([r.data], { type: /\.webp/.test(url) ? 'image/webp' : /\.png/.test(url) ? 'image/png' : 'image/jpeg' }));
      thumbCache.set(url, src);
      if (thumbCache.size > 400) { const [k, v] = thumbCache.entries().next().value; URL.revokeObjectURL(v); thumbCache.delete(k); }
      return src;
    } catch (e) { return null; }
  }
  function watchThumbs(scope, headers) {
    const imgs = [...scope.querySelectorAll('img[data-nthumb]')];
    imgs.forEach(img => { if (!headers) { img.src = img.dataset.nthumb; img.removeAttribute('data-nthumb'); } });
    if (!headers) return;
    if (!observer) observer = new IntersectionObserver((entries) => entries.forEach(e => {
      if (!e.isIntersecting) return;
      observer.unobserve(e.target);
      thumbQueue.push({ img: e.target, url: e.target.dataset.nthumb, headers: JSON.parse(e.target.dataset.nhead || '{}') });
      e.target.removeAttribute('data-nthumb');
      thumbPump();
    }), { rootMargin: '400px' });
    imgs.forEach(img => { img.dataset.nhead = JSON.stringify(headers); observer.observe(img); });
  }

  // ───────── Password (PBKDF2, only a salted hash is stored) ─────────
  const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function hashPass(pass, saltHex) {
    if (!root.crypto || !crypto.subtle) throw new Error('Verschlüsselung in diesem Fenster nicht verfügbar');
    const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256));
  }
  const Lock = {
    has() { const p = Store.settings().privatePass; return !!(p && p.hash && p.salt); },
    async check(pass) { const p = Store.settings().privatePass; if (!p || !p.hash) return true; return (await hashPass(pass, p.salt)) === p.hash; },
    async set(pass) { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); Store.setSetting('privatePass', { salt, hash: await hashPass(pass, salt) }); },
    clear() { Store.setSetting('privatePass', null); },
  };
  let unlocked = false, fails = 0, waitUntil = 0;

  // ───────── Small dialog ─────────
  const UI = () => root.StrovaUI;
  function dialog({ title, text, fields, ok, danger }) {
    return new Promise((resolve) => {
      const esc = UI().esc;
      const d = document.createElement('div');
      d.className = 'mdialog pv-dialog';
      d.innerHTML = `<form class="mdialog-box" autocomplete="off"><h3>${esc(title)}</h3>${text ? `<p class="sub">${esc(text)}</p>` : ''}
        ${fields.map((f, k) => `<label class="pv-field"><span>${esc(f)}</span><input type="password" name="f${k}" autocomplete="off" ${k === 0 ? 'autofocus' : ''}></label>`).join('')}
        <p class="pv-err" role="alert"></p>
        <div class="bk-btns"><button type="button" class="btn" data-x>Abbrechen</button><button class="btn ${danger ? 'danger' : 'primary'}">${esc(ok || 'OK')}</button></div></form>`;
      document.body.appendChild(d);
      const form = d.querySelector('form');
      const close = (v) => { d.remove(); resolve(v); };
      d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-x]')) close(null); });
      d.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(null); });
      form.addEventListener('submit', (e) => { e.preventDefault(); close(fields.map((_, k) => form.elements['f' + k].value)); });
      setTimeout(() => { const i = d.querySelector('input'); if (i) i.focus(); }, 30);
    });
  }

  /** Settings block (called from the settings page). */
  function settingsHtml() {
    const s = Store.settings();
    return `<h2 class="set-group">🔞 Privater Bereich</h2>
      <div class="row"><label for="s_privateArea"><b>Privater Bereich (18+)</b><small>Pornhub, xHamster, YouPorn und RedTube im Strova-Player – nur für Erwachsene, mit Hetero-, Lesbisch- und Gay-Bereich, Kategorien und gemerkten Suchen. Standardmäßig aus; ohne Verlauf und ohne Titel auf dem Sperrbildschirm.${native ? ' Zusätzlich Eporner.' : ' Im Browser steht Eporner zur Verfügung, die anderen Seiten gibt es in der Desktop- und Android-App.'}</small></label><span class="switch"><input type="checkbox" id="s_privateArea" ${s.privateArea ? 'checked' : ''}><span></span></span></div>
      <div class="row" id="pvPassRow" ${s.privateArea ? '' : 'hidden'}><label><b>Passwort</b><small>${Lock.has() ? '🔒 Passwort ist gesetzt – der Bereich fragt bei jedem Öffnen danach.' : 'Kein Passwort – der Bereich öffnet sich ohne Abfrage.'}</small></label>
        <span style="display:flex;gap:8px;flex-wrap:wrap">${Lock.has() ? '<button class="btn" id="pvPassChange">Ändern</button><button class="btn danger" id="pvPassOff">Entfernen</button>' : '<button class="btn primary" id="pvPassSet">Passwort festlegen</button>'}</span></div>`;
  }
  async function askCurrent(title) {
    for (;;) {
      const v = await dialog({ title, fields: ['Aktuelles Passwort'], ok: 'Weiter' });
      if (!v) return false;
      if (await Lock.check(v[0])) return true;
      UI().toast('❌ Falsches Passwort');
    }
  }
  async function askNew() {
    for (;;) {
      const v = await dialog({ title: 'Neues Passwort', text: 'Mindestens 4 Zeichen. Vergisst du es, kannst du es nur über „Alles zurücksetzen“ entfernen.', fields: ['Passwort', 'Wiederholen'], ok: 'Speichern' });
      if (!v) return false;
      if (v[0].length < 4) { UI().toast('Mindestens 4 Zeichen'); continue; }
      if (v[0] !== v[1]) { UI().toast('Die Passwörter stimmen nicht überein'); continue; }
      await Lock.set(v[0]); return true;
    }
  }
  function bindSettings(view, rerender) {
    const sw = view.querySelector('#s_privateArea');
    if (!sw) return;
    sw.addEventListener('change', async () => {
      if (sw.checked) {
        if (!confirm('Der private Bereich zeigt Inhalte nur für Erwachsene (Pornhub, xHamster, YouPorn, RedTube, Eporner).\n\nBist du mindestens 18 Jahre alt?')) { sw.checked = false; return; }
        Store.setSetting('privateArea', true); UI().toast('Privater Bereich eingeschaltet');
      } else {
        if (Lock.has() && !(await askCurrent('Privaten Bereich ausschalten'))) { sw.checked = true; return; }
        Store.setSetting('privateArea', false); unlocked = false; UI().toast('Privater Bereich ausgeschaltet');
      }
      updateNav(); rerender();
    });
    const on = (id, fn) => { const b = view.querySelector('#' + id); if (b) b.addEventListener('click', fn); };
    on('pvPassSet', async () => { if (await askNew()) { unlocked = false; UI().toast('🔒 Passwort gesetzt'); rerender(); } });
    on('pvPassChange', async () => { if (await askCurrent('Passwort ändern') && await askNew()) { unlocked = false; UI().toast('🔒 Passwort geändert'); rerender(); } });
    on('pvPassOff', async () => { if (await askCurrent('Passwort entfernen')) { Lock.clear(); UI().toast('Passwort entfernt'); rerender(); } });
  }

  function updateNav() {
    const a = document.querySelector('.nav a[data-route="privat"]');
    if (a) a.hidden = !Store.settings().privateArea;
  }

  // ───────── Pages ─────────
  let player = null, blobs = [], listState = null;
  function cleanup() {
    if (player) { player.destroy(); player = null; }
    blobs.forEach(u => URL.revokeObjectURL(u)); blobs = [];
    thumbQueue = [];
  }
  /** Called by the router on every navigation. Leaving the area locks it again. */
  function leave(nextTop) {
    cleanup();
    if (nextTop !== 'privat') { unlocked = false; listState = null; }
  }

  const fmt = (s) => root.StrovaPlayer ? StrovaPlayer.fmt(s) : String(s);
  function card(src, v, i) {
    const esc = UI().esc;
    const href = `#/privat/${src}/v/${encodeURIComponent(v.id)}`;
    const meta = [v.uploaderName, v.views != null ? UI().num(v.views) + ' Aufrufe' : ''].filter(Boolean).join(' · ');
    return `<article class="card" style="animation-delay:${Math.min(i, 16) * 30}ms">
      <a class="thumb" href="${href}" aria-label="${esc(v.title)}"><img data-nthumb="${esc(v.thumbnail)}" alt="" decoding="async" referrerpolicy="no-referrer">${v.duration > 0 ? `<span class="duration">${fmt(v.duration)}</span>` : ''}</a>
      <div class="meta"><div class="meta-text"><a href="${href}" class="title">${esc(v.title)}</a>${meta ? `<div class="sub">${esc(meta)}</div>` : ''}</div></div>
    </article>`;
  }

  async function page(parts, params, view, token, isCurrent) {
    const { esc, setView, emptyState } = UI();
    updateNav();
    if (!Store.settings().privateArea) {
      setView(emptyState('🔞', 'Privater Bereich ist aus', 'Du kannst ihn in den Einstellungen einschalten (nur für Erwachsene).', '<a class="btn primary" href="#/settings">Zu den Einstellungen</a>'));
      return;
    }
    if (Lock.has() && !unlocked) return lockScreen(view, () => { if (isCurrent()) page(parts, params, view, token, isCurrent); });
    const avail = available();
    const src = avail.includes(parts[1]) ? parts[1] : (avail.includes(Store.settings().privateSrc) ? Store.settings().privateSrc : avail[0]);
    if (parts[1] && parts[1] !== src) { location.replace(`#/privat/${src}`); return; }
    if (parts[2] === 'v' && parts[3]) return watch(src, decodeURIComponent(parts[3]), view, isCurrent);
    Store.setSetting('privateSrc', src);
    return list(src, params, view, isCurrent);
  }

  function lockScreen(view, onOpen) {
    const { setView } = UI();
    setView(`<div class="pv-lock"><div class="pv-lock-box">
      <div class="pv-lock-ico">🔒</div><h1 class="page-title">Privater Bereich</h1><p class="sub">Gib dein Passwort ein, um den Bereich zu öffnen.</p>
      <form id="pvLockForm" autocomplete="off"><input type="password" id="pvPass" placeholder="Passwort" autocomplete="off" aria-label="Passwort"><button class="btn primary">Öffnen</button></form>
      <p class="pv-err" id="pvErr" role="alert"></p></div></div>`);
    const input = view.querySelector('#pvPass'), err = view.querySelector('#pvErr');
    setTimeout(() => input.focus(), 50);
    view.querySelector('#pvLockForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const wait = waitUntil - Date.now();
      if (wait > 0) { err.textContent = `Zu viele Versuche – bitte ${Math.ceil(wait / 1000)} s warten.`; return; }
      const ok = await Lock.check(input.value);
      if (!ok) {
        fails++; input.value = ''; input.focus();
        if (fails >= 5) { waitUntil = Date.now() + Math.min(300, 15 * 2 ** (fails - 5)) * 1000; err.textContent = 'Falsches Passwort. Zu viele Versuche – kurz warten.'; }
        else err.textContent = 'Falsches Passwort.';
        view.querySelector('.pv-lock-box').classList.remove('shake'); void view.offsetWidth; view.querySelector('.pv-lock-box').classList.add('shake');
        return;
      }
      fails = 0; unlocked = true; onOpen();
    });
  }

  const saved = () => (Array.isArray(Store.settings().privateSaved) ? Store.settings().privateSaved : []);
  const sameQ = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  // Section: hetero / lesbian (search term on every site) / gay (own section of every site)
  const MODES = [['straight', 'Hetero'], ['lesbian', 'Lesbisch'], ['gay', 'Gay']];
  const mode = () => (MODES.some(([k]) => k === Store.settings().privateMode) ? Store.settings().privateMode : 'straight');
  // Categories: [label, search term]
  const CATS = {
    straight: [['Amateur', 'amateur'], ['Big Ass', 'big ass'], ['Big Tits', 'big tits'], ['MILF', 'milf'], ['Anal', 'anal'], ['Blowjob', 'blowjob'], ['Hardcore', 'hardcore'], ['Homemade', 'homemade'], ['POV', 'pov'], ['Asian', 'asian'], ['Latina', 'latina'], ['Ebony', 'ebony'], ['Blonde', 'blonde'], ['Brunette', 'brunette'], ['Redhead', 'redhead'], ['BBW', 'bbw'], ['Mature', 'mature'], ['Creampie', 'creampie'], ['Cumshot', 'cumshot'], ['Threesome', 'threesome'], ['Interracial', 'interracial'], ['Public', 'public'], ['Massage', 'massage'], ['Lingerie', 'lingerie'], ['Squirt', 'squirt'], ['Solo', 'solo'], ['Toys', 'toys'], ['Webcam', 'webcam'], ['Romantic', 'romantic'], ['Compilation', 'compilation']],
    lesbian: [['Amateur', 'amateur'], ['Big Ass', 'big ass'], ['Big Tits', 'big tits'], ['MILF', 'milf'], ['Scissoring', 'scissoring'], ['Strap-on', 'strapon'], ['Kissing', 'kissing'], ['Squirt', 'squirt'], ['Massage', 'massage'], ['Asian', 'asian'], ['Latina', 'latina'], ['Ebony', 'ebony'], ['Blonde', 'blonde'], ['Redhead', 'redhead'], ['Mature', 'mature'], ['Toys', 'toys'], ['Threesome', 'threesome'], ['Homemade', 'homemade'], ['Romantic', 'romantic']],
    gay: [['Amateur', 'amateur'], ['Big Dick', 'big dick'], ['Bareback', 'bareback'], ['Muscle', 'muscle'], ['Daddy', 'daddy'], ['Bear', 'bear'], ['Twink', 'twink'], ['Black', 'black'], ['Latino', 'latino'], ['Asian', 'asian'], ['Interracial', 'interracial'], ['Threesome', 'threesome'], ['Solo', 'solo'], ['Homemade', 'homemade'], ['Public', 'public'], ['Massage', 'massage'], ['POV', 'pov'], ['Cumshot', 'cumshot']],
  };
  const CATS_SHORT = 10; // shown before "Alle Kategorien" opens the rest
  let catsOpen = false;
  const catLabel = (m, c) => { const x = CATS[m].find(([, t]) => t === c); return x ? x[0] : c; };
  const hashFor = (src, o) => { const p = new URLSearchParams(); if (o.c) p.set('c', o.c); if (o.q) p.set('q', o.q); if (o.s) p.set('s', o.s); const s = p.toString(); return `#/privat/${src}${s ? '?' + s : ''}`; };
  function header(src, q, sort, cat) {
    const esc = UI().esc;
    const S = SOURCES[src];
    const m = mode();
    const sv = saved();
    const isSaved = q && sv.some(x => sameQ(x, q));
    const modeName = m === 'straight' ? '' : ' ' + MODES.find(([k]) => k === m)[1];
    const searching = q || cat || m === 'lesbian';
    return `<div class="pv-head">
      <div class="page-head-row"><h1 class="page-title">🔞 Privat</h1>${Lock.has() ? '<button class="btn" id="pvLockNow" title="Bereich sperren">🔒 Sperren</button>' : ''}</div>
      <div class="pv-bar">
        <div class="seg" role="tablist" aria-label="Seite">${available().map(k => [k, SOURCES[k]]).map(([k, v]) => `<button role="tab" data-src="${k}" class="${k === src ? 'active' : ''}" aria-selected="${k === src}">${v.name}</button>`).join('')}</div>
        <div class="seg" role="tablist" aria-label="Bereich">${MODES.map(([k, l]) => `<button role="tab" data-mode="${k}" class="${k === m ? 'active' : ''}" aria-selected="${k === m}">${l}</button>`).join('')}</div>
        <form class="pv-search" id="pvSearch" autocomplete="off"><input type="search" id="pvQ" placeholder="${esc(S.name + modeName)} durchsuchen …" value="${esc(q || '')}" enterkeyhint="search" aria-label="Suchen"><button class="btn primary">Suchen</button></form>
      </div>
      ${native ? '' : '<p class="sub pv-note">Im Browser gibt es Eporner. Pornhub, xHamster, YouPorn und RedTube laufen in der Desktop- und Android-App von Strova.</p>'}
      <div class="chips pv-cats" aria-label="Kategorien"><span class="pv-saved-label">Kategorien</span>${CATS[m].map(([l, t], i) => (catsOpen || i < CATS_SHORT || t === cat ? `<button class="chip ${t === cat ? 'active' : ''}" data-cat="${esc(t)}">${esc(l)}</button>` : '')).join('')}${CATS[m].length > CATS_SHORT ? `<button class="chip pv-more-cats" data-morecats>${catsOpen ? '▴ Weniger' : `▾ Alle Kategorien (${CATS[m].length})`}</button>` : ''}</div>
      ${q || cat ? `<div class="chips">${cat ? `<button class="chip active" data-uncat>✕ ${esc(catLabel(m, cat))}</button>` : ''}${q ? `<button class="chip active" data-clear>✕ „${esc(q)}“</button><button class="chip" data-save>${isSaved ? '★ Gemerkt' : '☆ Suche merken'}</button>` : ''}</div>` : searching ? '' : `<div class="chips">${S.sorts.map(([k, l]) => `<button class="chip ${k === sort ? 'active' : ''}" data-sort="${k}">${l}</button>`).join('')}</div>`}
      ${sv.length ? `<div class="chips pv-saved"><span class="pv-saved-label">⭐ Gemerkt</span>${sv.map((x, i) => `<span class="chip pv-sv ${q && sameQ(x, q) ? 'active' : ''}"><button data-q="${i}">${esc(x)}</button><button data-unsave="${i}" aria-label="„${esc(x)}“ entfernen" title="Entfernen">✕</button></span>`).join('')}</div>` : ''}
    </div>`;
  }
  function bindHeader(view, src, q, sort, cat, rerender) {
    view.querySelectorAll('[data-src]').forEach(b => b.addEventListener('click', () => { location.hash = hashFor(b.dataset.src, { q, c: cat }); }));
    view.querySelectorAll('[data-sort]').forEach(b => b.addEventListener('click', () => { location.hash = hashFor(src, { s: b.dataset.sort }); }));
    view.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.mode === mode()) return;
      Store.setSetting('privateMode', b.dataset.mode);
      // categories differ per section → drop the category, keep the search
      if (cat) location.hash = hashFor(src, { q }); else rerender();
    }));
    view.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { location.hash = hashFor(src, { q, c: b.dataset.cat === cat ? '' : b.dataset.cat }); }));
    const more = view.querySelector('[data-morecats]'); if (more) more.addEventListener('click', () => { catsOpen = !catsOpen; rerender(); });
    const uncat = view.querySelector('[data-uncat]'); if (uncat) uncat.addEventListener('click', () => { location.hash = hashFor(src, { q }); });
    const clear = view.querySelector('[data-clear]'); if (clear) clear.addEventListener('click', () => { location.hash = hashFor(src, { c: cat }); });
    const save = view.querySelector('[data-save]');
    if (save) save.addEventListener('click', () => {
      const sv = saved();
      const has = sv.some(x => sameQ(x, q));
      Store.setSetting('privateSaved', has ? sv.filter(x => !sameQ(x, q)) : [q, ...sv].slice(0, 30));
      UI().toast(has ? 'Suche entfernt' : '⭐ Suche gemerkt');
      rerender();
    });
    view.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { const x = saved()[+b.dataset.q]; if (x) location.hash = hashFor(src, { q: x }); }));
    view.querySelectorAll('[data-unsave]').forEach(b => b.addEventListener('click', () => {
      const sv = saved(); const x = sv[+b.dataset.unsave]; if (x == null) return;
      Store.setSetting('privateSaved', sv.filter((_, i) => i !== +b.dataset.unsave));
      UI().toast('Suche „' + x + '“ entfernt'); rerender();
    }));
    view.querySelector('#pvSearch').addEventListener('submit', (e) => { e.preventDefault(); const v = view.querySelector('#pvQ').value.trim(); location.hash = hashFor(src, { q: v, c: cat }); });
    const lock = view.querySelector('#pvLockNow'); if (lock) lock.addEventListener('click', () => { unlocked = false; location.hash = '#/'; UI().toast('🔒 Gesperrt'); });
  }

  let listGen = 0;
  async function list(src, params, view, routeCurrent) {
    const { setView, skeletonGrid, emptyState } = UI();
    const q = params.get('q') || '';
    const S = SOURCES[src];
    const sort = params.get('s') || S.sorts[0][0];
    const m = mode();
    const cat = CATS[m].some(([, t]) => t === params.get('c')) ? params.get('c') : '';
    const gay = m === 'gay';
    // what the site is asked for: section word (lesbian) + category + own search
    const query = [m === 'lesbian' ? 'lesbian' : '', cat, q].filter(Boolean).join(' ');
    const key = src + '|' + query + '|' + sort + '|' + m;
    const gen = ++listGen;
    const isCurrent = () => routeCurrent() && gen === listGen;
    setView(header(src, q, sort, cat) + `<div id="pvList">${skeletonGrid(12)}</div><div class="pv-more" id="pvMore"></div>`);
    bindHeader(view, src, q, sort, cat, () => { if (routeCurrent()) { if (listState && isCurrent()) listState.scroll = window.scrollY; list(src, params, view, routeCurrent); } });
    const box = view.querySelector('#pvList'), more = view.querySelector('#pvMore');
    const st = listState && listState.key === key ? listState : (listState = { key, items: [], page: 0, done: false, scroll: 0 });
    const render = (from) => {
      if (from === 0) box.innerHTML = '<div class="grid"></div>';
      const g = box.querySelector('.grid');
      g.insertAdjacentHTML('beforeend', st.items.slice(from).map((v, i) => card(src, v, i)).join(''));
      watchThumbs(g, S.thumbHeaders);
      more.innerHTML = st.done ? '' : '<button class="btn" id="pvMoreBtn">Mehr laden</button>';
      const b = more.querySelector('#pvMoreBtn'); if (b) b.addEventListener('click', loadMore);
    };
    let busy = false;
    async function loadMore() {
      if (busy || st.done) return; busy = true;
      const b = more.querySelector('#pvMoreBtn'); if (b) { b.disabled = true; b.textContent = 'Lädt …'; }
      try {
        const got = await S.list({ q: query, sort, page: st.page + 1, gay });
        if (!isCurrent()) return;
        const have = new Set(st.items.map(x => x.id));
        const fresh = got.filter(x => !have.has(x.id));
        st.page++;
        if (!fresh.length) st.done = true;
        const from = st.items.length; st.items.push(...fresh);
        if (!st.items.length) { box.innerHTML = emptyState('🔍', 'Nichts gefunden', q ? 'Probiere einen anderen Suchbegriff.' : 'Gerade keine Videos.'); more.innerHTML = ''; return; }
        render(from === 0 ? 0 : from);
      } catch (err) {
        if (!isCurrent()) return;
        if (!st.items.length) { box.innerHTML = emptyState('🛰️', S.name + ' antwortet nicht', (err && err.message) || 'Unbekannter Fehler', '<button class="btn primary" data-retry>Erneut versuchen</button>'); const r = box.querySelector('[data-retry]'); if (r) r.addEventListener('click', () => { st.page = 0; loadMore(); }); }
        else { UI().toast('❌ ' + ((err && err.message) || 'Fehler')); render(st.items.length); }
      } finally { busy = false; }
    }
    if (st.items.length) { render(0); requestAnimationFrame(() => window.scrollTo(0, st.scroll || 0)); }
    else await loadMore();
    // remember where we were (back from a video → same list, same position)
    const onScroll = () => { if (isCurrent()) st.scroll = window.scrollY; else window.removeEventListener('scroll', onScroll); };
    window.addEventListener('scroll', onScroll, { passive: true });
    // endless scrolling
    if ('IntersectionObserver' in root) {
      const io = new IntersectionObserver((e) => { if (!isCurrent()) { io.disconnect(); return; } if (e[0].isIntersecting && st.items.length) loadMore(); }, { rootMargin: '600px' });
      io.observe(more);
    }
  }

  /** Official embed player of the site (Eporner). In the Android app the media notification keeps it running in the background. */
  function embedPlayer(host, url) {
    const box = document.createElement('div');
    box.className = 'player pv-embed';
    box.innerHTML = `<iframe src="${UI().esc(url)}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="no-referrer" title="Video"></iframe>`;
    host.appendChild(box);
    const N = root.StrovaNative;
    if (N && N.available) N.update('video', { title: 'Strova', artist: 'Video', playing: true, on: {} });
    return { el: box, video: null, destroy() { if (N && N.available) N.stop('video'); box.remove(); } };
  }

  async function watch(src, id, view, isCurrent) {
    const { setView, esc, emptyState } = UI();
    const S = SOURCES[src];
    setView(`<div class="watch">
      <div><div id="playerHost"><div class="player skeleton"></div></div><div class="watch-info" id="pvInfo"><div class="skeleton sk-line" style="height:24px;width:70%;margin-top:18px"></div></div></div>
      <aside class="related" id="pvRelated"></aside></div>`, 'watch-mode');
    let d;
    try { d = await S.video(id); }
    catch (err) {
      if (!isCurrent()) return;
      view.querySelector('#playerHost').innerHTML = '';
      view.querySelector('#pvInfo').innerHTML = emptyState('🛰️', 'Video lässt sich nicht laden', (err && err.message) || 'Unbekannter Fehler', `<button class="btn primary" data-retry>Erneut versuchen</button> <a class="btn" href="#/privat/${src}">Zurück</a>`);
      const r = view.querySelector('[data-retry]'); if (r) r.addEventListener('click', () => watch(src, id, view, isCurrent));
      return;
    }
    if (!isCurrent()) { if (d.blob) URL.revokeObjectURL(d.blob); return; }
    if (d.blob) blobs.push(d.blob);
    document.title = 'Privat · Strova';
    const host = view.querySelector('#playerHost');
    host.innerHTML = '';
    const goNext = () => { const n = d.related[0]; if (n && Store.settings().autoplayNext) location.hash = `#/privat/${src}/v/${encodeURIComponent(n.id)}`; };
    if (d.embed) player = embedPlayer(host, d.embed);
    else player = StrovaPlayer.create(host, {
      data: { id: 'privat:' + src + ':' + id, title: d.title, uploaderName: d.uploaderName, duration: d.duration, hls: d.hls, videoStreams: d.videoStreams || [], audioStreams: [], subtitles: [], thumbnail: S.thumbHeaders ? '' : d.thumbnail, source: 'private', private: true, hlsLoader: d.loader },
      startAt: 0, autoplay: true, onEnded: d.related.length ? goNext : null,
    });
    if (S.thumbHeaders && d.thumbnail && player.video) loadThumb(d.thumbnail, S.thumbHeaders).then(u => { if (u && player && isCurrent()) player.video.poster = u; });
    view.querySelector('#pvInfo').innerHTML = `<h1 class="watch-title">${esc(d.title)}</h1>
      <div class="pv-watch-bar"><span class="sub">${esc([S.name, d.uploaderName].filter(Boolean).join(' · '))}</span>
      <span style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#/privat/${src}">◀ Zurück</a><a class="btn" href="${esc(S.page(id))}" target="_blank" rel="noopener noreferrer">Auf ${esc(S.name)} öffnen</a></span></div>`;
    const rel = view.querySelector('#pvRelated');
    rel.innerHTML = d.related.map((v, i) => card(src, v, i)).join('');
    watchThumbs(rel, S.thumbHeaders);
  }

  root.Privat = Object.assign({ page, leave, settingsHtml, bindSettings, updateNav, enabled: () => !!Store.settings().privateArea, native }, { parse });
})(typeof window !== 'undefined' ? window : globalThis);
