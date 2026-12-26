import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { ogImage, parseFeed, topicOf } from './parse.mjs';
import { articleText } from './article.mjs';
import { matcher } from './match.mjs';
import { loadKi } from './ki.mjs';

const root = new URL('../', import.meta.url);
const feeds = JSON.parse(await readFile(new URL('feeds.json', root), 'utf8'));
const MAX_AGE = 7 * 864e5, PER_TOPIC = 10, VIDEOS_PER_TOPIC = 3;

const pool = new Map(); // Alle Artikel aller Redaktionen, um zweite Quellen zu finden.
const results = await Promise.all(feeds.map(async feed => {
  try {
    const r = await fetch(feed.url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'newsfeed-reader/1.0' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = await r.arrayBuffer();
    const head = new TextDecoder('latin1').decode(buf.slice(0, 200));
    const charset = head.match(/encoding=["']([\w-]+)/i)?.[1] ?? 'utf-8';
    const all = parseFeed(new TextDecoder(charset).decode(buf));
    for (const i of all) if (!i.video && feed.topic !== 'ki' && !pool.has(i.url)) pool.set(i.url, { ...i, source: feed.name });
    const items = all.map(i => ({ ...i, topic: topicOf(i, feed), source: feed.name, summary: i.video ? '' : i.summary, ...(feed.lang && { lang: feed.lang }) })).filter(i => i.topic);
    console.log(`ok     ${feed.url}: ${all.length} gelesen, ${items.length} passend`);
    return items;
  } catch (e) {
    console.log(`FEHLER ${feed.url}: ${e.cause?.code ?? e.message}`);
    return [];
  }
}));

const second = {}, used = new Set(), kept = new Set();
const seen = new Set(), count = {};
const find = matcher([...pool.values()]);
const items = results.flat()
  .concat(await loadKi())
  .filter(i => Date.now() - Date.parse(i.date) < (i.kind || i.source === 'Anthropic' ? 14 * 864e5 : MAX_AGE) && Date.parse(i.date) < Date.now() + 36e5)
  .sort((a, b) => b.date.localeCompare(a.date))
  .filter(i => {
    const t = i.title.toLowerCase();
    if (seen.has(i.url) || seen.has(t) || used.has(i.url)) return false;
    seen.add(i.url).add(t);
    // Schon als Meldung einer anderen Redaktion im Feed: dort als zweite Quelle anhängen.
    if (!i.video && i.topic !== 'ki') {
      const twin = find(i).find(m => m.score > 0.25 && kept.has(m.item.url) && !second[m.item.url]);
      if (twin) { second[twin.item.url] = pool.get(i.url) ?? i; used.add(i.url); return false; }
    }
    const c = count[i.topic] ??= { all: 0, video: 0, press: 0 };
    // Im KI-Reiter: Platz für Projekte und Anthropic frei halten.
    if (i.topic === 'ki' && i.source === 'The Decoder' && ++c.press > 4) return false;
    if (i.topic === 'ki' && i.video && c.video >= 2) return false;
    if (c.all >= (i.topic === 'ki' ? 12 : PER_TOPIC) || (i.video && c.video >= VIDEOS_PER_TOPIC)) return false;
    c.all++;
    kept.add(i.url);
    if (i.video) c.video++;
    else if (i.topic !== 'ki') {
      // Zweiter Bericht zum selben Ereignis: wird mit dieser Meldung zusammengelegt statt extra gezeigt.
      const m = find(i).find(m => !used.has(m.item.url) && !seen.has(m.item.url));
      if (m) { second[i.url] = m.item; used.add(m.item.url); }
    }
    return true;
  })
  .map(({ tags, short, ...i }) => (second[i.url] ? { ...i, also: { source: second[i.url].source, url: second[i.url].url } } : i));

// Lieber die alte Ausgabe behalten als eine leere veröffentlichen.
if (!items.length) { console.error('Keine Meldungen geladen, news.json bleibt unverändert.'); process.exit(1); }
// Feeds liefern keine oder nur winzige Bilder, daher das große Bild vom Artikel holen.
const articles = {};
const queue = items.filter(i => !i.video).flatMap(i => (i.also ? [i, { url: i.also.url, parent: i }] : [i]));
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let i; (i = queue.shift());) {
    try {
      const r = await fetch(i.url, { signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'newsfeed-reader/1.0' } });
      if (!r.ok || !/html/.test(r.headers.get('content-type') ?? '')) continue;
      const html = await r.text();
      const img = ogImage(html);
      if (!i.parent) i.image = img || i.image;
      else i.parent.second_image = img;
      articles[i.url] = articleText(html);
    } catch { /* Bild vom Feed behalten */ }
  }
}));
for (const i of items) {
  if (i.also) articles[i.also.url] = `${second[i.url].title}\n${second[i.url].summary}\n${articles[i.also.url] ?? ''}`;
  if (!i.image && i.second_image) i.image = i.second_image;
  delete i.second_image;
}
await mkdir(new URL('build/', root), { recursive: true });
await writeFile(new URL('build/articles.json', root), JSON.stringify(articles));
await writeFile(new URL('public/news.json', root), JSON.stringify({ updated: new Date().toISOString(), items }));
console.log(`${items.length} Meldungen gespeichert, ${items.filter(i => i.video).length} Videos, ${items.filter(i => i.image).length} mit Bild, ${items.filter(i => i.also).length} mit zweiter Quelle`);
