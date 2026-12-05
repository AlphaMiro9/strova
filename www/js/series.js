/* Strova – series: recognises episodes in video titles ("Name | Folge 3 | …", "Episode 12", "2. Folge", "Teil 4")
   and finds all episodes of the same series on the same channel, sorted – so you can watch in order
   and jump to the next episode. */
(function () {
  const EP = [
    /(?:^|[\s|–—\-:(\[#])(?:(?:staffel|season|s)\s*\d{1,2}\s*[,|–\-]?\s*)?(?:folge|episode|episodio|ep\.?|teil|part|eps?)\s*(\d{1,3})(?![\d\-–]|\s*[-–]\s*\d)/i,
    /(?:^|[\s|–—\-:(\[])(\d{1,3})\.\s*folge\b/i,
  ];
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();

  /** { n, base, key } or null */
  function parse(title) {
    const t = String(title || '');
    for (const re of EP) {
      const m = re.exec(t);
      if (!m) continue;
      const n = parseInt(m[1], 10);
      if (!n || n > 400) continue;
      let base = t.slice(0, m.index).replace(/[\s|–—\-:(\[#,]+$/, '').trim();
      if (base.length < 3) base = (t.slice(m.index + m[0].length).split('|').map(x => x.trim()).find(x => x.length > 2) || '');
      base = base.split('|')[0].replace(/[\s–—\-:]+$/, '').trim();
      if (norm(base).length < 3) continue;
      return { n, base, key: norm(base) };
    }
    return null;
  }

  const cache = new Map();
  /** All episodes of v's series: [{ n, video }] sorted by n (empty if v isn't an episode). */
  async function episodes(v) {
    const p = parse(v.title);
    if (!p) return [];
    const ck = (v.uploaderUrl || v.uploaderName || '') + '|' + p.key;
    if (cache.has(ck)) return cache.get(ck);
    const job = (async () => {
      const found = new Map([[p.n, v]]);
      const same = (x) => {
        if (!x || x.type !== 'video' || x.live) return false;
        if (v.uploaderUrl && x.uploaderUrl && x.uploaderUrl !== v.uploaderUrl) return false;
        if (!v.uploaderUrl && v.uploaderName && x.uploaderName && x.uploaderName !== v.uploaderName) return false;
        const q = parse(x.title);
        return q && q.key === p.key ? q : null;
      };
      const take = (items) => items.forEach(x => { const q = same(x); if (q && !found.has(q.n)) found.set(q.n, x); });
      const queries = [`${p.base} Folge`, `${p.base} ${v.uploaderName || ''} Episode`];
      for (const q of queries) {
        let page = null;
        for (let i = 0; i < 3; i++) { // up to 3 pages per query
          let r;
          try { r = await Piped.search(q, 'videos', page || undefined); } catch (e) { break; }
          take(r.items || []);
          page = r.nextpage;
          if (!page) break;
        }
      }
      return [...found.entries()].sort((a, b) => a[0] - b[0]).map(([n, video]) => ({ n, video }));
    })();
    cache.set(ck, job);
    job.catch(() => cache.delete(ck));
    return job;
  }

  /** Exactly episode n of v's series (targeted search, so gaps in the list don't matter). */
  async function find(v, n) {
    const p = parse(v.title);
    if (!p || n < 1) return null;
    const list = await episodes(v).catch(() => []);
    const hit = list.find(e => e.n === n);
    if (hit) return hit.video;
    for (const q of [`${p.base} Folge ${n}`, `${p.base} Episode ${n}`]) {
      let r; try { r = await Piped.search(q, 'videos'); } catch (e) { continue; }
      const x = (r.items || []).find(x => {
        if (x.type !== 'video') return false;
        if (v.uploaderUrl && x.uploaderUrl && x.uploaderUrl !== v.uploaderUrl) return false;
        const q2 = parse(x.title); return q2 && q2.key === p.key && q2.n === n;
      });
      if (x) { list.push({ n, video: x }); list.sort((a, b) => a.n - b.n); return x; }
    }
    return null;
  }

  /** Sorts a list so episodes of the same series follow each other in order (first appearance keeps its place). */
  function groupInOrder(list) {
    const groups = new Map(), out = [];
    list.forEach(v => {
      const p = v && !v.soapTeaser && parse(v.title);
      if (!p) { out.push(v); return; }
      const k = (v.uploaderUrl || v.uploaderName || '') + '|' + p.key;
      if (!groups.has(k)) { groups.set(k, []); out.push({ __group: k }); }
      groups.get(k).push(v);
    });
    return out.flatMap(x => (x.__group ? groups.get(x.__group).sort((a, b) => parse(a.title).n - parse(b.title).n) : [x]));
  }

  window.StrovaSeries = { parse, episodes, find, groupInOrder };
})();
