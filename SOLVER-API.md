# Schnittstelle zum Lösen der Rätsel

Das Spiel lässt sich aus der Browserkonsole (F12) auslesen, steuern und lösen. Eigene Engines schließt du in JavaScript oder als Programm auf deinem Rechner an.

## Schnellstart

```js
WaterSort.help()                    // alle Befehle
WaterSort.print()                   // Spielfeld in der Konsole
await WaterSort.solve()             // Lösung berechnen
await WaterSort.move(0, 3)          // von Glas 0 in Glas 3 gießen
WaterSort.autoplay({ delay: 200 })  // Lösung vorspielen
```

Gläser zählen ab 0, von links nach rechts und von oben nach unten. Schichten stehen von unten nach oben, das letzte Element ist also die oberste Farbe.

## Befehle

| Befehl | Ergebnis |
|---|---|
| `state()` | Zustand als Kopie, siehe unten |
| `legalMoves()` | `[{from, to, amount}]`, ohne Gläser, die gerade gießen |
| `move(from, to)` | Promise, erfüllt nach dem Gießen: `{from, to, amount, position, won}` |
| `solve({limit})` | Promise: `{status, moves, nodes, ms}`. `limit` ist die Zahl der Stellungen, höchstens 1.000.000 |
| `autoplay({delay})` | Promise: `{status, moves}` |
| `stop()` | beendet Autoplay oder Engine |
| `speed(1…10)` | Tempo der Animation, ohne Wert wird es ausgelesen |
| `load(level)` | beliebiges Level frei spielen; `load()` kehrt zum eigenen Fortschritt zurück |
| `next()` | nach einem Sieg weiter |
| `exportPosition()`, `loadPosition(text)` | Stellung als Text |
| `on(event, fn)`, `off(event, fn)` | Ereignisse; `on` liefert eine Funktion zum Abmelden |
| `attachEngine(engine, {timeout, delay})` | JavaScript-Engine anschließen |
| `connectEngine(url, {timeout, delay})` | externes Programm anschließen |

`status` ist bei `solve` entweder `solvable`, `unsolvable` (bewiesen) oder `unknown` (Limit erreicht).

Frei geladene Level und Stellungen ändern den gespeicherten Fortschritt nicht. Sobald die API ein Level löst oder dabei hilft, gilt es als „mit Engine gelöst“.

**Zustand**

```json
{
  "level": 8, "mode": "campaign", "par": 12, "capacity": 4,
  "tubes": [[0, 1, 1, 2], [2, 2], []],
  "specials": [], "position": "4:0112/22/",
  "moves": 3, "history": [{ "from": 1, "to": 2, "amount": 1 }],
  "busy": [], "won": false, "stuck": false, "engine": true
}
```

`mode` ist `campaign` (eigener Fortschritt), `replay` (geschafftes Level nochmals) oder `free` (über die API geladen). `par` ist die Lösungslänge des Solvers, nach ihr richten sich die Sterne; bei eigenen Stellungen ist sie `null`. Level gibt es von 1 bis 2.000.000.000.

**Stellungstext:** `4:0011/1100//` heißt Kapazität 4, dann je Glas die Farben von unten nach oben (`0` bis `9`, danach `a` bis `n` für die Farben 10 bis 23). In `state().tubes` stehen immer Zahlen. Leere Abschnitte sind leere Gläser, hier also zwei. Erlaubt sind 2 bis 30 Gläser und 24 Farben, jede Farbe mit einem Vielfachen von 4 Einheiten.

**Spezialgläser** (ab Level 15) stehen in `specials`, solange ihre Fähigkeit wirkt:

| `type` | Zusatz | Regel | Im Stellungstext |
|---|---|---|---|
| `lock` | `missing` | gesperrt, bis noch so viele andere Gläser fertig sind | `L1` bis `L9` vor dem Inhalt |
| `filter` | `color` | nimmt nur diese Farbe an | `F` und Farbe |
| `valve` | | nur hineingießen | `V` |
| `spin` | | `move(i, i)` dreht den Inhalt einmal um, `amount` ist 0 | `Z`, benutzt `Y` |

Beispiel: `4:0011/L11100/V/`. Zusätzliche Fehler bei `move`: `locked`, `valve`, `filter`.

