# Platsch

Spiele aus flüssiger Farbe im Browser. Die Farbe schwappt, fließt und tropft nach einer eigenen Physik-Engine. Mit dem Finger, durch Neigen oder Schütteln des Handys greifst du hinein.

**Spielen:** https://axsel1-eins.github.io/platsch/ oder einfach `index.html` öffnen. Mehr braucht es nicht, auch kein Internet.

## Was drin ist

- **3D-Spielplatz**: Wasser, Öl, Farbe, Kisten, Boote und Enten in echtem 3D. Flieg mit der Kamera herum, tauch unter, pack alles an und spritz mit dem Strahl. Direkter Link: https://axsel1-eins.github.io/platsch/#3d
- **Labor**: die Physik von der Seite, zum Anfassen. Gieß Farbe, mal Wände, lass Kisten, Bälle und Boote hineinfallen, bau Seile, halt die Zeit an und schau mit dem Röntgenblick hinein. Direkter Link: https://axsel1-eins.github.io/platsch/#labor
- **Farbfluss**: Zeichne Rampen und lenke Farbe zu den durstigen Klecksen. Der Oktopus gibt Tipps. Unendlich viele Level, die immer schwerer werden, in neuen Welten mit Wind, Trampolinen, Sternentoren, Nebel, Magneten und Schwämmen.
- **Klassiker**: Gieße gleiche Farben zusammen, bis jedes Glas nur noch eine Farbe enthält.
- Startmenü zum Spielen: Die Farbe steigt, der Knopf schwimmt darauf wie Holz, bis er oben hinaustreibt. Neu laden bringt ihn zurück.
- **Klecks**: Tipp auf die Rohre, führ gleiche Kleckse auf dem Raster zusammen und fütter damit die Oktopusse. Liegt daneben der nächste Gleiche, rollt eine Kette los. Kein Level, kein Ende: Satte Gäste schalten neue Strahlen, Felder und Räume mit eigenen Regeln frei, dazu gibt es Perlen, Kunststücke und Pokale.
- **Farbinsel**: deine eigene Insel. Lass Farbe regnen, zieh Pflanzen groß, setz Kleckse aus und entdecke 24 Farben für dein Farbbuch.
- Tutorial: Im ersten Level jedes Spiels zeigt eine Hand, wie es geht.
- Kleckse und Oktopus: Aus den Strahlen kommen lebendige Farbtropfen. Sie verschmelzen, bis der Riese platzt. Im Becken wohnt ein Oktopus.
- Unendlich viele Klassiker-Level aus Formeln, jedes vom Solver als lösbar bewiesen. Die nächsten 100 liegen immer bereit.
- Bis zu 24 Farben mit Mustern, Symbolen oder Buchstaben als Hilfe
- Spezialgläser: Schloss, Filter, Ventil und Zentrifuge
- Jedes Spiel hat sein eigenes Menü mit Start, Levelübersicht, Zufallslevel und Tutorial
- Spielmodi: Zeitrennen gegen die Uhr oder ohne Uhr, Blindmodus mit verdeckten Farben und Wenige Züge mit knapper Zuggrenze
- Mischlabor: Grundfarben mischen und Aufträge erfüllen
- Münzen, tägliche Belohnung und Shop, alles ohne echtes Geld
- Umkleide mit neun frei kombinierbaren Skin-Plätzen
- Freies Mischlabor: Grundfarben aus dem Rohr laufen lassen, mischen, kippen.
- Levelgenerator, Bau-Sandbox mit Lösbarkeitsprüfung und Korrektur, Teilen per Link. Das ganze Level steckt im Link, es wird nichts hochgeladen.
- Duelle per Link für bis zu acht Spieler gegen aufgezeichnete Läufe und jeden Tag ein neues Tagesrätsel
- Schnittstelle für eigene Löser, siehe [SOLVER-API.md](SOLVER-API.md)
- Eigene Seiten mit derselben Physik: **[Flitz](https://axsel1-eins.github.io/platsch/rennen/)**, ein Autorennen mit Loopings, und **[Rumms](https://axsel1-eins.github.io/platsch/waffen/)**, ein Schießstand in 3D, an dem Kisten, Wasserballons, Flaschen und Fässer echt zerbrechen
- Die Physik zum Mitnehmen: eine Datei mit Anleitung, frei für alles, womit kein Geld verdient wird, siehe [engine](engine/README.md)

## Daten

Der Spielstand liegt nur im Browser auf deinem Gerät. In den Einstellungen lässt er sich als Code sichern und auf ein anderes Gerät übertragen. Das Spiel sendet keine Daten und hat keine Werbung und kein Tracking.

## Entwickeln

Es gibt keine Zusatzpakete, nur Node.js ab Version 22.

```
node build.js                      # baut index.html, engine/, rennen/ und waffen/ aus src/
node --test "tests/*.test.js"      # alle Tests
node tools/farbfluss.js            # rechnet neue Level für den Farbfluss, siehe Kopf der Datei
```

`index.html`, `engine/platsch-engine.js`, `rennen/index.html` und `waffen/index.html` werden gebaut. Änderungen gehören in `src/`, für die eigenen Seiten in `src/seiten/`.

## Rechte

Die Spiele und die Website darfst du spielen und teilen, aber nicht kopieren, selbst veröffentlichen oder in eigene Projekte einbauen. Nur die [Engine](engine/README.md) dürfen andere verwenden, solange sie damit kein Geld verdienen. Genau steht es in [LICENSE.md](LICENSE.md).
