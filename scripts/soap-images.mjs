// Generates the AI pictures for the Strova Originals soaps and stores them in www/soaps/img
// (so the Originals open instantly and offline). Run: node scripts/soap-images.mjs [--force]
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
globalThis.window = globalThis;
new Function(await readFile(new URL('www/js/soaps.js', root), 'utf8'))();
const jobs = globalThis.Soaps.imageJobs();
const out = new URL('www/soaps/', root);
await mkdir(new URL('img/', out), { recursive: true });
await mkdir(new URL('bank/', out), { recursive: true });
const force = process.argv.includes('--force');
console.log(jobs.length, 'Bilder');
let done = 0;
async function one(job) {
  const file = new URL(job.key + '.jpg', out);
  if (!force) { try { await access(file); done++; return; } catch (e) { /* missing */ } }
  const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(job.prompt) + `?width=576&height=1024&nologo=true&seed=${job.seed}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!r.ok || !/image/.test(r.headers.get('content-type') || '')) throw new Error('HTTP ' + r.status);
      await writeFile(file, Buffer.from(await r.arrayBuffer()));
      await new Promise(r => setTimeout(r, 46000)); // free limit: 1 picture every 45 s
      console.log(++done + '/' + jobs.length, job.key);
      return;
    } catch (e) { console.warn('retry', job.key, e.message); await new Promise(r => setTimeout(r, 47000)); }
  }
  console.error('FEHLER', job.key);
}
const queue = jobs.slice();
await Promise.all(Array.from({ length: 1 }, async () => { while (queue.length) await one(queue.shift()); }));
