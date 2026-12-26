import { THEMEN, anfang, auslese, deute, lerne, mische, rate, stufe, waehle } from './interessen.js';

// Endloser Wissens-Feed: ausgezeichnete Wikipedia-Artikel, live geladen, gemischt mit neuen Wissenschaftsmeldungen.
// Was interessiert, wird nur auf diesem Gerät gespeichert.
const API = 'https://de.wikipedia.org/w/api.php', PAUSE = 25;
const lade = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* gesperrt */ } };
let punkte = lade('interessen', {}), aehnlich = [];
const gesehen = new Set(lade('gesehen', []));
export function signal(thema, art) { punkte = lerne(punkte, thema, art); merke('interessen', punkte); }
function abhaken(id) { gesehen.add(id); merke('gesehen', [...gesehen].slice(-2000)); }

async function suche(suchtext, extra = {}) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', formatversion: 2, origin: '*', generator: 'search', gsrnamespace: 0, gsrlimit: 20, gsrsearch: suchtext, ...extra,
    prop: 'extracts|pageimages|info|pageviews', pvipdays: 7, inprop: 'url', exintro: 1, explaintext: 1, exlimit: 'max', piprop: 'thumbnail', pithumbsize: 960, pilimit: 'max',
  });
  let r;
  for (let n = 0; ; n++) {
    r = await fetch(`${API}?${q}`, { signal: AbortSignal.timeout(12000) });
    if (r.status !== 429 || n >= 3) break;
    await new Promise(f => setTimeout(f, 1500 * 2 ** n)); // Wikipedia bittet um eine Pause.
  }
  if (!r.ok) throw new Error(r.status);
  const d = await r.json();
  if (d.error) throw new Error(d.error.code);
  return (d.query?.pages ?? []).filter(p => (p.extract ?? '').length > 120 && !gesehen.has(`w${p.pageid}`));
}
const GUT = 'incategory:"Wikipedia:Exzellent|Wikipedia:Lesenswert"';
const vorrat = {}, geladen = {};
// Zuerst der mitgelieferte Vorrat. Erst wenn ein Thema durchgelesen ist, wird live bei Wikipedia nachgeladen.
async function mitgeliefert(thema) {
  const r = await fetch(`wissen/${thema}.json`); if (!r.ok) return [];
  return mische((await r.json()).filter(p => !gesehen.has(`w${p.pageid}`)));
}
async function ausWikipedia(thema) {
  const v = vorrat[thema] ??= [];
  if (!v.length && !geladen[thema]) { const l = await mitgeliefert(thema).catch(() => null); if (l) { geladen[thema] = true; v.push(...l); } }
  if (!v.length) v.push(...auslese(await suche(`${GUT} articletopic:${THEMEN[thema][2]}`, { gsrsort: 'random' })));
  return v.shift();
}
const karte = (p, thema, grund) => ({ id: `w${p.pageid}`, thema, grund, title: p.title, text: anfang(p.extract), url: p.fullurl, image: p.image ?? p.thumbnail?.source, quelle: 'Wikipedia', lizenz: true });

