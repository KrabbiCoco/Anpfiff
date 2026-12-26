import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', htmlEntities: true, trimValues: true, parseTagValue: false });
const list = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
const text = v => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v));
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', ndash: '–', mdash: '—', hellip: '…', bdquo: '„', ldquo: '“', rdquo: '”' };

export const clean = v => text(v)
  .replace(/<[^>]*>/g, ' ')
  .replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return NAMED[e] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  })
  .replace(/\s+/g, ' ').trim();

export const httpUrl = v => {
  try { const u = new URL(text(v).trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; }
};

function image(it) {
  const media = [...list(it['media:content']), ...list(it['media:group']?.['media:content']), ...list(it['media:thumbnail']), ...list(it.enclosure)];
  for (const m of media) {
    const type = m['@type'] ?? '';
    if (type && !type.startsWith('image')) continue;
    if (m['@medium'] && m['@medium'] !== 'image') continue;
    const u = httpUrl(m['@url']);
    if (u) return u.replace(/^http:/, 'https:');
  }
  const html = text(it['content:encoded']) || text(it.description);
  return httpUrl(html.match(/<img[^>]+src=["']([^"']+)/i)?.[1]?.replace(/&amp;/g, '&')).replace(/^http:/, 'https:');
}

// Liest RSS 2.0, RSS 1.0 (ORF) und Atom.
export function parseFeed(xml) {
  const d = parser.parse(xml);
  const items = list(d.rss?.channel?.item ?? d['rdf:RDF']?.item ?? d.feed?.entry);
  return items.map(it => {
    const atom = list(it.link).find(l => l?.['@href'] && (l['@rel'] ?? 'alternate') === 'alternate');
    const date = new Date(text(it.pubDate) || text(it['dc:date']) || text(it.published) || text(it.updated));
    const video = /^[\w-]{11}$/.test(text(it['yt:videoId'])) ? text(it['yt:videoId']) : undefined;
    return {
      video,
      short: /youtube\.com\/shorts\//.test(atom?.['@href'] ?? ''),
      title: clean(it.title),
      summary: clean(it.description ?? it.summary).slice(0, 1200),
      url: httpUrl(atom?.['@href'] ?? list(it.link)[0]),
      date: isNaN(date) ? null : date.toISOString(),
      tags: [...list(it.category).map(c => clean(c?.['@term'] ?? c)), ...list(it['dc:subject']).map(clean)],
      image: video ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : image(it),
    };
  }).filter(i => i.title && i.url && i.date && !i.short);
}

// Großes Artikelbild aus den Metadaten der Seite. Leer, wenn es nur ein Platzhalter ist.
export function ogImage(html) {
  const tag = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/i)?.[0] ?? '';
  const u = httpUrl(tag.match(/content=["']([^"']+)/i)?.[1]?.replace(/&amp;/g, '&'));
  return /fallback/i.test(u) ? '' : u.replace(/^http:/, 'https:');
}

const RULES = [
  ['skispringen', /ski ?jump|skisp(rung|ring)|ski-?flieg|vierschanzen|schanzenrekord|\bschanze\b/i],
  ['darts', /\bdarts?\b|\bpdc\b|ally pally|\blittler\b|\bvan gerwen\b|\bsuljovic\b/i],
  ['skialpin', /fisalpine|alpine ski|downhill|ski ?alpin|alpin-?ski|ski-?weltcup|slalom|riesentorlauf|\btorlauf|\bsuper-?g\b|streif\b|hahnenkamm|\bstubec|\babfahrt(s|\b)/i],
  ['fussball', /fu(ß|ss)ball|(^|[^-\w])bundesliga|champions league|europa league|conference league|premier league|la liga|serie a|\bdfb|öfb|\buefa\b|\bfifa\b|\brapid\b|sturm graz|austria (wien|klagenfurt|salzburg|lustenau)|wiener austria|grazer ak|\bgak\b|\bwac\b|hartberg|wsg tirol|altach|manchester (city|united)|\bliverpool\b|\barsenal\b|\bchelsea\b|tottenham|real madrid|barcelona|bayern münchen|\bbvb\b|dortmund|karlsruhe|\bksc\b|juventus|\binter mailand|maradona|rubiales|mittelstürmer|zweite[nr]? liga|\blask\b|red bull salzburg|\bfc\b/i],
];
const OTHER = /snowboard|eishockey|basketball|handball|volleyball|tennis|formel ?1|motogp|american football|biathlon|langlauf|rodeln|\bnba\b|\bnfl\b|\bnhl\b/i;

// Ordnet eine Sportmeldung zu. null = gehört zu keinem gewünschten Thema.
export function sportOf({ title, summary = '', tags = [], url = '' }) {
  if (/snowboard/i.test(`${title} ${summary}`)) return null;
  const path = decodeURIComponent(url.replace(/^https?:\/\/[^/]+/, '').replace(/%(?![\da-f]{2})/gi, '')).replace(/[-/_]/g, ' ');
  for (const field of [tags.join(' | '), title]) {
    for (const [k, re] of RULES) if (re.test(field)) return k;
    if (OTHER.test(field)) return null;
  }
  for (const field of [path, summary]) for (const [k, re] of RULES) if (re.test(field)) return k;
  return null;
}

const AT = /österreich|övp|spö|fpö|neos|nationalrat|(^|[^a-zäöüß])(wien|graz|linz|salzburg|innsbruck|klagenfurt|bregenz|eisenstadt|st\. pölten|tirol|kärnten|steiermark|vorarlberg|burgenland)/i;

// Deutsche Redaktionen übernehmen manchmal englische Artikel.
export const englisch = t => (t.match(/\b(the|of|and|with|what|our|how|why|is|are|to|have|about)\b/gi) ?? []).length >= 2 && !/\b(der|die|das|und|ist|ein|eine|für|mit|von)\b/i.test(t);

export function topicOf(item, feed) {
  if (/-Forum\+/.test(item.title)) return null; // Leserforen, keine Meldungen
  if (!feed.lang && !item.video && englisch(`${item.title} ${item.summary ?? ''}`)) return null;
  if (feed.topic === 'vergleich') return null; // Nur zum Gegenprüfen.
  if (feed.topic === 'sport') return sportOf(item);
  if (feed.topic === 'text') return AT.test(item.title) ? 'oesterreich' : 'welt';
  if (feed.topic !== 'news') return feed.topic;
  const tags = item.tags.join(' ');
  if (/sport/i.test(tags)) return sportOf(item);
  if (/inland|österreich/i.test(tags)) return 'oesterreich';
  if (/ausland|international|welt/i.test(tags)) return 'welt';
  // Diese ORF-Ressorts nennen kein Land, daher entscheidet der Text.
  if (/chronik|wirtschaft|wetter|gesundheit|umwelt/i.test(tags)) return AT.test(`${item.title} ${item.summary}`) ? 'oesterreich' : 'welt';
  return null;
}
