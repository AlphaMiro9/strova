/* Strova – background playback in the Android app (like Spotify): music and videos keep playing
   with the screen off or in another app. Talks to the native StrovaMedia plugin (scripts/android),
   which shows the media notification and keeps the app alive. Does nothing in the browser / desktop. */
(function () {
  const cap = window.Capacitor;
  const available = !!(cap && cap.getPlatform && cap.getPlatform() === 'android' && cap.nativePromise &&
    ((cap.PluginHeaders || []).some(p => p && p.name === 'StrovaMedia') || (cap.Plugins && 'StrovaMedia' in cap.Plugins)));
  let owner = null, handlers = {}, listening = false;

  function listen() {
    if (listening || !available) return;
    listening = true;
    try {
      cap.addListener('StrovaMedia', 'action', (data) => {
        const a = data && data.action; const h = handlers[a];
        if (h) { try { h(data.pos); } catch (e) { /* ignore */ } }
      });
    } catch (e) { listening = false; }
  }

  window.StrovaNative = {
    available,
    /** Shows/updates the notification + lock screen. who: 'music' | 'video';
        info: { title, artist, cover, duration, position (s), liked, canLike, playing, hasNext, hasPrev, on: {play,pause,next,prev,seek(s),like} } */
    update(who, info) {
      if (!available) return;
      listen();
      owner = who; handlers = info.on || handlers;
      cap.nativePromise('StrovaMedia', 'update', {
        title: info.title || 'Strova', artist: info.artist || '', playing: !!info.playing, hasNext: !!info.hasNext, hasPrev: !!info.hasPrev,
        cover: info.cover || '', duration: +info.duration > 0 && isFinite(info.duration) ? +info.duration : 0,
        position: +info.position >= 0 && isFinite(info.position) ? +info.position : -1, liked: !!info.liked, canLike: !!info.canLike,
      }).catch(() => {});
    },
    /** Removes the notification (only if `who` still owns it). */
    stop(who) {
      if (!available || (who && owner !== who)) return;
      owner = null; handlers = {};
      cap.nativePromise('StrovaMedia', 'stop', {}).catch(() => {});
    },
    owner: () => owner,
  };
})();
