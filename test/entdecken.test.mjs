import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMEN, anfang, auslese, deute, lerne, rate, waehle } from '../public/interessen.js';

const verteilung = p => { const n = {}; let z = []; for (let i = 0; i < 8000; i++) { const t = waehle(p, z); z = [...z, t].slice(-2); n[t] = (n[t] ?? 0) + 1; } return n; };
test('Interessen verschieben die Auswahl, Neues bleibt möglich', () => {
  let p = {};
  for (let i = 0; i < 3; i++) p = lerne(p, 'weltraum', 'mehr');
  for (let i = 0; i < 2; i++) p = lerne(p, 'musik', 'weniger');
  const n = verteilung(p);
  assert.ok(n.weltraum > 8000 * 0.2, String(n.weltraum));
  assert.ok((n.musik ?? 0) < 60, String(n.musik));
  assert.ok(Object.keys(THEMEN).filter(k => k !== 'musik').every(k => n[k] > 0));
});
test('Gelerntes bleibt begrenzt und verblasst', () => {
  let p = {}; for (let i = 0; i < 50; i++) p = lerne(p, 'sport', 'mehr');
  assert.equal(p.sport, 8);
  for (let i = 0; i < 100; i++) p = lerne(p, 'natur', 'gelesen');
  assert.ok(p.sport < 5.5);
  assert.deepEqual(lerne({}, 'gibtsnicht', 'mehr'), {});
});
test('Lesezeit wird gedeutet', () => {
  assert.equal(deute(0.8, 400), 'uebersprungen'); assert.equal(deute(6, 400), null);
  assert.equal(deute(20, 400), 'gelesen'); assert.equal(deute(900, 400), null);
});
test('Anfang endet am Satzende', () => {
  const t = 'Der Turm wurde am 5. Jänner 1900 von Dr. Huber eröffnet. ' + 'Er ist sehr hoch und steht am Rand der Stadt. '.repeat(12);
  const a = anfang(t); assert.ok(a.startsWith('Der Turm wurde am 5. Jänner 1900 von Dr. Huber eröffnet.') && a.endsWith('Stadt.') && a.length <= 380);
});
test('Meldungen bekommen ein Thema', () => { assert.equal(rate('Größter Supermond des Jahres'), 'weltraum'); assert.equal(rate('Krebsfälle sinken'), 'koerper'); });
test('Fremdwort-Klammern fallen weg, Lebensdaten bleiben', () => {
  assert.equal(anfang('Pompeji (lateinisch Pompeii, griechisch Πομπηΐα) war eine Stadt.'), 'Pompeji war eine Stadt.');
  assert.equal(anfang('Kurt Gödel (* 28. April 1906 in Brünn; † 14. Jänner 1978) war ein Logiker.'), 'Kurt Gödel (* 28. April 1906 in Brünn; † 14. Jänner 1978) war ein Logiker.');
});
test('Auslese bevorzugt viel gelesene Artikel mit Bild', () => {
  const l = Array.from({ length: 10 }, (_, n) => ({ n, pageviews: { a: 10 ** (n / 2), b: null }, thumbnail: n > 4 ? {} : undefined }));
  assert.deepEqual(auslese(l).map(x => x.n).sort(), [4, 5, 6, 7, 8, 9]); assert.equal(auslese([]).length, 0);
});
test('Englische Artikel deutscher Redaktionen fallen weg', async () => {
  const { englisch } = await import('../scripts/parse.mjs');
  assert.ok(englisch('What a chimp war reveals about humans Our primate cousins have divisive politics, too'));
  assert.ok(!englisch('„The Voice of Germany“: Das ist die Siegerin of the year'));
});