**Mischlabor** (`mode` ist `mix`): `orders` nennt die gesuchten Farben, sonst ist es `null`. Trifft eine Farbe auf eine andere, mit der sie sich mischen lässt, verbraucht der Zug `amount` Einheiten von beiden und ergibt `2 × amount` der neuen Farbe: 6+2=3, 2+4=5, 6+4=7, 6+10=8, 4+10=14. Der Stellungstext beginnt mit den Aufträgen, z. B. `4M36:…`. Die Beispiel-Engines kennen das Mischen noch nicht, `solve()` und `autoplay()` schon.

**Ereignisse:** `levelStart`, `move`, `pourEnd`, `tubeDone`, `win`, `stuck`

**Fehlercodes** (`error.code`): `bad-index`, `same-tube`, `empty-source`, `tube-done`, `target-full`, `color-mismatch`, `busy`, `game-over`, `cancelled`, `bad-position`, `bad-argument`, `bad-event`, `bad-address`, `denied`, `no-connection`, `not-won`, `timeout`

## Engine in JavaScript

```js
WaterSort.attachEngine({
  name: 'Zufall',
  nextMove(state, error) {
    const m = WaterSort.legalMoves();
    return m[Math.floor(Math.random() * m.length)];
  }
});
```

- `nextMove` liefert `{from, to}` oder `null` (kein Zug), auch als Promise. `error` nennt den Grund, falls der vorige Zug ungültig war.
- Ohne Antwort innerhalb von `timeout` (Standard 10.000 ms) wird die Engine getrennt, ebenso nach 3 ungültigen Zügen hintereinander.
- Die Engine bleibt nach einem Sieg angeschlossen und spielt im nächsten Level weiter.
- Lange Rechnungen gehören in einen Web Worker. Eine Endlosschleife in `nextMove` hält sonst die ganze Seite an, das kann das Spiel nicht verhindern.

Vollständiges Beispiel: [engines/beispiel-engine.js](engines/beispiel-engine.js)

## Externes Programm

```
python engines/beispiel_engine.py
```

Danach in der Konsole des Spiels:

```js
WaterSort.connectEngine('ws://127.0.0.1:8765')
```

Das Spiel fragt vor dem Verbinden nach. Erlaubt sind nur Adressen auf dem eigenen Rechner (`127.0.0.1`, `localhost`, `[::1]`).

Das Programm ist ein WebSocket-Server. Jede Nachricht ist ein JSON-Objekt.

| Richtung | Nachricht |
|---|---|
| Spiel → Engine | `{"type":"hello","game":"water-sort","protocol":1}` |
| Engine → Spiel | `{"type":"hello","name":"Meine Engine"}` (freiwillig) |
| Spiel → Engine | `{"type":"state","id":7,"legalMoves":[…], …}` mit allen Feldern des Zustands |
| Engine → Spiel | `{"type":"move","id":7,"from":0,"to":3}` |
| Engine → Spiel | `{"type":"resign","id":7}` kein Zug gefunden |
| Spiel → Engine | `{"type":"error","code":"target-full","message":"…"}` Zug abgelehnt, es folgt ein neuer Zustand |
| Spiel → Engine | `{"type":"win","level":8,"moves":18}` |
| Spiel → Engine | `{"type":"end","reason":"stopped"}` |

Die `id` in der Antwort ist freiwillig. Ist sie angegeben, werden verspätete Antworten auf alte Stellungen ignoriert.

Wird das Spiel über https geöffnet, kann der Browser die Verbindung zum eigenen Rechner blockieren oder nachfragen. Dann das Spiel als lokale Datei öffnen.

## Entwickeln

```
node build.js                     # src/ zu index.html zusammensetzen
node --test "tests/*.test.js"     # alle Tests
```

**Spielmodi:** `mode` ist im Blindmodus `blind` und bei „Wenige Züge“ `few`. `movesLeft` nennt dort die übrigen Züge, sonst ist es `null`. Sind keine mehr übrig, meldet `move()` den Fehler `no-moves-left`, und `solve()` sucht nur Lösungen, die mit den übrigen Zügen auskommen. Im Blindmodus enthält `tubes` auch die verdeckten Farben, darum zählt schon das Auslesen als „mit Engine“.

## Gesperrt in Duellen und im Zeitrennen

Während eines Duells, Tagesrätsels oder Zeitrennens lösen alle Aufrufe außer `help()`, `on()`, `off()` und `stop()` den Fehler `locked-online` aus, Ereignisse bleiben aus. `speed()` ohne Argument darf weiter gelesen werden. Nach dem Ende geht alles wieder.
