import { entdecken, signal } from './entdecken.js';

// Was du bei den Nachrichten öffnest, zählt ein wenig für „Entdecken“.
const NEWS_THEMA = { fussball: 'sport', skialpin: 'sport', skispringen: 'sport', darts: 'sport', ki: 'technik', oesterreich: 'politik', welt: 'politik' };
let schliessen = null;
const TOPICS = {
  oesterreich: ['Österreich', '#b3202c'], welt: ['Welt', '#285a8c'], fussball: ['Fußball', '#1d6b43'],
  skialpin: ['Ski Alpin', '#0f6c7c'], skispringen: ['Skispringen', '#6a4794'], darts: ['Darts', '#96500f'], ki: ['KI', '#4b5563'],
};
// Bewusst begrenzt: Der Feed soll ein Ende haben.
const PER_TOPIC_OVERVIEW = 3, PER_TOPIC = 10, VIDEOS_OVERVIEW = 1;
const SHARE = 'M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v8.5h14V12';
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
// Auf diesem Gerät nicht abspielbare Videos merken und künftig weglassen.
const blocked = (() => { try { return new Set(JSON.parse(localStorage.getItem('blocked')) ?? []); } catch { return new Set(); } })();
function block(id) {
  blocked.add(id);
  try { localStorage.setItem('blocked', JSON.stringify([...blocked].slice(-200))); } catch { /* gesperrt */ }
}
let news = { items: [] }, tv = null, otherSports = false, topic = 'alle', error = '';

