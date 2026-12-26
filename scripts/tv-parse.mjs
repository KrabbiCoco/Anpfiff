import { clean } from './parse.mjs';

export const CHANNELS = {
  orf1: 'ORF 1', orf2: 'ORF 2', 'orf_+': 'ORF Sport +', servustv: 'ServusTV', puls_4: 'PULS 4', atv: 'ATV', atv2: 'ATV 2',
  oe24tv: 'oe24.TV', ard: 'Das Erste', zdf: 'ZDF', sport1: 'SPORT1', dmax: 'DMAX', nitro: 'NITRO', rtl: 'RTL', sat1: 'SAT.1', pro7: 'ProSieben', '7maxx': 'ProSieben MAXX',
};
// Offizielle, kostenlose Livestreams der Sender. RTL und NITRO streamen nur im Abo.
const ORF = c => ({ url: `https://on.orf.at/live?channel=${c}`, name: 'ORF ON' });
const JOYN = { url: 'https://www.joyn.at/play/live-tv', name: 'Joyn' };
const STREAMS = {
  orf1: ORF('orf1'), orf2: ORF('orf2'), 'orf_+': ORF('orfs'), servustv: { url: 'https://www.servustv.com/jetzt-live/', name: 'ServusTV' },
  puls_4: JOYN, atv: JOYN, atv2: JOYN, dmax: JOYN, sat1: JOYN, pro7: JOYN, '7maxx': JOYN,
  sport1: { url: 'https://tv.sport1.de/', name: 'SPORT1', geo: true },
  ard: { url: 'https://www.ardmediathek.de/live', name: 'ARD', geo: true }, zdf: { url: 'https://www.zdf.de/live-tv', name: 'ZDF', geo: true },
};
const TOPIC = [
  ['skispringen', /^skispring/i], ['skialpin', /^ski alpin/i], ['darts', /^darts/i], ['fussball', /^fu(ß|ss)ball/i],
];
const NO_EVENT = /\((wh\.|wiederholung)\)|highlights|countdown|analyse|silent sports|magazin|legenden|wrestling|best of|zusammenfassung|rückblick|tore von/i;

// Liest das Tagesprogramm eines Senders und behält nur Übertragungen von Bewerben.
export function parseTv(html, channel) {
  return html.split(/<tr>/).slice(1).flatMap(row => {
    if (clean(row.match(/class="type[^"]*">([^<]*)/)?.[1]) !== 'Sport') return [];
    const title = clean(row.match(/<strong[^>]*>([\s\S]*?)<\/strong>/)?.[1]);
    const sub = clean(row.match(/class="sub">([\s\S]*?)<\/span>/)?.[1]);
    const detail = clean(row.match(/class="info__subtitle">([\s\S]*?)<\/div>/)?.[1]);
    const start = new Date(row.match(/data-start='([^']+)/)?.[1]), stop = new Date(row.match(/data-stop='([^']+)/)?.[1]);
    if (!title || isNaN(start) || isNaN(stop) || stop - start < 30 * 6e4) return [];
    if (NO_EVENT.test(`${title} ${sub}`)) return [];
    const live = /\blive\b/i.test(title);
    if (channel === 'sport1' && !live) return []; // SPORT1 kennzeichnet Erstausstrahlungen mit „Live“, der Rest sind Wiederholungen.
    const name = title.replace(/^LIVE\s+/, '');
    return [{
      topic: TOPIC.find(([, re]) => re.test(sub))?.[0] ?? 'andere',
      title: detail || name, series: detail ? name : '', channel: CHANNELS[channel],
      start: start.toISOString(), stop: stop.toISOString(), live, stream: STREAMS[channel],
    }];
  });
}
