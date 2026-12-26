// Lernt, welche Themen interessieren. Reine Rechenlogik ohne Netz, damit sie testbar ist.
// topic = Themenfilter der Wikipedia-Suche (articletopic).
export const THEMEN = {
  weltraum: ['Weltraum', '#2f4a86', 'space'],
  natur: ['Tiere & Natur', '#2c6b3f', 'biology'],
  erde: ['Erde & Klima', '#0f6c7c', 'earth-and-environment'],
  geschichte: ['Geschichte', '#86541a', 'history'],
  koerper: ['Körper & Medizin', '#a3303f', 'medicine-and-health'],
  physik: ['Physik, Chemie, Mathe', '#4b4f8f', 'physics|chemistry|mathematics'],
  technik: ['Technik', '#4b5563', 'engineering|technology|computing'],
  verkehr: ['Züge, Schiffe, Flugzeuge', '#5b5a2a', 'transportation'],
  militaer: ['Kriege & Militär', '#5e4a3c', 'military-and-warfare'],
  sport: ['Sport', '#1d6b43', 'sports'],
  film: ['Film & Fernsehen', '#7a3b72', 'films|television'],
  musik: ['Musik', '#6a4794', 'music'],
  kunst: ['Kunst & Bauwerke', '#96500f', 'visual-arts|architecture'],
  politik: ['Politik & Gesellschaft', '#285a8c', 'politics-and-government|society'],
  glaube: ['Religion & Philosophie', '#6b5a1e', 'philosophy-and-religion'],
  essen: ['Essen & Trinken', '#9a4a1f', 'food-and-drink'],
};
const MIN = -6, MAX = 8;
const clamp = x => Math.max(MIN, Math.min(MAX, x));

// Punkte je Signal. Deutliche Signale zählen viel mehr als kurzes Vorbeiscrollen.
export const PUNKTE = { mehr: 3, weniger: -4, geoeffnet: 2, geteilt: 2, gelesen: 0.6, uebersprungen: -0.3, news: 0.5 };
export function lerne(punkte, thema, signal) {
  if (!THEMEN[thema] || !(signal in PUNKTE)) return punkte;
  // Altes verblasst langsam, damit sich der Geschmack ändern darf.
  const neu = Object.fromEntries(Object.entries(punkte).filter(([k]) => THEMEN[k]).map(([k, v]) => [k, v * 0.995]));
  neu[thema] = clamp((neu[thema] ?? 0) + PUNKTE[signal]);
  return neu;
}
// Lesezeit: rund 15 Zeichen pro Sekunde. Sehr lange Zeiten heißen meist, dass das Handy nur herumlag.
export function deute(sekunden, zeichen) {
  if (sekunden < 1.5) return 'uebersprungen';
  return sekunden >= Math.max(4, zeichen / 15 * 0.6) && sekunden < 180 ? 'gelesen' : null;
}
// Vier von fünf Beiträgen nach Interesse, einer zufällig, damit Neues eine Chance hat.
export function waehle(punkte, zuletzt = [], rnd = Math.random) {
  let alle = Object.keys(THEMEN).filter(k => !zuletzt.includes(k));
  if (!alle.length) alle = Object.keys(THEMEN);
  if (rnd() < 0.2) {
    const offen = alle.filter(k => (punkte[k] ?? 0) > -3);
    if (offen.length) alle = offen;
    return alle[Math.floor(rnd() * alle.length)];
  }
  const w = alle.map(k => Math.exp((punkte[k] ?? 0) * 0.45)), summe = w.reduce((a, b) => a + b, 0);
  let r = rnd() * summe;
  return alle[w.findIndex(x => (r -= x) < 0)] ?? alle.at(-1);
}
export const stufe = p => (p >= 4 ? 'sehr oft' : p >= 1.5 ? 'oft' : p <= -3 ? 'fast nie' : p <= -1 ? 'selten' : 'normal');

const RATEN = [
  ['weltraum', /weltraum|weltall|teleskop|mond|planet|galax|stern|raket|raumschiff|raumfahrt|nasa|esa\b|iss\b|außerirdisch|asteroid|komet/i],
  ['koerper', /krebs|medizin|gesund|krank|virus|impf|gehirn|körper|schlaf|therap|alzheimer|herz/i],
  ['geschichte', /antik|archäolog|römer|römisch|pharao|ramses|pompeji|mittelalter|jahrhundert|steinzeit|histor|grab\b|neandertal|alexander der/i],
  ['natur', /tier|pflanz|vogel|vögel|fisch|krake|hund|katze|insekt|evolution|dinosaur|wurm|wald|biolog|affe/i],
  ['erde', /klima|vulkan|erdbeben|gletscher|ozean|meer|geolog|wetter/i],
  ['technik', /\bki\b|künstliche intelligenz|robot|computer|technik|algorithm|batterie/i],
  ['physik', /physik|quant|chemi|mathemat|teilchen|cern/i],
  ['glaube', /jesus|christ|religi|kirche|philosoph|bibel/i],
];
export const rate = text => RATEN.find(([, re]) => re.test(text))?.[0] ?? 'politik';

// Klammern mit Herkunft, Lautschrift und Fremdnamen machen den Einstieg schwer lesbar.
const HERKUNFT = /lateinisch|lat\.|griechisch|altgr|IPA|\[[^\]]*[ˈːə]|englisch|engl\.|französisch|italienisch|spanisch|russisch|deutsch|arabisch|chinesisch|japanisch|hebräisch|türkisch|polnisch|tschechisch|Originaltitel|abgekürzt|kurz (für|:)|veraltet|\p{Script=Greek}{3}|\p{Script=Cyrillic}{3}|^\(\s*[,;]?\s*\)$/u;
export const entklammern = t => t.replace(/\((?:[^()]|\([^()]*\))*\)/g, k => (HERKUNFT.test(k) && !/[*†]/.test(k) ? '' : k)).replace(/\[[^\]]*[ˈːəɪɛɔʊʃŋʁɡʌ][^\]]*\]/g, '').replace(/\s+/g, ' ').replace(/ ([,.;:])/g, '$1').replace(/\(\s*[;,]\s*/g, '(');

export function mische(l) {
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
// Beliebte Artikel mit Bild zuerst: Randthemen aus der Fachwelt fallen so meist weg.
export function auslese(seiten) {
  const wert = p => Math.log10(1 + Object.values(p.pageviews ?? {}).reduce((a, b) => a + (b ?? 0), 0)) + (p.thumbnail ? 1 : 0);
  return mische([...seiten].sort((a, b) => wert(b) - wert(a)).slice(0, Math.max(1, Math.ceil(seiten.length * 0.6))));
}

// Die ersten Sätze bis zur Höchstlänge, ohne mitten im Satz aufzuhören.
export function anfang(text, max = 380) {
  const teile = [...new Intl.Segmenter('de', { granularity: 'sentence' }).segment(entklammern(text).trim())].map(s => s.segment);
  const saetze = [];
  for (const t of teile) {
    // „5. Jänner“, „z. B.“ oder „Dr. Huber“ sind kein Satzende.
    if (saetze.length && /(\b\d{1,4}|\b\p{L}|\b(Dr|St|Mag|Nr|ca|bzw|Prof|vgl|geb|gest|sog|engl|lat|v|n|Chr|Jh|Mio|Mrd|Abs|Art))\.\s*$/u.test(saetze.at(-1))) saetze[saetze.length - 1] += t;
    else saetze.push(t);
  }
  let out = '';
  for (const s of saetze) { if (out && (out + s).length > max) break; out += s; }
  return out.trim();
}
