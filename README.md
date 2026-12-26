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
