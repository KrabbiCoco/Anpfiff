import { readFile, writeFile } from 'node:fs/promises';
import { ogImage, parseFeed, topicOf } from './parse.mjs';

const root = new URL('../', import.meta.url);
const feeds = JSON.parse(await readFile(new URL('feeds.json', root), 'utf8'));
const MAX_AGE = 7 * 864e5, PER_TOPIC = 10, VIDEOS_PER_TOPIC = 3;

const results = await Promise.all(feeds.map(async feed => {
  try {
    const r = await fetch(feed.url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'newsfeed-reader/1.0' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = await r.arrayBuffer();
    const head = new TextDecoder('latin1').decode(buf.slice(0, 200));
    const charset = head.match(/encoding=["']([\w-]+)/i)?.[1] ?? 'utf-8';
    const all = parseFeed(new TextDecoder(charset).decode(buf));
    const items = all.map(i => ({ ...i, topic: topicOf(i, feed), source: feed.name, summary: i.video ? '' : i.summary })).filter(i => i.topic);
    console.log(`ok     ${feed.url}: ${all.length} gelesen, ${items.length} passend`);
    return items;
  } catch (e) {
    console.log(`FEHLER ${feed.url}: ${e.cause?.code ?? e.message}`);
    return [];
  }
}));

const seen = new Set(), count = {};
const items = results.flat()
  .filter(i => Date.now() - Date.parse(i.date) < MAX_AGE && Date.parse(i.date) < Date.now() + 36e5)
  .sort((a, b) => b.date.localeCompare(a.date))
  .filter(i => {
    const t = i.title.toLowerCase();
    if (seen.has(i.url) || seen.has(t)) return false;
    seen.add(i.url).add(t);
    const c = count[i.topic] ??= { all: 0, video: 0 };
    if (c.all >= PER_TOPIC || (i.video && c.video >= VIDEOS_PER_TOPIC)) return false;
    c.all++;
    if (i.video) c.video++;
    return true;
  })
  .map(({ tags, short, ...i }) => i);

// Lieber die alte Ausgabe behalten als eine leere veröffentlichen.
if (!items.length) { console.error('Keine Meldungen geladen, news.json bleibt unverändert.'); process.exit(1); }
// Feeds liefern keine oder nur winzige Bilder, daher das große Bild vom Artikel holen.
const queue = items.filter(i => !i.video);
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let i; (i = queue.shift());) {
    try {
      const r = await fetch(i.url, { signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'newsfeed-reader/1.0' } });
      if (r.ok) i.image = ogImage(await r.text()) || i.image;
    } catch { /* Bild vom Feed behalten */ }
  }
}));
await writeFile(new URL('public/news.json', root), JSON.stringify({ updated: new Date().toISOString(), items }));
console.log(`${items.length} Meldungen gespeichert, ${items.filter(i => i.video).length} Videos, ${items.filter(i => i.image).length} mit Bild`);
