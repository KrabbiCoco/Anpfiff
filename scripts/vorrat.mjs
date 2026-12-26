// Baut den Artikelvorrat für „Entdecken“ aus ausgezeichneten Wikipedia-Artikeln. Von Hand starten: npm run vorrat
// Danach wurde die Liste von Hand auf spannende Artikel gekürzt. NEU=1 überschreibt diese Auswahl.
// Läuft langsam mit Pausen, hält sich an „Retry-After“ und setzt nach einem Abbruch fort.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { THEMEN, anfang } from '../public/interessen.js';
const ZIEL = 110, PROBE = 180, dir = new URL('../public/wissen/', import.meta.url);
const GUT = 'incategory:"Wikipedia:Exzellent|Wikipedia:Lesenswert"', warte = ms => new Promise(f => setTimeout(f, ms));
async function api(q) {
  for (let n = 0; n < 12; n++) {
    const r = await fetch('https://de.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, maxlag: 5, ...q }), { headers: { 'user-agent': 'newsfeed-reader/1.0' }, signal: AbortSignal.timeout(20000) });
    if (r.ok) { const d = await r.json(); if (!d.error) { await warte(700); return d.query ?? {}; } }
    await warte(Math.max(Number(r.headers.get('retry-after')) || 0, 3) * 1000);
  }
  throw new Error('Wikipedia antwortet nicht');
}
await mkdir(dir, { recursive: true });
for (const [k, [, , topic]] of Object.entries(THEMEN)) {
  const datei = new URL(`${k}.json`, dir);
  if (!process.env.NEU && await readFile(datei).then(() => 1, () => 0)) continue;
  try {
    const { search } = await api({ list: 'search', srlimit: PROBE, srprop: '', srnamespace: 0, srsort: 'random', srsearch: `${GUT} articletopic:${topic}` });
    const alle = [];
    for (let i = 0; i < search.length; i += 20) {
      const { pages = [] } = await api({ pageids: search.slice(i, i + 20).map(x => x.pageid).join('|'), prop: 'extracts|pageimages|info|pageviews', pvipdays: 14, inprop: 'url', exintro: 1, explaintext: 1, exlimit: 'max', piprop: 'thumbnail', pithumbsize: 960, pilimit: 'max' });
      alle.push(...pages);
    }
    const klicks = p => Object.values(p.pageviews ?? {}).reduce((a, b) => a + (b ?? 0), 0);
    const items = alle.filter(p => (p.extract ?? '').length > 160).sort((a, b) => klicks(b) * (b.thumbnail ? 3 : 1) - klicks(a) * (a.thumbnail ? 3 : 1)).slice(0, ZIEL)
      .map(p => ({ pageid: p.pageid, title: p.title, extract: anfang(p.extract), fullurl: p.fullurl, image: p.thumbnail?.source }));
    await writeFile(datei, JSON.stringify(items));
    console.log(k, alle.length, 'gelesen,', items.length, 'behalten,', items.filter(i => i.image).length, 'mit Bild');
  } catch (e) { console.log(k, 'FEHLER', e.message); }
}
