/* Strova – "Lokal" source: talks to YouTube directly with YouTube.js, the same library FreeTube uses
   for its local API (no Piped/Invidious server in between).
   Only works in the desktop and Android apps: browsers block direct requests to YouTube (CORS).
   Streams come from YouTube's iOS / Android-VR clients, which hand out playable links without deciphering. */
(function (root) {
  let ytPromise = null;
  const STREAM_CLIENTS = ['ANDROID_VR', 'IOS'];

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
      async streams(id) {
        const tube = await yt();
        let info = null, lastErr = null;
        for (const client of STREAM_CLIENTS) {
          try {
            const i = await tube.getBasicInfo(id, { client });
            const st = i.playability_status && i.playability_status.status;
            if (st && st !== 'OK') { lastErr = new Error((i.playability_status.reason) || st); continue; }
            if (i.streaming_data && ((i.streaming_data.formats || []).length || (i.streaming_data.adaptive_formats || []).length || i.streaming_data.hls_manifest_url)) { info = i; break; }
          } catch (e) { lastErr = e; }
        }
        if (!info) throw lastErr || new Error('Keine Streams');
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
      async channel(id, nextpage) {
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
        const lists = await Promise.all(ids.slice(0, 30).map(id => L.channel(id).then(c => c.videos.slice(0, 10)).catch(() => [])));
        return lists.flat();
      },
    };
    return L;
  }

  // ───────── Browser / app wiring ─────────
  /** fetch for YouTube.js that goes through the native HTTP client of the app (no CORS). */
  function nativeFetch() {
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
