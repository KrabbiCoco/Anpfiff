import test from 'node:test';
import assert from 'node:assert/strict';
import { compose, sentences } from '../scripts/sentences.mjs';
import { teaser, unsupported } from '../scripts/check.mjs';
import { matcher } from '../scripts/match.mjs';

test('Sätze: Datum trennt nicht, Fragen und Reste fallen weg', () => {
  const s = sentences('Die Siegerin steht am 5. Jänner in Bischofshofen endgültig fest. Kurz. Wer gewinnt denn nun diese lange Tournee heuer?');
  assert.deepEqual(s, ['Die Siegerin steht am 5. Jänner in Bischofshofen endgültig fest.']);
});
test('Kurztext besteht nur aus Originalsätzen, ohne Satz mit unklarem Bezug', () => {
  const l = ['Anna gewinnt das Rennen.', 'Sie war zuletzt verletzt.', 'Er kommt morgen.', 'Das Rennen war in Graz.'].map(text => ({ text, source: 'A' }));
  assert.equal(compose(l, [1, 2]), 'Anna gewinnt das Rennen. Sie war zuletzt verletzt.');
  assert.equal(compose(l, [4, 3, 99]), 'Anna gewinnt das Rennen. Das Rennen war in Graz.');
});
test('Erfundene Zahlen und Namen fallen auf', () => {
  const src = 'In 1.100 Orten sprach Verteidigungsminister Antti Hakkanen acht Minuten.';
  assert.deepEqual(unsupported('Der Minister Antti Hakkanen sprach 8 Minuten in 1100 Orten.', src), []);
  assert.ok(unsupported('Er sprach 9 Minuten.', src).includes('9'));
  assert.ok(unsupported('Laut Minister Peter Hakkanen war es so.', src).includes('peter'));
});
test('Teaser endet am Satzende', () => assert.equal(teaser(`${'a'.repeat(90)}. ${'b'.repeat(300)}`), `${'a'.repeat(90)}.`));
test('Zweite Quelle nur aus anderer Redaktion', () => {
  const d = new Date().toISOString(), x = (title, source, n) => ({ title, summary: '', source, url: String(n), date: d });
  const pool = [x('Karlsruhe trennt sich von Trainer Senft', 'ORF Sport', 1), x('Trainer Senft muss Karlsruhe verlassen', 'Sportschau', 2), x('Erdrutsch in Ecuador fordert Tote', 'Sportschau', 3), x('Wahl in Serbien', 'Sportschau', 4)];
  assert.deepEqual(matcher(pool)(pool[0]).map(m => m.item.url), ['2']);
});
test('Kein doppelter Inhalt aus zwei Quellen', () => {
  const l = [{ text: 'Österreich könne sich zur besseren Republik entwickeln, sagte Stocker.', source: 'A' }, { text: 'Österreich könne sich zur besseren Republik entwickeln, sagte Stocker heute.', source: 'B' }];
  assert.equal(compose(l, [1, 2]), l[0].text);
});
test('Eigene Texte sind kurz und vollständig', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const w of Object.values(JSON.parse(await readFile(new URL('../texte.json', import.meta.url), 'utf8')))) {
    assert.ok(w.titel && w.datum && w.text.split(/\s+/).length <= 50, w.titel);
  }
});
