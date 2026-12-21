/* =====================================================================
   SPIELLOGIK  –  alleinige Wahrheit über den Spielstand
   Ein Glas ist ein Array von Farbnummern, Index 0 = unten.

   Spezialgläser stehen in tubes.kinds, einem Text je Glas:
     L1..L9  Schloss: öffnet, wenn so viele andere Gläser fertig sind
     F0..Fn  Filter: nimmt nur diese Farbe an
     V       Ventil: man kann nur hineingießen
     Z       Zentrifuge: dreht den Inhalt einmal um
   tubes.used merkt sich als Bitmaske die benutzten Zentrifugen.
   Umdrehen ist der Zug von einem Glas auf sich selbst, mit Menge 0.
   ===================================================================== */
const CAP = 4;

const Logic = {
  copy(tubes) {
    const T = tubes.map(t => t.slice());
    if (tubes.kinds) { T.kinds = tubes.kinds; T.used = tubes.used | 0; }
    return T;
  },
  run(t) {                                   // Länge des obersten Farbblocks
    let n = 0;
    for (let i = t.length - 1; i >= 0 && t[i] === t[t.length - 1]; i--) n++;
    return n;
  },
  done(t) { return t.length === CAP && Logic.run(t) === CAP; },
  won(tubes) { return tubes.every(t => t.length === 0 || Logic.done(t)); },
  missing(tubes, i) {                        // so viele fertige Gläser fehlen noch, bis Schloss i aufgeht
    const k = tubes.kinds && tubes.kinds[i];
    if (!k || k[0] !== 'L') return 0;
    let n = +k[1];
    for (let j = 0; j < tubes.length && n > 0; j++) if (j !== i && Logic.done(tubes[j])) n--;
    return n;
  },
  kind(tubes, i) {                           // wirksame Art: offene Schlösser und benutzte Zentrifugen sind normale Gläser
    const k = tubes.kinds && tubes.kinds[i];
    if (!k) return '';
    if (k[0] === 'L') return Logic.missing(tubes, i) ? k : '';
    if (k === 'Z') return tubes.used >> i & 1 ? '' : k;
    return k;
  },
  amount(tubes, a, b) {                      // 0 = Zug ungültig
    const A = tubes[a], B = tubes[b];
    if (a === b || !A || !B || !A.length || B.length >= CAP || Logic.done(A)) return 0;
    if (B.length && B[B.length - 1] !== A[A.length - 1]) return 0;
    if (tubes.kinds) {
      const ka = Logic.kind(tubes, a), kb = Logic.kind(tubes, b);
      if (ka === 'V' || ka[0] === 'L' || kb[0] === 'L') return 0;
      if (kb[0] === 'F' && kb !== 'F' + Position.DIGITS[A[A.length - 1]]) return 0;
    }
    return Math.min(Logic.run(A), CAP - B.length);
  },
  canSpin(tubes, a) { return !!tubes[a] && Logic.kind(tubes, a) === 'Z' && tubes[a].length > Logic.run(tubes[a]); },
  legal(tubes, a, b) { return a === b ? Logic.canSpin(tubes, a) : Logic.amount(tubes, a, b) > 0; },
  move(tubes, a, b, n) {                     // rückwärts (b, a, n) macht den Zug ungeschehen, auch beim Umdrehen
    if (a === b) { tubes[a].reverse(); tubes.used ^= 1 << a; return; }
    for (let i = 0; i < n; i++) tubes[b].push(tubes[a].pop());
  },
  // Ein einfarbiges Glas in ein leeres gleicher Art umzufüllen ändert nichts und zählt nicht als Ausweg.
  pointless(tubes, a, b) {
    if (tubes[b].length || Logic.run(tubes[a]) !== tubes[a].length) return false;
    const ka = Logic.kind(tubes, a);
    return ka[0] === 'F' || ka === Logic.kind(tubes, b);
  },
  hasMoves(tubes) {
    for (let a = 0; a < tubes.length; a++) {
      if (Logic.canSpin(tubes, a)) return true;
      for (let b = 0; b < tubes.length; b++) if (Logic.amount(tubes, a, b) && !Logic.pointless(tubes, a, b)) return true;
    }
    return false;
  }
};

/* Stellung als kurzer Text: "4:0011/1100//" = Kapazität, dann je Glas die
   Farben von unten nach oben; leere Gläser sind leere Abschnitte.
   Farbe 0 bis 9 sind Ziffern, 10 bis 23 die Buchstaben a bis n.
   Spezialgläser beginnen mit L1, F0, V oder Z, eine benutzte Zentrifuge mit Y. */
const Position = {
  MAX_GLASSES: 30, COLORS: 24, DIGITS: '0123456789abcdefghijklmn',
  write(tubes) {
    const sign = i => { const k = tubes.kinds && tubes.kinds[i] || ''; return k === 'Z' && tubes.used >> i & 1 ? 'Y' : k; };
    return CAP + ':' + tubes.map((t, i) => sign(i) + t.map(c => Position.DIGITS[c]).join('')).join('/');
  },
  read(text) {                                            // liefert Gläser oder wirft einen Fehler mit Begründung
    if (typeof text !== 'string' || text.length > 260) throw new Error('Die Stellung muss ein kurzer Text sein, z. B. 4:0011/1100//');
    const m = /^(\d+):([0-9a-nLFVZY/]*)$/.exec(text.trim());
    if (!m) throw new Error('Unbekanntes Format. Beispiel: 4:0011/1100//');
    if (+m[1] !== CAP) throw new Error('Nur Gläser mit ' + CAP + ' Einheiten sind möglich.');
    const kinds = [], parts = m[2].split('/');
    let used = 0;
    if (parts.length < 2 || parts.length > Position.MAX_GLASSES) throw new Error('Erlaubt sind 2 bis ' + Position.MAX_GLASSES + ' Gläser.');
    const tubes = parts.map((p, i) => {
      const q = /^(L[1-9]|F[0-9a-n]|[VZY])?([0-9a-n]*)$/.exec(p);
      if (!q) throw new Error('Glas ' + i + ' ist nicht lesbar.');
      if (q[1] === 'Y') used |= 1 << i;
      kinds.push(q[1] === 'Y' ? 'Z' : q[1] || '');
      return [...q[2]].map(c => Position.DIGITS.indexOf(c));
    });
    const sum = new Array(Position.COLORS).fill(0);
    tubes.forEach((t, i) => {
      if (t.length > CAP) throw new Error('Glas ' + i + ' ist überfüllt.');
      if (kinds[i][0] === 'F' && t.some(c => Position.DIGITS[c] !== kinds[i][1])) throw new Error('Im Filterglas ' + i + ' ist eine falsche Farbe.');
      for (const c of t) sum[c]++;
    });
    sum.forEach((n, c) => { if (n % CAP) throw new Error('Farbe ' + c + ' hat ' + n + ' Einheiten, nötig ist ein Vielfaches von ' + CAP + '.'); });
    if (kinds.some(Boolean)) { tubes.kinds = kinds; tubes.used = used; }
    return tubes;
  }
};
