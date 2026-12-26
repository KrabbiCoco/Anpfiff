const seg = new Intl.Segmenter('de', { granularity: 'sentence' });
const ABBR = /(?:\b\d{1,2}|\b(?:Dr|Mag|Prof|St|Nr|ca|bzw|Mio|Mrd|vgl|inkl|usw|Abs|Art|geb|z\. ?B|u\. ?a|d\. ?h|i\. ?d))\.\s*$/;
const words = s => s.split(/\s+/).length;

// Ortsmarke am Anfang, etwa „Innsbruck/Bregenz – “.
const DATELINE = /^\p{Lu}[\p{L}/ .]{2,40} [–-] (?=\p{Lu})/u;

// Zerlegt Text in brauchbare, vollständige Sätze.
export function sentences(text) {
  const out = [];
  for (const line of text.split('\n')) {
    let buf = '';
    for (const { segment } of seg.segment(line.replace(DATELINE, ''))) {
      buf += segment;
      if (ABBR.test(buf)) continue;
      out.push(buf.trim()); buf = '';
    }
    if (buf.trim()) out.push(buf.trim());
  }
  const seen = new Set();
  return out.filter(s => {
    const n = words(s), quotes = (s.match(/["„“”]/g) ?? []).length;
    if (/erschien zuerst auf|\(Paywall\)/i.test(s)) return false;
    return n >= 6 && n <= 42 && /[.!]["“”]?$/.test(s) && !/^["„“”»]/.test(s) && quotes % 2 === 0 && !seen.has(s) && seen.add(s);
  });
}

// Baut aus den gewählten Satznummern den Kurztext. Sätze mit unklarem Bezug dürfen nicht am Anfang stehen.
const DANGLING = /^(Er|Sie|Es|Dies\w*|Das (?:ist|sei|war|hat|habe|wird|bedeutet|sagte|teilte|erklärte|berichtete|gab|zeigt)|Damit|Dabei|Dazu|Dadurch|Davon|Danach|Daher|Dafür|Doch|Aber|Denn|So|Auch|Zudem|Außerdem|Allerdings|Laut ihm|Ihm|Ihr|Sein\w*|Ihre\w*|Zuvor|Dennoch|Trotzdem|Dort|Hier)\b/;
const stems = s => new Set((s.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).map(w => w.slice(0, 6)));
const repeats = (a, b) => { const x = stems(a), y = stems(b); const n = [...x].filter(w => y.has(w)).length; return n >= 3 && n / Math.min(x.size, y.size) > 0.45; };

export function compose(list, picks, max = 60) {
  const chosen = [];
  const total = () => chosen.reduce((n, c) => n + words(list[c].text), 0);
  const add = n => {
    const s = list[n]?.text;
    if (!s || chosen.includes(n) || chosen.some(c => repeats(s, list[c].text))) return;
    if (DANGLING.test(s) && !(chosen.includes(n - 1) && list[n - 1].source === list[n].source)) return;
    if (chosen.length && total() + words(s) > max) return;
    chosen.push(n);
  };
  [...new Set(picks)].sort((a, b) => a - b).slice(0, 3).forEach(n => add(n - 1));
  // Zu kurz geworden: mit den ersten Sätzen des Artikels auffüllen, dort steht das Wichtigste.
  for (let n = 0; n < Math.min(4, list.length) && chosen.length < 2; n++) add(n);
  return chosen.sort((a, b) => a - b).map(n => list[n].text).join(' ');
}
