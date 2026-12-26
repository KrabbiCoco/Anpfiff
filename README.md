# Anpfiff

Persönlicher News-Feed im Instagram-Stil: Österreich, Welt, Fußball, Ski Alpin, Skispringen, Darts.
Der Feed hat bewusst ein Ende: 3 Meldungen je Thema im Überblick, höchstens 10 je Thema (oben in `public/app.js` und `scripts/fetch-news.mjs`).
Videos kommen von offiziellen YouTube-Kanälen, ohne Shorts, und starten nur auf Antippen.
Alle Meldungen stammen unverändert aus den RSS-Feeds in `feeds.json` und verlinken auf das Original.

## Lokal starten
    npm install
    npm run news    # Meldungen laden
    npm start       # App im Browser öffnen

## Kostenlos online (GitHub Pages)
1. Projekt in ein öffentliches GitHub-Repository auf den Branch `main` legen.
2. Unter Settings > Pages als Source „GitHub Actions“ wählen.
3. Unter Actions „News aktualisieren“ einmal starten. Danach läuft es etwa alle 30 Minuten.

GitHub pausiert Zeitpläne in öffentlichen Repositories nach 60 Tagen ohne Aktivität, dann unter Actions wieder aktivieren.
Die Seite ist für jeden mit dem Link erreichbar. Vor einer öffentlichen Nutzung die Rechte an Texten und Bildern klären.

## Texte, TV und KI
- **Eigene Texte:** `texte.json` enthält von Claude geschriebene Kurztexte. Sie gelten nur für den Artikelstand, zu dem sie geschrieben wurden, und sind in der App gekennzeichnet. Für alle anderen Meldungen gilt der nächste Punkt.
- **Kurztexte:** Ein offenes Sprachmodell (Gemma 4) wählt auf dem GitHub-Rechner die wichtigsten Originalsätze aus. Es formuliert deutsche Meldungen nicht um. Englische KI-Beiträge werden übersetzt und so gekennzeichnet.
- **Zwei Quellen:** `scripts/match.mjs` sucht einen Bericht einer anderen Redaktion zum selben Ereignis. Gibt es keinen, steht „Bisher nur 1 Quelle“ dabei.
- **Im TV:** Programmdaten von tvheute.at, alle sechs Stunden neu (`scripts/fetch-tv.mjs`).
- **KI:** The Decoder, Anthropic und „Show HN“-Projekte von Hacker News (`scripts/ki.mjs`).
- **Entdecken:** endloser Wissens-Feed aus ausgezeichneten Wikipedia-Artikeln (live vom Handy geladen, CC BY-SA 4.0) und Wissenschaftsmeldungen von ORF und Der Standard. Interessen werden nur im Browser gespeichert (`public/interessen.js`, `public/entdecken.js`).
