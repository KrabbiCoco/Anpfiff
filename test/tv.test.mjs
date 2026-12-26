import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTv } from '../scripts/tv-parse.mjs';

const row = (title, sub, detail, a = '20:00', b = '22:00', type = 'Sport') => `<tr><span class="type ">${type}</span><div data-start='2026-01-02T${a}:00+01:00' data-stop='2026-01-02T${b}:00+01:00'></div><strong title="x">${title}</strong><span class="sub">${sub}</span><div class="info__subtitle">${detail}</div>`;
test('TV: Bewerb mit Zeit, Sender und Sportart', () => {
  const [i] = parseTv(row('FIS Ski Weltcup', 'SKI ALPIN Abfahrt', 'Abfahrt'), 'orf1');
  assert.deepEqual([i.topic, i.title, i.channel, i.start], ['skialpin', 'Abfahrt', 'ORF 1', '2026-01-02T19:00:00.000Z']);
});
test('TV: keine Wiederholungen, Highlights, Countdowns und anderes Programm', () => {
  const html = row('Darts - WM', 'DARTS Runde 1', '') + row('Ski (Wh.)', 'SKI ALPIN', '') + row('Ski', 'SKI ALPIN Slalom, Highlights', '') + row('Ski', 'SKI ALPIN Der Countdown', '') + row('Ski', 'SKI ALPIN', '', '20:00', '20:10') + row('Film', 'DARTS', '', '20:00', '22:00', 'Film');
  assert.equal(parseTv(html, 'sport1').length, 0);
  assert.equal(parseTv(row('Darts Live - WM', 'DARTS Runde 1', ''), 'sport1')[0].live, true);
});
