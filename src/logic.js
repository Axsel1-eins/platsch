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
    if (tubes.mix) { T.mix = true; T.orders = tubes.orders; }
    return T;
  },
  run(t) {                                   // Länge des obersten Farbblocks
    let n = 0;
    for (let i = t.length - 1; i >= 0 && t[i] === t[t.length - 1]; i--) n++;
    return n;
  },
  done(t) { return t.length === CAP && Logic.run(t) === CAP; },
  won(tubes) {
    if (!tubes.every(t => t.length === 0 || Logic.done(t))) return false;
    return !tubes.mix || tubes.filter(t => t.length).map(t => t[0]).sort((a, b) => a - b).join() === tubes.orders.join();
  },
  closed(tubes, i) {                         // fertig und damit gesperrt; im Mischlabor nur, wenn die Farbe so oft gesucht ist
    const t = tubes[i];
    if (!Logic.done(t)) return false;
    return !tubes.mix || tubes.filter(q => q[0] === t[0] && Logic.done(q)).length <= tubes.orders.filter(c => c === t[0]).length;
  },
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
    if (a === b || !A || !B || !A.length || B.length >= CAP || Logic.closed(tubes, a)) return 0;
    if (B.length && B[B.length - 1] !== A[A.length - 1]) return tubes.mix && mixOf(A[A.length - 1], B[B.length - 1]) >= 0 ? Math.min(Logic.run(A), Logic.run(B), CAP - B.length) : 0;
    if (tubes.kinds) {
      const ka = Logic.kind(tubes, a), kb = Logic.kind(tubes, b);
      if (ka === 'V' || ka[0] === 'L' || kb[0] === 'L') return 0;
      if (kb[0] === 'F' && kb !== 'F' + Position.DIGITS[A[A.length - 1]]) return 0;
    }
    return Math.min(Logic.run(A), CAP - B.length);
  },
  canSpin(tubes, a) { return !!tubes[a] && Logic.kind(tubes, a) === 'Z' && tubes[a].length > Logic.run(tubes[a]); },
  legal(tubes, a, b) { return a === b ? Logic.canSpin(tubes, a) : Logic.amount(tubes, a, b) > 0; },
  mixes(tubes, a, b) {                       // [Quelle, Ziel, Ergebnis], wenn dieser Zug mischt, sonst null
    const x = tubes[a][tubes[a].length - 1], y = tubes[b][tubes[b].length - 1];
    return tubes.mix && a !== b && y !== undefined && x !== y ? [x, y, mixOf(x, y)] : null;
  },
  back(tubes, m) {                           // macht einen Zug {a, b, n, mix} ungeschehen
    if (m.a === m.b) { Logic.move(tubes, m.a, m.a, 0); return; }
    if (!m.mix) { for (let i = 0; i < m.n; i++) tubes[m.a].push(tubes[m.b].pop()); return; }
    tubes[m.b].length -= 2 * m.n;
    for (let i = 0; i < m.n; i++) { tubes[m.b].push(m.mix[1]); tubes[m.a].push(m.mix[0]); }
  },
  move(tubes, a, b, n) {
    if (a === b) { tubes[a].reverse(); tubes.used ^= 1 << a; return; }
    const mix = Logic.mixes(tubes, a, b);
    if (mix) { tubes[a].length -= n; tubes[b].length -= n; for (let i = 0; i < 2 * n; i++) tubes[b].push(mix[2]); return; }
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
   Im Mischlabor stehen die Aufträge davor: "4M35:0246/…".
   Spezialgläser beginnen mit L1, F0, V oder Z, eine benutzte Zentrifuge mit Y. */
const Position = {
  MAX_GLASSES: 30, COLORS: 24, DIGITS: '0123456789abcdefghijklmn',
  write(tubes) {
    const sign = i => { const k = tubes.kinds && tubes.kinds[i] || ''; return k === 'Z' && tubes.used >> i & 1 ? 'Y' : k; };
    return CAP + (tubes.mix ? 'M' + tubes.orders.map(c => Position.DIGITS[c]).join('') : '') + ':' + tubes.map((t, i) => sign(i) + t.map(c => Position.DIGITS[c]).join('')).join('/');
  },
  // draft: Entwurf aus dem Editor, bei dem noch Einheiten fehlen dürfen
  read(text, draft) {                                            // liefert Gläser oder wirft einen Fehler mit Begründung
    if (typeof text !== 'string' || text.length > 260) throw new Error('Die Stellung muss ein kurzer Text sein, z. B. 4:0011/1100//');
    const m = /^(\d+)(?:M([0-9a-n]{1,29}))?:([0-9a-nLFVZY/]*)$/.exec(text.trim());
    if (!m) throw new Error('Unbekanntes Format. Beispiel: 4:0011/1100//');
    if (+m[1] !== CAP) throw new Error('Nur Gläser mit ' + CAP + ' Einheiten sind möglich.');
    const kinds = [], parts = m[3].split('/');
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
    if (m[2]) {                                           // Mischlabor: die Grundfarben müssen genau für die Aufträge reichen
      const orders = [...m[2]].map(c => Position.DIGITS.indexOf(c)).sort((a, b) => a - b), units = tubes.flat();
      if (![...orders, ...units].every(c => MIX_COLORS.includes(c))) throw new Error('Diese Farbe gibt es im Mischlabor nicht.');
      if (kinds.some(Boolean)) throw new Error('Im Mischlabor gibt es keine Spezialgläser.');
      if (pigments(orders, CAP) !== pigments(units, 1)) throw new Error('Die Farben gehen für die Aufträge nicht genau auf.');
      tubes.mix = true; tubes.orders = orders;
      return tubes;
    }
    if (!draft) sum.forEach((n, c) => { if (n % CAP) throw new Error('Farbe ' + c + ' hat ' + n + ' Einheiten, nötig ist ein Vielfaches von ' + CAP + '.'); });
    if (kinds.some(Boolean)) { tubes.kinds = kinds; tubes.used = used; }
    return tubes;
  }
};
