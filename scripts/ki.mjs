import { clean, httpUrl } from './parse.mjs';

const get = (url) => fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'newsfeed-reader/1.0' } }).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; });

// Liest die Artikelliste, die in der Newsseite von Anthropic als JSON steckt.
export function parseAnthropic(html) {
  const json = html.replace(/\\"/g, '"'), found = new Map();
  for (const [, slug] of json.matchAll(/"slug":\{(?:"_type":"slug",)?"current":"([^"]+)"/g)) {
    if (found.has(slug)) continue;
    const link = html.match(new RegExp(`href="(/(?:[a-z-]+/)?${slug.replace(/[^\w-]/g, '')})"`))?.[1];
    const at = json.indexOf(`"current":"${slug}"`);
    const before = json.slice(Math.max(0, at - 3000), at), after = json.slice(at, at + 3000);
    const own = s => s.split(/"_id":/)[0];
    const near = before.split(/"_id":/).pop() + own(after);
    const title = near.match(/"title":"((?:[^"\\]|\\.)*)"/)?.[1], date = near.match(/"publishedOn":"(\d{4}-\d\d-\d\d)/)?.[1];
    if (link && title && date) found.set(slug, { title: clean(title), url: `https://www.anthropic.com${link}`, date: `${date}T12:00:00.000Z` });
  }
  return [...found.values()].map(i => ({ ...i, summary: '', image: '', topic: 'ki', source: 'Anthropic', lang: 'en' }));
}

// „Show HN“: Menschen stellen auf Hacker News eigene Projekte vor, die Community bewertet sie.
export function parseProjects(hits) {
  const seen = new Set();
  return hits.map(h => {
    const text = clean(clean(h.story_text)), title = clean(h.title).replace(/^Show HN:\s*/i, '');
    const all = `${title} ${text}`;
    return {
      title, summary: text.slice(0, 1500), date: h.created_at, image: '', topic: 'ki', kind: 'projekt', lang: 'en', source: 'Projekt auf Hacker News',
      url: httpUrl(h.url) || `https://news.ycombinator.com/item?id=${h.objectID}`,
      score: h.points + (/\bclaude\b/i.test(all) ? 1000 : 0), fits: /\b(claude|ai|llms?|agents?|vibe.?cod\w+)\b/i.test(all),
    };
  }).filter(i => i.fits && !seen.has(i.url) && seen.add(i.url)).sort((a, b) => b.score - a.score).map(({ score, fits, ...i }) => i);
}

export async function loadKi() {
  const since = Math.floor(Date.now() / 1000) - 14 * 86400;
  const hn = q => get(`https://hn.algolia.com/api/v1/search?query=${q}&tags=show_hn&numericFilters=created_at_i%3E${since},points%3E25&hitsPerPage=40`).then(r => r.json()).then(j => j.hits);
  const jobs = {
    Anthropic: async () => parseAnthropic(await (await get('https://www.anthropic.com/news')).text()).filter(i => Date.now() - Date.parse(i.date) < 14 * 864e5).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2),
    Projekte: async () => parseProjects((await Promise.all([hn('claude'), hn('ai')])).flat()).slice(0, 4),
  };
  return (await Promise.all(Object.entries(jobs).map(async ([name, f]) => {
    try { const r = await f(); console.log(`ok     ${name}: ${r.length}`); return r; } catch (e) { console.log(`FEHLER ${name}: ${e.message}`); return []; }
  }))).flat();
}
