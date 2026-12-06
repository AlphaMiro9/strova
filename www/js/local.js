/* Strova – "Lokal" source: talks to YouTube directly with YouTube.js, the same library FreeTube uses
   for its local API (no Piped/Invidious server in between).
   Only works in the desktop and Android apps: browsers block direct requests to YouTube (CORS).
   Streams come from YouTube's iOS / Android-VR clients, which hand out playable links without deciphering. */
(function (root) {
  let ytPromise = null;
  const STREAM_CLIENTS = ['ANDROID_VR', 'IOS'];

  // ───────── Going easy on YouTube ─────────
  // Too many requests in a short time and YouTube answers every app client with "confirm you're not a bot"
  // for a while. So: few requests at once, short gaps, cached results – and a pause as soon as it happens.
  // The check often hits single videos first: that video waits; two hits within 2 minutes → everything waits.
  const BOT_PAUSE = 3 * 60 * 1000;
  let botUntil = 0, botHits = [];
  const botIds = new Map(); // video id → paused until
  const isBotMsg = (s) => /bot|anmelden|sign in|confirm you/i.test(String(s || ''));
  function botError(until) {
    const e = new Error('YouTube bremst gerade (zu viele Anfragen) – Strova wartet kurz und versucht es dann erneut.');
    e.bot = true; e.retryAt = until; return e;
  }
  function botHit(id) {
    const now = Date.now();
    botIds.set(id, now + BOT_PAUSE);
    botHits = botHits.filter(t => now - t < 2 * 60 * 1000).concat(now);
    if (botHits.length >= 2) botUntil = now + BOT_PAUSE;
    return botError(now + BOT_PAUSE);
  }
  function botWait(id) {
    const until = Math.max(botUntil, botIds.get(id) || 0);
    return until > Date.now() ? until : 0;
  }
  /** at most 3 YouTube requests at the same time, at least 120 ms apart */
  const gate = { running: 0, last: 0, queue: [] };
  function pump() {
    while (gate.running < 3 && gate.queue.length) {
      const wait = Math.max(0, gate.last + 120 - Date.now());
      if (wait) { setTimeout(pump, wait); return; }
      gate.last = Date.now(); gate.running++;
      const job = gate.queue.shift();
      // a hanging request frees its slot after 25 s (it may still finish in the background)
      Promise.race([job.fn(), new Promise((_, no) => setTimeout(() => no(new Error("Zeitüberschreitung")), 25000))])
        .then(job.ok, job.fail).finally(() => { gate.running--; pump(); });
    }
  }
  const throttled = (fn) => new Promise((ok, fail) => { gate.queue.push({ fn, ok, fail }); pump(); });
  /** small time-limited cache + merging of identical requests that are still running */
  function cached(map, ttl, max) {
    const running = new Map();
    return (key, fn) => {
      const hit = map.get(key);
      if (hit && Date.now() - hit.t < ttl) return Promise.resolve(hit.v);
      if (running.has(key)) return running.get(key);
      const p = fn().then((v) => { map.set(key, { v, t: Date.now() }); if (map.size > max) map.delete(map.keys().next().value); return v; })
        .finally(() => running.delete(key));
      running.set(key, p);
      return p;
    };
  }
  const streamCache = cached(new Map(), 60 * 60 * 1000, 80);   // stream links stay valid for hours
  const channelCache = cached(new Map(), 15 * 60 * 1000, 120);
  let goodClient = STREAM_CLIENTS[0];

  const text = (t) => (t == null ? '' : typeof t === 'string' ? t : (t.text != null ? String(t.text) : String(t.toString ? t.toString() : '')));
  const bestThumb = (arr) => {
    if (!arr || !arr.length) return '';
    const t = arr.slice().sort((a, b) => (b.width || 0) - (a.width || 0))[0];
    const u = t.url || '';
    return u.startsWith('//') ? 'https:' + u : u;
  };
  const parseCount = (t) => {
    t = text(t); if (!t) return -1;
    const m = /([\d.,]+)\s*(Mio|Mrd|Tsd|K|M|B)?/i.exec(t.replace(/ /g, ' ')); if (!m) return -1;
    let n = m[1];
    n = m[2] ? parseFloat(n.replace(',', '.')) : parseInt(n.replace(/[.,]/g, ''), 10);
    const mul = { k: 1e3, tsd: 1e3, m: 1e6, mio: 1e6, b: 1e9, mrd: 1e9 }[(m[2] || '').toLowerCase()] || 1;
    return Math.round(n * mul);
  };
  const parseDur = (t) => {
    t = text(t); if (!t) return 0;
    return t.split(':').reduce((s, p) => s * 60 + (parseInt(p) || 0), 0);
  };

  /** Normalise any YouTube.js video-ish node into Strova's video shape. */
  function video(n, fallbackAuthor) {
    if (!n) return null;
    const type = n.type || '';
    if (type === 'ShortsLockupView') {
      const id = (n.on_tap_endpoint && n.on_tap_endpoint.payload && n.on_tap_endpoint.payload.videoId) || '';
      if (!id) return null;
      return {
        type: 'video', id, title: text(n.overlay_metadata && n.overlay_metadata.primary_text) || text(n.accessibility_text),
        thumbnail: `https://i.ytimg.com/vi/${id}/hq720.jpg`, uploaderName: fallbackAuthor ? fallbackAuthor.name : '', uploaderUrl: fallbackAuthor ? fallbackAuthor.id : '',
        uploaderAvatar: '', verified: false, duration: 30, views: parseCount(n.overlay_metadata && n.overlay_metadata.secondary_text),
        uploadedDate: '', uploaded: 0, isShort: true, live: false,
      };
    }
    if (type === 'LockupView') {
      if (n.content_type && n.content_type !== 'VIDEO') return null;
      const id = n.content_id; if (!id) return null;
      const meta = n.metadata || {};
      const rows = (meta.metadata && meta.metadata.metadata_rows) || [];
      const parts = rows.flatMap(r => (r.metadata_parts || []).map(p => text(p.text)));
      const badge = n.content_image && n.content_image.overlays && JSON.stringify(n.content_image.overlays).match(/"text":"(\d+(?::\d+)+)"/);
      return {
        type: 'video', id, title: text(meta.title), thumbnail: `https://i.ytimg.com/vi/${id}/hq720.jpg`,
        uploaderName: parts[0] || (fallbackAuthor ? fallbackAuthor.name : ''), uploaderUrl: fallbackAuthor ? fallbackAuthor.id : '', uploaderAvatar: '',
        verified: false, duration: badge ? parseDur(badge[1]) : 0, views: parseCount(parts.find(p => /aufruf|view/i.test(p))),
        uploadedDate: parts.find(p => /vor |ago/i.test(p)) || '', uploaded: 0, isShort: false, live: false,
      };
    }
    const id = n.video_id || n.id; if (!id || !/^[\w-]{11}$/.test(id)) return null;
    const author = n.author || fallbackAuthor || {};
    const dur = n.duration && (n.duration.seconds != null ? n.duration.seconds : parseDur(n.duration.text || n.duration));
    const live = !!(n.is_live || (n.badges || []).some(b => /live/i.test(text(b.label) || b.style || '')));
    return {
      type: 'video', id, title: text(n.title), thumbnail: (root.Piped && root.Piped.hiThumb ? root.Piped.hiThumb : (x) => x)(bestThumb(n.thumbnails) || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`),
      uploaderName: author.name || '', uploaderUrl: author.id && author.id !== 'N/A' ? author.id : '', uploaderAvatar: bestThumb(author.thumbnails),
      verified: !!(author.is_verified || author.is_verified_artist), duration: live ? -1 : (dur || 0),
      views: parseCount(n.view_count || n.short_view_count), uploadedDate: text(n.published), uploaded: 0,
      isShort: (dur > 0 && dur <= 60), live,
    };
  }
  function channel(n) {
    const a = n.author || {};
    const id = a.id || n.id; if (!id) return null;
    return { type: 'channel', id, name: a.name || text(n.title), avatar: bestThumb(a.thumbnails), verified: !!a.is_verified, subscribers: parseCount(n.subscriber_count || n.subscribers), videos: parseCount(n.video_count) };
  }
  function item(n) {
    if (!n) return null;
    if (n.type === 'Channel') return channel(n);
    if (/Video|ShortsLockupView|LockupView/.test(n.type || '')) return video(n);
    return null;
  }

  /**
   * Builds the adapter around an Innertube class.
   * getInnertube: () => Promise<Innertube instance>
   */
  function make(getInnertube) {
    const yt = () => getInnertube();
    const searchCache = new Map();
    const L = {
      async search(q, filter = 'all', nextpage) {
        let res;
        if (nextpage && searchCache.has(nextpage)) {
          res = await searchCache.get(nextpage).getContinuation();
        } else {
          const type = filter === 'channels' || filter === 'music_artists' ? 'channel' : (filter === 'all' ? 'all' : 'video');
          const query = filter === 'music_songs' ? q + ' audio' : q;
          res = await (await yt()).search(query, { type });
        }
        const nodes = res.results || [];
        const items = nodes.flatMap(n => (n.type === 'ReelShelf' || n.type === 'Shelf' || n.type === 'GridShelfView')
          ? ((n.items || (n.content && n.content.items) || n.contents || []).map ? (n.items || (n.content && n.content.items) || n.contents || []) : []) : [n]).map(item).filter(Boolean);
        let next = null;
        if (res.has_continuation) { next = 'l' + Math.random().toString(36).slice(2); searchCache.set(next, res); if (searchCache.size > 30) searchCache.delete(searchCache.keys().next().value); }
        return { items, nextpage: next };
      },
      async suggestions(q) { return (await yt()).getSearchSuggestions(q); },
      async trending() {
        // YouTube removed its trending page – show what's popular right now via search instead
        const r = await L.search('neu heute', 'videos');
        return r.items;
      },
      streams(id) { return streamCache(id, () => L._streams(id)); },
      async _streams(id) {
        const wait = botWait(id);
        if (wait) throw botError(wait); // paused – asking again now would only extend the block
        const tube = await yt();
        let info = null, lastErr = null;
        // the client that worked last time first
        for (const client of [goodClient, ...STREAM_CLIENTS.filter(c => c !== goodClient)]) {
          try {
            const i = await tube.getBasicInfo(id, { client });
            const st = i.playability_status && i.playability_status.status;
            const reason = i.playability_status && i.playability_status.reason;
            if (st && st !== 'OK') {
              // the bot check applies to every client – stop right here instead of asking again
              if (isBotMsg(reason)) throw botHit(id);
              lastErr = new Error(reason || st); continue;
            }
            if (i.streaming_data && ((i.streaming_data.formats || []).length || (i.streaming_data.adaptive_formats || []).length || i.streaming_data.hls_manifest_url)) { info = i; goodClient = client; break; }
          } catch (e) { if (e.bot) throw e; lastErr = e; }
        }
        if (!info) throw lastErr || new Error('Keine Streams');
        botUntil = 0; botHits = []; botIds.delete(id);
        const b = info.basic_info || {}, sd = info.streaming_data;
        const fmt = (f) => ({ url: f.url, mimeType: (f.mime_type || '').split(';')[0], codec: ((/codecs="([^"]+)"/.exec(f.mime_type || '') || [])[1] || ''), quality: f.quality_label || '', bitrate: f.bitrate || 0, width: f.width, height: f.height,
          // byte ranges of the MP4 header and segment index – the player streams the file in pieces (YouTube only serves bounded ranges)
          init: f.init_range ? [+f.init_range.start, +f.init_range.end] : null, index: f.index_range ? [+f.index_range.start, +f.index_range.end] : null, length: +f.content_length || 0 });
        const muxed = (sd.formats || []).filter(f => f.url && f.has_video !== false).map(f => Object.assign(fmt(f), { videoOnly: false }));
        const vOnly = (sd.adaptive_formats || []).filter(f => f.url && f.has_video && !f.has_audio).map(f => Object.assign(fmt(f), { videoOnly: true }));
        const audio = (sd.adaptive_formats || []).filter(f => f.url && f.has_audio && !f.has_video).map(fmt).sort((a, b) => b.bitrate - a.bitrate);
        const captions = (info.captions && info.captions.caption_tracks) || [];
        return {
          id, title: b.title || '', description: String(b.short_description || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>'),
          uploadDate: '', uploaderName: b.author || '', uploaderUrl: b.channel_id || '', uploaderAvatar: '', verified: false, subscribers: 0,
          thumbnail: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, duration: b.duration || 0, views: b.view_count != null ? +b.view_count : -1, likes: 0,
          live: !!b.is_live, hls: sd.hls_manifest_url || null, videoStreams: [...muxed, ...vOnly], audioStreams: audio,
          subtitles: captions.map(c => ({ url: /[?&]fmt=/.test(c.base_url) ? c.base_url.replace(/([?&])fmt=[^&]*/, '$1fmt=vtt') : c.base_url + '&fmt=vtt', mimeType: 'text/vtt', name: text(c.name), code: c.language_code, autoGenerated: c.kind === 'asr' })),
          chapters: [], related: [], source: 'local',
        };
      },
      channel(id, nextpage) { return channelCache(id + "|" + (nextpage || ""), () => L._channel(id, nextpage)); },
      async _channel(id, nextpage) {
        const tube = await yt();
        const ch = await tube.getChannel(id);
        const meta = ch.metadata || {};
        const header = ch.header || {};
        const author = { id, name: meta.title || '' };
        let vids;
        try { vids = await ch.getVideos(); } catch (e) { vids = ch; }
        const videos = (vids.videos || []).map(v => video(v, author)).filter(Boolean)
          .map(v => Object.assign(v, { uploaderName: v.uploaderName || author.name, uploaderUrl: id }));
        const avatar = bestThumb(meta.avatar || (header.author && header.author.thumbnails));
        const banner = bestThumb((header.banner) || (header.content && header.content.banner && header.content.banner.image));
        const subsText = JSON.stringify(header).match(/"text":"([\d.,]+\s*(?:Mio\.|Mrd\.|Tsd\.|[KMB])?)\s*(?:Abonnenten|subscribers)/i);
        return {
          id, name: author.name, avatar, banner, description: meta.description || '', subscribers: subsText ? parseCount(subsText[1]) : 0, verified: false,
          videos: videos.map(v => Object.assign(v, { uploaderAvatar: v.uploaderAvatar || avatar })), nextpage: null,
        };
      },
      async feed(ids) {
        // channels one after another in small groups (the gate spaces the requests) – not 30 at once
        const lists = await Promise.all(ids.slice(0, 30).map(id => L.channel(id).then(c => c.videos.slice(0, 10)).catch(() => [])));
        return lists.flat();
      },
      /** ms until Strova asks YouTube for streams again (0 = not paused) */
      botPause(id) { return id ? Math.max(0, botWait(id) - Date.now()) : Math.max(0, botUntil - Date.now()); },
      /** the user asked to try again now */
      retryNow(id) { botUntil = 0; botHits = []; if (id) botIds.delete(id); else botIds.clear(); },
    };
    return L;
  }

  // ───────── Browser / app wiring ─────────
  /** fetch for YouTube.js that goes through the native HTTP client of the app (no CORS). */
  function nativeFetch() {
    const raw = rawFetch();
    // every request to YouTube's API goes through the gate (images and video data are not affected)
    return (input, init) => throttled(() => raw(input, init));
  }
  function rawFetch() {
    const tauriFetch = root.__TAURI__ && root.__TAURI__.http && root.__TAURI__.http.fetch;
    if (!tauriFetch) return root.fetch.bind(root); // Android: CapacitorHttp patches window.fetch natively
    return async (input, init = {}) => {
      const isReq = typeof Request !== 'undefined' && input instanceof Request;
      const url = isReq ? input.url : String(input);
      // Headers as a plain object; Origin '' tells the app's HTTP client to send no Origin at all –
      // otherwise it adds "tauri.localhost" and YouTube answers 403 (FreeTube/Electron doesn't have this problem).
      const headers = {};
      new Headers(init.headers || (isReq ? input.headers : undefined)).forEach((v, k) => { headers[k] = v; });
      if (!('origin' in headers)) headers.origin = '';
      const opts = { method: init.method || (isReq ? input.method : 'GET'), headers };
      if (init.signal) opts.signal = init.signal;
      let body = init.body;
      if (body === undefined && isReq && opts.method !== 'GET' && opts.method !== 'HEAD') body = await input.clone().arrayBuffer();
      if (body !== undefined && body !== null) opts.body = body;
      return tauriFetch(url, opts);
    };
  }

  function getInnertube() {
    if (ytPromise) return ytPromise;
    ytPromise = import(new URL('vendor/youtubei.js', document.baseURI).href /* relative to the page: this file may run as a hotfix (blob URL) */).then(async (mod) => {
      const Innertube = mod.Innertube || (mod.default && mod.default.Innertube);
      return Innertube.create({ fetch: nativeFetch(), lang: 'de', location: (root.Store && root.Store.settings().region) || 'DE', retrieve_player: false, generate_session_locally: true });
    }).catch((e) => { ytPromise = null; throw e; });
    return ytPromise;
  }

  const api = make(getInnertube);
  api.make = make;
  api.video = video;
  root.StrovaLocal = api;
})(typeof window !== 'undefined' ? window : globalThis);
