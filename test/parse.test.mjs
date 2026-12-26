import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, ogImage, sportOf, topicOf, clean } from '../scripts/parse.mjs';

test('RSS 1.0 mit Thema', () => {
  const [i] = parseFeed(`<rdf:RDF><item><title>Test &amp; Titel</title><link>https://example.org/a</link><dc:subject>Inland</dc:subject><dc:date>2026-01-02T10:00:00+01:00</dc:date></item></rdf:RDF>`);
  assert.equal(i.title, 'Test & Titel');
  assert.equal(i.date, '2026-01-02T09:00:00.000Z');
  assert.equal(topicOf(i, { topic: 'news' }), 'oesterreich');
});
test('RSS 2.0 mit Bild, gefährliche Links fallen weg', () => {
  const r = parseFeed(`<rss><channel><item><title>A</title><link>https://example.org/a</link><pubDate>Fri, 02 Jan 2026 10:00:00 GMT</pubDate><enclosure url="https://example.org/a.jpg" type="image/jpeg"/></item><item><title>B</title><link>javascript:alert(1)</link><pubDate>Fri, 02 Jan 2026 10:00:00 GMT</pubDate></item></channel></rss>`);
  assert.equal(r.length, 1);
  assert.equal(r[0].image, 'https://example.org/a.jpg');
});
test('Atom', () => {
  const [i] = parseFeed(`<feed><entry><title>A</title><link href="https://example.org/a"/><updated>2026-01-02T10:00:00Z</updated></entry></feed>`);
  assert.equal(i.url, 'https://example.org/a');
});
test('Sportarten', () => {
  const s = title => sportOf({ title });
  assert.equal(s('Vierschanzentournee startet in Oberstdorf'), 'skispringen');
  assert.equal(s('Darts-WM: Favorit weiter'), 'darts');
  assert.equal(s('Riesentorlauf in Sölden abgesagt'), 'skialpin');
  assert.equal(s('Slalom der Damen am Semmering'), 'skialpin');
  assert.equal(s('ÖFB-Team trifft auf Deutschland'), 'fussball');
  assert.equal(s('Tennis: Finale in Wien'), null);
  assert.equal(s('Handball-Bundesliga: Kiel gewinnt'), null);
});
test('Text säubern', () => assert.equal(clean('<b>F&uuml;r</b>&#8211;x'), 'Für –x'));
test('früher übersehene Meldungen', () => {
  assert.equal(sportOf({ title: 'Verbessert beim Nachtslalom in Madonna' }), 'skialpin');
  assert.equal(sportOf({ title: 'Manchester City droht Strafe' }), 'fussball');
  assert.equal(sportOf({ title: 'Letzter Ritt', summary: 'Im alpinen Snowboard-Weltcup' }), null);
  const n = (tag, title, summary = '') => topicOf({ title, summary, tags: [tag], url: '' }, { topic: 'news' });
  assert.equal(n('Wetter', 'Große Lawinengefahr', 'In den Bergen Österreichs'), 'oesterreich');
  assert.equal(n('Chronik', 'Flüge in Japan gestrichen'), 'welt');
  assert.equal(topicOf({ title: 'Ski-Forum+: Saison', tags: [] }, { topic: 'sport' }), null);
});
test('YouTube: Videos ja, Shorts nein', () => {
  const e = (id, path) => `<entry><yt:videoId>${id}</yt:videoId><title>A</title><link rel="alternate" href="https://www.youtube.com/${path}"/><published>2026-01-02T10:00:00+00:00</published></entry>`;
  const r = parseFeed(`<feed>${e('aaaaaaaaaaa', 'watch?v=aaaaaaaaaaa')}${e('bbbbbbbbbbb', 'shorts/bbbbbbbbbbb')}</feed>`);
  assert.deepEqual(r.map(i => i.video), ['aaaaaaaaaaa']);
});
test('Artikelbild', () => {
  assert.equal(ogImage('<meta property="og:image" content="https://example.org/a?b=1&amp;c=2" />'), 'https://example.org/a?b=1&c=2');
  assert.equal(ogImage('<meta property="og:image" content="/og-fallback-sport.png" />'), '');
});
