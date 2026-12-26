const WORDS = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, einem: 1, einer: 1, erste: 1, ersten: 1, zwei: 2, zweite: 2, zweiten: 2, zweimal: 2, drei: 3, dritte: 3, dritten: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numbers = s => (s.match(/\d+(?:[.,:]\d+)*/g) ?? []).flatMap(n => { const plain = n.replace(/[.,](?=\d{3}(\D|$))/g, ''); return [plain.replace(',', '.')]; });
const words = s => s.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];

// Liefert Angaben aus der Kurzfassung, die im Original nicht vorkommen. Leer = bestanden.
export function unsupported(text, source) {
  const have = new Set([...numbers(source), ...words(source).filter(w => w in WORDS).map(w => String(WORDS[w]))]);
  const src = words(source), known = new Set(src);
  const bad = numbers(text).filter(n => !have.has(n));
  for (const w of words(text)) if (w in WORDS && WORDS[w] > 1 && !known.has(w) && !have.has(String(WORDS[w]))) bad.push(w);
  // Zwei großgeschriebene Wörter hintereinander sind meist Namen.
  for (const [, a, b] of text.matchAll(/(?<=[\p{L}\d,;] )(\p{Lu}[\p{L}'’-]+) (\p{Lu}[\p{L}'’-]+)/gu)) {
    for (const part of [a, b].flatMap(x => words(x))) {
      const stem = part.replace(/(es|s|en|n)$/, '').slice(0, Math.max(4, part.length - 2));
      if (part.length > 2 && !src.some(w => w.includes(stem))) bad.push(part);
    }
  }
  return [...new Set(bad)];
}

// Ersatz ohne KI: ganze Sätze aus dem Originalteaser.
export function teaser(s, max = 280) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max), end = Math.max(...['. ', '! ', '? '].map(x => cut.lastIndexOf(x)));
  return end > 80 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')) + ' …';
}
