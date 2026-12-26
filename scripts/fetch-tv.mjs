import { writeFile } from 'node:fs/promises';
import { CHANNELS, parseTv } from './tv-parse.mjs';
import { previous } from './site.mjs';

const VERSION = 1, MAX_AGE = 6 * 36e5, DAYS = 7; // Bei Änderungen am Filter VERSION erhöhen.
const out = new URL('../public/tv.json', import.meta.url);
const old = await previous('tv.json');
if (old?.version === VERSION && Date.now() - Date.parse(old.updated) < MAX_AGE) {
  await writeFile(out, JSON.stringify(old));
  console.log(`TV-Programm noch aktuell (${old.items.length} Termine)`);
  process.exit();
}
const day = i => new Date(Date.now() + i * 864e5).toLocaleDateString('de-AT', { timeZone: 'Europe/Vienna', day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('.', '-');
const jobs = Object.keys(CHANNELS).flatMap(c => Array.from({ length: DAYS }, (_, i) => [c, day(i)]));
const items = [];
let failed = 0;
const total = jobs.length;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let j; (j = jobs.shift());) {
    try {
      const r = await fetch(`https://tvheute.at/part/channel-shows/partial/${j[0]}/${j[1]}`, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'newsfeed-reader/1.0' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      items.push(...parseTv(await r.text(), j[0]));
    } catch (e) { failed++; console.log(`FEHLER ${j.join(' ')}: ${e.message}`); }
  }
}));
// Bei größeren Ausfällen gilt das letzte vollständige Programm weiter.
if (failed > total / 4) {
  console.log('TV-Programm unvollständig, bisheriger Stand bleibt.');
  if (old) await writeFile(out, JSON.stringify(old));
  process.exit();
}
const seen = new Set();
const unique = items.sort((a, b) => a.start.localeCompare(b.start)).filter(i => { const k = i.channel + i.start; return !seen.has(k) && seen.add(k); });
await writeFile(out, JSON.stringify({ version: VERSION, updated: new Date().toISOString(), items: unique }));
console.log(`${unique.length} TV-Termine gespeichert, ${failed} Abrufe fehlgeschlagen`);
