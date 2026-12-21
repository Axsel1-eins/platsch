/* =====================================================================
   SPIELLOGIK  –  alleinige Wahrheit über den Spielstand
   Ein Glas ist ein Array von Farbnummern, Index 0 = unten.
   ===================================================================== */
const CAP = 4;

const Logic = {
  run(t) {                                   // Länge des obersten Farbblocks
    let n = 0;
    for (let i = t.length - 1; i >= 0 && t[i] === t[t.length - 1]; i--) n++;
    return n;
  },
  done(t) { return t.length === CAP && Logic.run(t) === CAP; },
  won(tubes) { return tubes.every(t => t.length === 0 || Logic.done(t)); },
  amount(tubes, a, b) {                      // 0 = Zug ungültig
    const A = tubes[a], B = tubes[b];
    if (a === b || !A || !B || !A.length || B.length >= CAP || Logic.done(A)) return 0;
    if (B.length && B[B.length - 1] !== A[A.length - 1]) return 0;
    return Math.min(Logic.run(A), CAP - B.length);
  },
  move(tubes, a, b, n) { for (let i = 0; i < n; i++) tubes[b].push(tubes[a].pop()); },
  // Ein einfarbiges Glas in ein leeres umzufüllen ändert nichts und zählt nicht als Ausweg.
  hasMoves(tubes) {
    for (let a = 0; a < tubes.length; a++)
      for (let b = 0; b < tubes.length; b++)
        if (Logic.amount(tubes, a, b) && !(tubes[b].length === 0 && Logic.run(tubes[a]) === tubes[a].length)) return true;
    return false;
  }
};

/* Stellung als kurzer Text: "4:0011/1100//" = Kapazität, dann je Glas die
   Farben von unten nach oben; leere Gläser sind leere Abschnitte.
   Farbe 0 bis 9 sind Ziffern, 10 bis 23 die Buchstaben a bis n. */
const Position = {
  MAX_GLASSES: 30, COLORS: 24, DIGITS: '0123456789abcdefghijklmn',
  write(tubes) { return CAP + ':' + tubes.map(t => t.map(c => Position.DIGITS[c]).join('')).join('/'); },
  read(text) {                                            // liefert Gläser oder wirft einen Fehler mit Begründung
    if (typeof text !== 'string' || text.length > 200) throw new Error('Die Stellung muss ein kurzer Text sein, z. B. 4:0011/1100//');
    const m = /^(\d+):([0-9a-n/]*)$/.exec(text.trim());
    if (!m) throw new Error('Unbekanntes Format. Beispiel: 4:0011/1100//');
    if (+m[1] !== CAP) throw new Error('Nur Gläser mit ' + CAP + ' Einheiten sind möglich.');
    const tubes = m[2].split('/').map(p => [...p].map(c => Position.DIGITS.indexOf(c)));
    if (tubes.length < 2 || tubes.length > Position.MAX_GLASSES) throw new Error('Erlaubt sind 2 bis ' + Position.MAX_GLASSES + ' Gläser.');
    const sum = new Array(Position.COLORS).fill(0);
    tubes.forEach((t, i) => {
      if (t.length > CAP) throw new Error('Glas ' + i + ' ist überfüllt.');
      for (const c of t) sum[c]++;
    });
    sum.forEach((n, c) => { if (n % CAP) throw new Error('Farbe ' + c + ' hat ' + n + ' Einheiten, nötig ist ein Vielfaches von ' + CAP + '.'); });
    return tubes;
  }
};