function ago(d) {
  const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4));
  if (m < 60) return `vor ${m} Min.`;
  if (m < 1440) return `vor ${Math.floor(m / 60)} Std.`;
  return new Date(d).toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });
}
// Player erst nach Antippen laden. Nach dem Ende zurück zum Vorschaubild, damit YouTube nichts vorschlägt.
function play(i, media) {
  const box = el('div', 'media video'), f = el('iframe');
  f.title = i.title; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.src = `https://www.youtube.com/embed/${i.video}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  const onMessage = e => {
    if (!box.isConnected) return removeEventListener('message', onMessage);
    if (e.source !== f.contentWindow || e.origin !== 'https://www.youtube.com') return;
    let d; try { d = JSON.parse(e.data); } catch { return; }
    // 100/101/150 heißt gelöscht oder gesperrt, andere Codes sind Störungen.
    if (d.event === 'onError' && [100, 101, 150].includes(d.info)) {
      removeEventListener('message', onMessage); block(i.video);
      box.replaceWith(el('p', 'unavailable', 'Dieses Video ist hier nicht verfügbar. Es wird künftig ausgeblendet.'));
      return;
    }
    if ((d.event === 'onStateChange' ? d.info : d.info?.playerState) === 0) { removeEventListener('message', onMessage); box.replaceWith(media); }
  };
  addEventListener('message', onMessage);
  f.onload = () => {
    const send = m => f.contentWindow?.postMessage(JSON.stringify({ id: i.video, channel: 'widget', ...m }), 'https://www.youtube.com');
    send({ event: 'listening' });
    for (const e of ['onError', 'onStateChange']) send({ event: 'command', func: 'addEventListener', args: [e] });
  };
  document.querySelectorAll('.media.video iframe').forEach(x => x.parentElement.stop());
  box.stop = () => box.replaceWith(media);
  box.append(f); media.replaceWith(box);
}
async function teilen(i) {
  try {
    if (navigator.share) await navigator.share({ title: i.title, url: i.url });
    else { await navigator.clipboard.writeText(i.url); $('status').textContent = 'Link kopiert.'; }
  } catch { /* abgebrochen */ }
}
function post(i) {
  const [name, color] = TOPICS[i.topic], a = el('article'); a.style.setProperty('--c', color);
  const meta = el('div', 'meta'), time = el('time', '', ago(i.date)); time.dateTime = i.date;
  meta.append(el('span', 'dot'), el('b', '', i.kind === 'projekt' ? 'Projekt' : name), el('span', '', i.source), time);
  const media = el('a', 'media'); media.href = i.url; media.target = '_blank'; media.rel = 'noopener noreferrer';
  if (i.video) media.onclick = e => { e.preventDefault(); play(i, media); };
  const copy = el('div', 'copy'), title = el('h2', '', i.title);
  const poster = () => { media.classList.remove('photo', 'clip'); media.replaceChildren(el('span', 'poster', i.title)); title.remove(); };
  copy.append(title);
  if (i.image) {
    const img = el('img'); img.loading = 'lazy'; img.alt = i.title; img.onerror = poster; img.src = i.image;
    media.classList.add(i.video ? 'clip' : 'photo'); media.append(img);
    if (i.video) { media.setAttribute('aria-label', `Video abspielen: ${i.title}`); const p = el('span', 'play'); p.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg>'; media.append(p); }
  } else poster();
  if (i.summary && i.summary !== i.title) copy.append(el('p', '', i.summary));
  const more = el('a', '', i.video ? 'Auf YouTube öffnen' : i.kind === 'projekt' ? 'Projekt ansehen' : `Weiterlesen bei ${i.source}`); more.href = i.url; more.target = '_blank'; more.rel = 'noopener noreferrer';
  copy.append(more);
  if (i.written) copy.append(el('p', 'sources', 'Text von Claude (KI) geschrieben'));
  if (i.translated) copy.append(el('p', 'sources', i.translated === 'titel' ? `Titel von KI übersetzt${i.video ? ', Video auf Englisch' : ''}` : 'Von KI aus dem Englischen übersetzt und gekürzt'));
  if (!i.video && i.topic !== 'ki') {
    const src = el('p', 'sources', i.also ? 'Aus 2 Quellen: ' : 'Bisher nur 1 Quelle: ');
    [i, i.also].filter(Boolean).forEach((q, n) => { if (n) src.append(' und '); const l = el('a', '', q.source); l.href = q.url; l.target = '_blank'; l.rel = 'noopener noreferrer'; src.append(l); });
    more.replaceWith(src);
  }
  const actions = el('div', 'actions'), share = el('button');
  share.setAttribute('aria-label', 'Teilen');
  share.innerHTML = `<svg viewBox="0 0 24 24"><path d="${SHARE}"/></svg>`;
  share.onclick = () => teilen(i);
  actions.append(share);
  a.addEventListener('click', e => { if (e.target.closest('a')) signal(NEWS_THEMA[i.topic], 'news'); });
  a.append(meta, media, actions, copy);
  return a;
}
const TZ = { timeZone: 'Europe/Vienna' };
const clock = d => new Date(d).toLocaleTimeString('de-AT', { ...TZ, hour: '2-digit', minute: '2-digit' });
const dayKey = d => new Date(d).toLocaleDateString('de-AT', { ...TZ, day: 'numeric', month: 'numeric', year: 'numeric' });
function dayName(d) {
  const diff = [0, 1].find(n => dayKey(Date.now() + n * 864e5) === dayKey(d));
  const date = new Date(d).toLocaleDateString('de-AT', { ...TZ, weekday: 'long', day: 'numeric', month: 'long' });
  return diff === undefined ? date : `${['Heute', 'Morgen'][diff]}, ${date}`;
}
function renderTv() {
  const upcoming = (tv?.items ?? []).filter(i => new Date(i.stop) > Date.now());
  const items = upcoming.filter(i => otherSports || TOPICS[i.topic]);
  const label = el('label', 'other'), box = el('input'); box.type = 'checkbox'; box.checked = otherSports;
  box.onchange = () => { otherSports = box.checked; render(); };
  label.append(box, 'Auch andere Sportarten zeigen');
  const list = el('div', 'tv'); let last = '';
  for (const i of items) {
    if (dayKey(i.start) !== last) { last = dayKey(i.start); list.append(el('h2', '', dayName(i.start))); }
    const row = el('div', 'show'); row.style.setProperty('--c', TOPICS[i.topic]?.[1] ?? '#6b7471');
    const time = el('time', '', clock(i.start)); time.dateTime = i.start; time.append(el('small', '', `bis ${clock(i.stop)}`));
    const info = el('div'), where = el('p', 'where'); where.append(el('b', '', i.channel));
    const now = new Date(i.start) <= Date.now();
    if (now || i.live) where.append(el('span', 'badge', now ? 'Läuft gerade' : 'Live'));
    info.append(el('span', 'sport', TOPICS[i.topic]?.[0] ?? 'Sport'), el('h3', '', i.title));
    if (i.series) info.append(el('p', 'series', i.series));
    info.append(where);
    if (i.stream) {
      const a = el('a', 'stream', `Kostenloser Livestream: ${i.stream.name}`); a.href = i.stream.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      info.append(a);
      if (i.stream.geo) info.append(el('p', 'series', 'In Österreich eventuell gesperrt'));
    }
    row.append(time, info); list.append(row);
  }
  $('feed').replaceChildren(label, list);
  $('end').hidden = true;
  $('status').textContent = !tv ? 'Das TV-Programm konnte nicht geladen werden.'
    : `Übertragungen im Free-TV für die nächsten Tage, ohne Wiederholungen und Highlights. Änderungen möglich. Stand: ${ago(tv.updated)}${items.length ? '' : '. Gerade ist nichts eingetragen.'}`;
}
function render() {
  const tabs = [['alle', 'Überblick'], ['entdecken', 'Entdecken'], ['tv', 'Im TV'], ...Object.entries(TOPICS).map(([k, v]) => [k, ...v])];
  $('topics').replaceChildren(...tabs.map(([k, label, c]) => {
    const b = el('button', '', label); b.setAttribute('aria-pressed', k === topic); if (c) b.style.setProperty('--c', c);
    b.onclick = () => { topic = k; render(); scrollTo(0, 0); $('topics').querySelector('[aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' }); };
    return b;
  }));
  schliessen?.(); schliessen = null;
  if (topic === 'entdecken') { $('end').hidden = true; schliessen = entdecken({ feed: $('feed'), status: $('status'), el, news: news.items, teilen }); return; }
  if (topic === 'tv') return renderTv();
  const count = {}, max = topic === 'alle' ? PER_TOPIC_OVERVIEW : (topic === 'ki' ? 12 : PER_TOPIC);
  const items = news.items.filter(i => {
    if (blocked.has(i.video) || !TOPICS[i.topic] || (topic === 'alle' ? i.topic === 'ki' : i.topic !== topic)) return false;
    const c = count[i.topic] ??= { all: 0, video: 0 };
    if (c.all >= max || (topic === 'alle' && i.video && c.video >= VIDEOS_OVERVIEW)) return false;
    c.all++; if (i.video) c.video++;
    return true;
  });
  $('feed').replaceChildren(...items.map(post));
  $('end').hidden = !items.length;
  $('status').textContent = error || (items.length ? `${items.length} ${items.length === 1 ? 'Meldung' : 'Meldungen'}, aktualisiert ${ago(news.updated)}` : 'Zu diesem Thema gibt es gerade keine Meldungen.');
}
async function refresh() {
  $('status').textContent = 'Lade Meldungen …';
  try {
    const r = await fetch('news.json', { cache: 'no-cache' }); if (!r.ok) throw 0;
    news = await r.json(); error = '';
  } catch { error = 'Die Meldungen konnten nicht geladen werden. Prüfe deine Verbindung und lade neu.'; }
  try { const r = await fetch('tv.json', { cache: 'no-cache' }); if (r.ok) tv = await r.json(); } catch { /* letzter Stand bleibt */ }
  render();
}
$('reload').onclick = refresh;
document.addEventListener('visibilitychange', () => { if (!document.hidden && topic !== 'entdecken' && Date.now() - Date.parse(news.updated ?? 0) > 18e5) refresh(); });
refresh();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