export function entdecken({ feed, status, el, news, teilen }) {
  let aktiv = true, laedt = false, anzahl = 0, fehler = 0;
  const zuletzt = [], hier = new Set(), leereThemen = new Set();
  const frisch = news.filter(i => i.topic === 'wissen' && !gesehen.has(i.url))
    .map(i => ({ id: i.url, thema: rate(`${i.title} ${i.summary}`), title: i.title, text: i.summary, url: i.url, image: i.image, quelle: i.source, neu: true }));

  const box = el('details', 'interessen'), liste = el('div', 'themen');
  box.append(el('summary', '', 'Was dich interessiert'), el('p', '', 'Die App lernt aus Lesezeit, geöffneten Artikeln und den Knöpfen „Mehr davon“ und „Weniger“. Das bleibt auf diesem Handy.'), liste);
  const themenliste = () => liste.replaceChildren(...Object.entries(THEMEN).sort(([a], [b]) => (punkte[b] ?? 0) - (punkte[a] ?? 0)).map(([k, [name]]) => {
    const z = el('div', 'thema'), minus = el('button', '', '−'), plus = el('button', '', '+');
    minus.setAttribute('aria-label', `${name}: weniger`); plus.setAttribute('aria-label', `${name}: mehr`);
    const wert = el('span', 'stufe', stufe(punkte[k] ?? 0)), knopf = art => () => { signal(k, art); wert.textContent = stufe(punkte[k]); };
    minus.onclick = knopf('weniger'); plus.onclick = knopf('mehr');
    z.append(el('span', '', name), wert, minus, plus);
    return z;
  }), Object.assign(el('button', 'zurueck', 'Alles Gelernte löschen'), { onclick: () => { punkte = {}; merke('interessen', {}); themenliste(); } }));
  box.ontoggle = () => { if (box.open) themenliste(); };
  const strom = el('div'), ende = el('div', 'nachlader');
  feed.replaceChildren(box, strom, ende);

  // Verweildauer: Es zählt nur, solange der Text im Bild und die App im Vordergrund ist.
  const uhr = new Map();
  const stopp = a => { const u = uhr.get(a); if (u?.seit) { u.zeit += (performance.now() - u.seit) / 1000; u.seit = 0; } };
  const auge = new IntersectionObserver(es => es.forEach(e => {
    const u = uhr.get(e.target); if (!u) return;
    if (e.isIntersecting) { u.seit ||= performance.now(); u.da = true; return; }
    stopp(e.target);
    if (u.da && !u.fertig && e.boundingClientRect.top < 0) { // Nach oben hinausgescrollt: auswerten.
      u.fertig = true; abhaken(u.i.id);
      const art = deute(u.zeit, u.i.text.length + u.i.title.length); if (art) signal(u.i.thema, art);
    }
  }), { threshold: 0.6 });
  const sicht = () => uhr.forEach((u, a) => { if (document.hidden) stopp(a); else { const r = a.getBoundingClientRect(); if (r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.3) u.seit ||= performance.now(); } });
  document.addEventListener('visibilitychange', sicht);

  function beitrag(i) {
    const [name, farbe] = THEMEN[i.thema], a = el('article'); a.style.setProperty('--c', farbe);
    const meta = el('div', 'meta'); meta.append(el('span', 'dot'), el('b', '', name)); if (i.neu) meta.append(el('span', '', 'Neu'));
    if (i.grund) meta.append(el('span', 'grund', `weil dich „${i.grund}“ interessiert`));
    const link = (cls, t) => { const l = el('a', cls, t); l.href = i.url; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.onclick = () => { signal(i.thema, 'geoeffnet'); if (i.lizenz) aehnlich.push(i); }; return l; };
    const media = link('media'), copy = el('div', 'copy'), h = el('h2', '', i.title);
    const poster = () => { media.classList.remove('photo'); media.replaceChildren(el('span', 'poster', i.title)); h.remove(); };
    if (i.image) { const img = el('img'); img.alt = i.title; img.loading = 'lazy'; img.onerror = poster; img.src = i.image; media.classList.add('photo', 'ganz'); media.append(img); } else poster();
    copy.append(...(i.image ? [h] : []), el('p', '', i.text), link('', `Weiterlesen bei ${i.quelle}`));
    if (i.lizenz) copy.append(el('p', 'sources', 'Text: Wikipedia (gekürzt), CC BY-SA 4.0'));
    const k = el('div', 'wahl'), mehr = el('button', '', 'Mehr davon'), weniger = el('button', '', 'Weniger'), tl = el('button', '', 'Teilen');
    const waehlt = (b, art) => () => { if (mehr.disabled) return; mehr.disabled = weniger.disabled = true; b.classList.add('an'); signal(i.thema, art); if (art === 'mehr' && i.lizenz) aehnlich.push(i); uhr.get(a).fertig = true; abhaken(i.id); };
    mehr.onclick = waehlt(mehr, 'mehr'); weniger.onclick = waehlt(weniger, 'weniger');
    tl.onclick = () => { signal(i.thema, 'geteilt'); teilen(i); };
    k.append(mehr, weniger, tl); a.append(meta, media, k, copy);
    uhr.set(a, { i, zeit: 0, seit: 0 }); auge.observe(copy.parentElement);
    return a;
  }
  async function naechster() {
    // Zu etwas, das dir gefallen hat, bald etwas Ähnliches zeigen.
    if (aehnlich.length && anzahl % 3 === 0) {
      const i = aehnlich.shift();
      const p = (await suche(`morelikethis:"${i.title.replaceAll('"', '')}" ${GUT}`).catch(() => [])).find(p => !hier.has(`w${p.pageid}`));
      if (p) return karte(p, i.thema, i.title);
    }
    const thema = waehle(punkte, [...zuletzt.slice(-2), ...leereThemen]);
    const n = frisch.findIndex(i => i.thema === thema);
    if (frisch.length && (n >= 0 || anzahl % 5 === 1)) return frisch.splice(Math.max(n, 0), 1)[0];
    // Fällt ein Thema aus, geht es mit den anderen weiter.
    const p = await ausWikipedia(thema).catch(() => null);
    if (!p) { leereThemen.add(thema); return null; }
    return karte(p, thema);
  }
  async function mehr() {
    if (laedt || !aktiv) return;
    laedt = true; ende.textContent = 'Lade weitere Beiträge …';
    for (let k = 0, leer = 0; k < 5 && aktiv;) {
      let i;
      try { i = await naechster(); fehler = 0; } catch { i = frisch.shift(); }
      if (!aktiv) return;
      if (!i || hier.has(i.id)) { if (++leer > 40 || leereThemen.size >= Object.keys(THEMEN).length) { fehler++; break; } continue; }
      hier.add(i.id); zuletzt.push(i.thema); anzahl++; k++;
      strom.append(beitrag(i));
      if (anzahl % PAUSE === 0) strom.append(el('p', 'pause', `${anzahl} Beiträge geschafft. Guter Moment für eine Pause.`));
    }
    laedt = false; ende.replaceChildren();
    if (fehler) ende.append(el('p', '', 'Es konnten keine weiteren Beiträge geladen werden.'), Object.assign(el('button', 'zurueck', 'Nochmal versuchen'), { onclick: () => { leereThemen.clear(); mehr(); } }));
    else if (ende.getBoundingClientRect().top < innerHeight + 1600) requestAnimationFrame(mehr);
  }
  const wache = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && !fehler) mehr(); }, { rootMargin: '1500px' });
  wache.observe(ende);
  status.textContent = 'Wissenswertes ohne Ende. Je mehr du liest, desto besser passt es zu dir.';
  return () => { aktiv = false; auge.disconnect(); wache.disconnect(); document.removeEventListener('visibilitychange', sicht); };
}
