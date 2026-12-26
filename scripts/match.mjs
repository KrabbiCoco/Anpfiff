// Sucht zu einer Meldung Berichte anderer Redaktionen über dasselbe Ereignis.
const STOP = new Set('nach und oder aber der die das den dem des ein eine einen einem einer mit von vom für auf aus bei beim zum zur über unter gegen ohne wird werden wurde wurden sind sein seine seiner seinen ihre ihrer ihren haben hatte nicht noch auch mehr sich dass soll sollen kann können will wollen wieder schon jetzt heute gestern morgen montag dienstag mittwoch donnerstag freitag samstag sonntag jahr jahre jahren neue neuer neuen erste ersten erster zwei drei während weiter weitere viele alle sport saison'.split(' '));
export const publisher = s => (/^ORF|^ZIB/.test(s) ? 'ORF' : s);
const terms = i => new Set((`${i.title} ${i.summary.slice(0, 500)}`.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/kyjiw/g, 'kiew').match(/[\p{L}\d]{4,}/gu) ?? []).filter(w => !STOP.has(w)).map(w => w.slice(0, 7)));

export function matcher(pool) {
  const docs = pool.map(i => ({ i, t: terms(i), h: terms({ title: i.title, summary: '' }) })), df = new Map();
  for (const d of docs) for (const w of d.t) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = w => Math.log((docs.length + 1) / (df.get(w) ?? 1));
  const sum = s => [...s].reduce((n, w) => n + idf(w), 0);
  return item => {
    const t = terms(item), h = terms({ title: item.title, summary: '' });
    return docs.filter(d => publisher(d.i.source) !== publisher(item.source) && Math.abs(Date.parse(d.i.date) - Date.parse(item.date)) < 48 * 36e5)
      .map(d => {
        const shared = [...t].filter(w => d.t.has(w)), inTitle = [...h].filter(w => d.t.has(w)).length + [...d.h].filter(w => t.has(w)).length;
        return { item: d.i, shared, inTitle, score: sum(shared) / Math.sqrt(sum(t) * sum(d.t) || 1) };
      })
      .filter(m => m.score > 0.21 && m.shared.length >= 3 && m.inTitle >= 2).sort((a, b) => b.score - a.score);
  };
}
