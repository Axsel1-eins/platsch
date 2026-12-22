/* =====================================================================
   SANDBOX  –  Gläser frei auf ein Raster stellen, füllen, verschieben.
   Jede Änderung wird sofort gespeichert und vom Solver geprüft. Ein
   Entwurf darf unfertig sein, „Korrigieren“ macht ihn lösbar.
   ===================================================================== */
const Spots = {                                           // Plätze [x, y] auf dem Raster, als Text je zwei Zeichen
  W: 18, H: 12, DX: 32, DY: 70,
  fits(list, x, y, skip) { return x >= 0 && y >= 0 && x <= this.W && y <= this.H && list.every((p, i) => i === skip || Math.abs(p[0] - x) >= 2 || Math.abs(p[1] - y) >= 3); },
  free(list, x, y, skip) {                                // nächster freier Platz
    let best = null, near = Infinity;
    for (let b = 0; b <= this.H; b++) for (let a = 0; a <= this.W; a++) { const d = ((a - x) * this.DX) ** 2 + ((b - y) * this.DY) ** 2; if (d < near && this.fits(list, a, b, skip)) { near = d; best = [a, b]; } }
    return best;
  },
  tidy(n) {                                               // ordentliche Reihen in der Mitte
    const rows = n <= 6 ? 1 : n <= 12 ? 2 : n <= 21 ? 3 : 4, y0 = Math.floor((this.H - (rows - 1) * 3) / 2), out = [];
    for (let r = 0; r < rows; r++) { const c = Math.floor(n / rows) + (r < n % rows ? 1 : 0); for (let k = 0; k < c; k++) out.push([this.W / 2 - (c - 1) + 2 * k, y0 + 3 * r]); }
    return out;
  },
  write(list) { return list.map(p => p[0].toString(36) + p[1].toString(36)).join(''); },
  read(text, n) {                                         // null, wenn der Text nicht zu n Gläsern passt
    if (typeof text !== 'string' || text.length !== 2 * n || !/^[0-9a-i]*$/.test(text)) return null;
    const out = [];
    for (let i = 0; i < n; i++) { const x = parseInt(text[2 * i], 36), y = parseInt(text[2 * i + 1], 36); if (!this.fits(out, x, y)) return null; out.push([x, y]); }
    return out;
  }
};

const Editor = {
  LIMIT: 100000, MAX: 29,
  id: 0, name: '', tubes: [], spots: [], view: [], tool: 0, color: 0, past: [], future: [], state: 'open', par: 0, checking: false, timer: 0,
  sel: -1, cam: { x: 0, y: 0, z: 1 }, box: { w: 0, h: 0 }, hands: new Map(), grab: null, note: '', fixing: 0, run: 0,

  blank() { const T = [[], [], [], []]; T.kinds = T.map(() => ''); T.used = 0; return T; },
  take(text, at) {                                        // Stellung und Plätze übernehmen
    const T = Position.read(text, true);
    if (!T.kinds) { T.kinds = T.map(() => ''); T.used = 0; }
    this.tubes = T; this.spots = Spots.read(at, T.length) || Spots.tidy(T.length);
  },
  open(q) {
    this.id = q ? q.id : 0; this.name = q ? q.name : '';
    if (q) this.take(q.text, q.at); else { this.tubes = this.blank(); this.spots = Spots.tidy(4); }
    this.past = []; this.future = []; this.tool = 0; this.sel = -1; this.note = ''; this.view = []; this.box.w = 0; this.fixing = 0; this.run++;
    this.judge(); Screens.go('edit');
  },
  get text() { return Position.write(this.tubes); },
  get at() { const t = Spots.write(this.spots); return t === Spots.write(Spots.tidy(this.tubes.length)) ? '' : t; },       // ordentliche Reihen passt das Spiel selbst an den Bildschirm an
  get colors() { return new Set(this.tubes.flat()).size; },
  count(T) { const n = new Array(Position.COLORS).fill(0); for (const c of T.flat()) n[c]++; return n; },
  missing(T) { return this.count(T || this.tubes).map((v, c) => [c, (CAP - v % CAP) % CAP]).filter(q => q[1]); },       // [Farbe, fehlende Einheiten]

  // Führt eine Änderung aus und merkt sich den Stand davor
  change(fn) {
    const was = [this.text, Spots.write(this.spots)];
    fn(this.tubes, this.spots);
    if (this.text === was[0] && Spots.write(this.spots) === was[1]) return false;
    this.past.push(was); if (this.past.length > 200) this.past.shift();
    this.future = []; this.note = ''; this.keep(this.text === was[0]); return true;
  },
  keep(moved) {                                           // moved: nur verschoben, das Ergebnis der Prüfung gilt weiter
    const q = this.id && Mine.find(this.id), at = this.at;
    if (!moved) this.par = 0;
    if (q) { q.text = this.text; if (at) q.at = at; else delete q.at; if (!moved) { q.par = 0; q.best = 0; } Store.flush(); }
    else { const made = Mine.add(this.text, moved ? this.par : 0, this.name, at); this.id = made ? made.id : 0; if (made && !this.name) this.name = made.name; }
    if (this.sel >= this.tubes.length) this.sel = -1;
    if (!moved) this.judge();
    this.show();
  },
  swap(from, to) {
    if (!from.length) return;
    to.push([this.text, Spots.write(this.spots)]);
    const [text, at] = from.pop(), moved = text === this.text;
    this.take(text, at); this.note = ''; Sound.drop(); this.keep(moved);
  },
  undo() { this.swap(this.past, this.future); },
  redo() { this.swap(this.future, this.past); },
  rename(s) { this.name = cleanName(s, this.name || 'Mein Level'); const q = this.id && Mine.find(this.id); if (q) { q.name = this.name; Store.flush(); } },

  /* ---- Werkzeuge: 0 Farbe, G Glas, L F V Z Spezialglas, S Auswählen, X Löschen ---- */
  tap(i) {
    const T = this.tubes, t = T[i], c = this.color, digit = Position.DIGITS[c], kind = T.kinds[i];
    let say = '';
    if (this.tool === 'S') { this.sel = this.sel === i ? -1 : i; Sound.pick(); this.show(); return; }
    if (this.tool === 'G') { toast('Tippe auf eine freie Stelle, dort entsteht ein Glas.'); return; }
    if (this.tool === 'X' && !t.length && !kind) { this.removeGlass(i); return; }
    const ok = this.change(() => {
      if (this.tool === 0) {
        if (t.length >= CAP) say = 'Das Glas ist voll.';
        else if (kind[0] === 'F' && kind[1] !== digit) say = 'Dieses Filterglas nimmt nur ' + COLOR_NAMES[Position.DIGITS.indexOf(kind[1])] + ' an.';
        else t.push(c);
      } else if (this.tool === 'X') { if (t.length) t.pop(); else T.kinds[i] = ''; }
      else if (this.tool === 'L') T.kinds[i] = kind[0] !== 'L' ? 'L1' : +kind[1] < Math.min(9, T.length - 1) ? 'L' + (+kind[1] + 1) : '';
      else if (this.tool === 'F') { if (kind === 'F' + digit) T.kinds[i] = ''; else if (t.some(x => x !== c)) say = 'Im Filterglas darf nur ' + COLOR_NAMES[c] + ' sein.'; else T.kinds[i] = 'F' + digit; }
      else T.kinds[i] = kind === this.tool ? '' : this.tool;
    });
    if (say) toast(say);
    if (ok) Sound.drop(); else Sound.bad();
  },
  put(x, y) {                                             // freie Stelle angetippt: neues Glas, gleich mit dem gewählten Inhalt
    if (this.tool === 'S' || this.tool === 'X') { if (this.sel >= 0) { this.sel = -1; this.show(); } return; }
    if (!Spots.fits(this.spots, x, y)) { Sound.bad(); toast('Hier ist kein Platz für ein Glas.'); return; }
    const kind = this.tool === 'G' || this.tool === 0 ? '' : this.tool === 'L' ? 'L1' : this.tool === 'F' ? 'F' + Position.DIGITS[this.color] : this.tool;
    if (this.addGlass([x, y], this.tool === 0 ? [this.color] : [], kind)) Sound.drop();
  },
  addGlass(at, tube, kind) {
    if (this.tubes.length >= this.MAX) { toast('Mehr als ' + this.MAX + ' Gläser passen nicht.'); return false; }
    return this.change((T, P) => { P.push(at || Spots.free(P, 9, 6)); T.push(tube || []); T.kinds.push(kind || ''); });
  },
  removeGlass(i) {
    if (this.tubes.length <= 2) { toast('Zwei Gläser braucht jedes Level.'); return; }
    this.view.splice(i, 1); this.sel = -1;
    this.change((T, P) => { T.splice(i, 1); T.kinds.splice(i, 1); P.splice(i, 1); }); Sound.drop();
  },
  copyGlass() { const i = this.sel; if (i >= 0 && this.addGlass(Spots.free(this.spots, this.spots[i][0] + 2, this.spots[i][1]), this.tubes[i].slice(), this.tubes.kinds[i])) { this.sel = this.tubes.length - 1; Sound.drop(); this.show(); } },
  flip() { if (this.sel >= 0) { this.change(T => { T[this.sel].reverse(); }); Sound.pick(); } },
  drain() { if (this.sel >= 0) { this.change(T => { T[this.sel].length = 0; }); Sound.drop(); } },
  order() { this.change((T, P) => { Spots.tidy(T.length).forEach((p, i) => { P[i] = p; }); }); this.fit(); },
  clear() { this.sel = -1; this.change(T => { T.forEach((t, i) => { t.length = 0; T.kinds[i] = ''; }); }); },
  move(i, x, y) { if (Spots.fits(this.spots, x, y, i)) return this.change((T, P) => { P[i] = [x, y]; }); return false; },
  pick(k) {
    this.tool = k; if (k !== 'S') this.sel = -1; Sound.pick();
    if (SPECIALS[k]) toast(SPECIALS[k].name + (k === 'F' ? ': Farbe wählen, dann ein Glas oder eine freie Stelle antippen.' : k === 'L' ? ': Glas mehrmals antippen ändert die Zahl.' : ': Glas oder freie Stelle antippen.'));
    this.show();
  },

  /* ---- Prüfen. open: unvollständig, wait: wird geprüft, yes/no/unknown: Ergebnis ---- */
  judge() {
    const T = this.tubes;
    clearTimeout(this.timer);
    this.state = !T.some(t => t.length) ? 'empty' : this.missing().length ? 'open' : Logic.won(T) ? 'won' : 'wait';
    if (this.state === 'wait') this.timer = setTimeout(() => this.check(), 250);
  },
  async check() {                                         // immer nur eine Suche; hat sich der Entwurf geändert, folgt die nächste
    if (this.checking || this.state !== 'wait') return;
    this.checking = true;
    const text = this.text, r = await Solver.solve(Position.read(text), this.LIMIT);
    this.checking = false;
    if (text !== this.text) { this.check(); return; }
    if (this.state !== 'wait') return;
    this.verdict(r);
  },
  verdict(r) {
    clearTimeout(this.timer);
    this.state = r.ok ? 'yes' : r.over ? 'unknown' : 'no'; this.par = r.ok ? r.path.length : 0;
    const q = this.id && Mine.find(this.id);
    if (q && r.ok) { q.par = this.par; Store.flush(); }
    if (Screens.seen === 'edit') this.show();
  },
  status() {
    if (this.fixing) return 'Korrektur läuft: Versuch ' + this.fixing + ' …';
    if (this.state === 'empty') return 'Wähle eine Farbe und tippe auf ein Glas.';
    if (this.state === 'open') { const m = this.missing(); return 'Unvollständig. ' + m.slice(0, 2).map(([c, n]) => COLOR_NAMES[c] + ': noch ' + n).join(', ') + (m.length > 2 ? ' und ' + (m.length - 2) + ' weitere' : ''); }
    return { won: 'Schon gelöst. Mische die Farben.', wait: 'Lösbarkeit wird geprüft …', yes: 'Lösbar in ' + movesText(this.par) + '.', no: 'Unlösbar.', unknown: 'Nicht entschieden: keine Lösung gefunden.' }[this.state] + (this.note ? ' ' + this.note : '');
  },
  play() { if (['yes', 'unknown', 'wait'].includes(this.state)) Mine.play(this.text, this.par, this.name, this.id, this.at); },

  /* ---- Korrigieren: so wenig wie möglich ändern, bis der Solver eine Lösung beweist ---- */
  complete(W, notes) {                                    // jede Farbe auf ganze Gläser bringen
    const T = W.T, plus = {}, minus = {};
    for (const [c, need] of this.missing(T)) {
      const have = CAP - need, n = this.count(T)[c];
      const spots = () => T.map((t, i) => i).filter(i => T[i].length < CAP && (T.kinds[i][0] !== 'F' || T.kinds[i][1] === Position.DIGITS[c]));
      const room = spots().reduce((sum, i) => sum + CAP - T[i].length, 0) + CAP * (this.MAX - T.length);
      if (have === 1 && n > CAP || room < need) {
        for (let k = 0; k < have; k++) { const i = T.reduce((best, t, j) => t.includes(c) && (best < 0 || t[t.length - 1] === c) ? j : best, -1); T[i].splice(T[i].lastIndexOf(c), 1); }
        minus[c] = have; continue;
      }
      for (let k = 0; k < need; k++) {
        const all = spots(), begun = all.filter(i => T[i].length && !(T[i].length === CAP - 1 && T[i].every(x => x === c))), list = begun.length ? begun : all;
        if (!list.length) { this.glassTo(W); list.push(T.length - 1); W.more++; }
        T[list[Math.floor(Math.random() * list.length)]].push(c);
      }
      plus[c] = need;
    }
    const list = q => Object.keys(q).map(c => q[c] + ' × ' + COLOR_NAMES[c]).join(', ');
    if (Object.keys(plus).length) notes.push(list(plus) + ' ergänzt'); if (Object.keys(minus).length) notes.push(list(minus) + ' entfernt');
  },
  glassTo(W) { W.P.push(Spots.free(W.P, 9, 6)); W.T.push([]); W.T.kinds.push(''); },
  copy(W) { const T = W.T.map(t => t.slice()); T.kinds = W.T.kinds.slice(); T.used = 0; return { T, P: W.P.map(p => p.slice()), more: W.more }; },
  mixUp(W, n) {                                           // n Paare verschiedener Farben tauschen, Filter bleiben sauber
    const T = W.T, cells = T.flatMap((t, i) => T.kinds[i][0] === 'F' ? [] : t.map((c, k) => [i, k]));
    for (let k = 0, tries = 0; k < n && tries < 200 && cells.length > 1; tries++) {
      const [a, b] = [0, 0].map(() => cells[Math.floor(Math.random() * cells.length)]), x = T[a[0]][a[1]], y = T[b[0]][b[1]];
      if (x === y) continue;
      T[a[0]][a[1]] = y; T[b[0]][b[1]] = x; k++;
    }
  },
  async repair() {
    if (this.fixing) { this.fixing = 0; this.run++; this.show(); return false; }
    if (this.state === 'empty' || this.state === 'yes') return false;
    const run = ++this.run, text = this.text, t0 = performance.now(), base = { T: Position.read(text, true), P: this.spots.map(p => p.slice()), more: 0 }, notes = [];
    if (!base.T.kinds) base.T.kinds = base.T.map(() => ''); base.T.used = 0;
    this.fixing = 1; this.show();
    this.complete(base, notes);
    const T = base.T, room = T.reduce((n, t) => n + CAP - t.length, 0), special = T.kinds.map((k, i) => i).filter(i => T.kinds[i]), units = T.flat().length, steps = [];
    const plan = (n, limit, say, fn) => { for (let k = 0; k < n; k++) steps.push({ limit, say, fn }); };
    const glass = n => W => { for (let k = 0; k < n && W.T.length < this.MAX; k++) { this.glassTo(W); W.more++; } }, plain = W => { W.T.kinds.fill(''); };
    const some = new Set(T.flat()).size > 1;
    plan(1, 40000, '', () => {});
    if (some && room) { plan(24, 5000, '2 Einheiten getauscht', W => this.mixUp(W, 1)); }
    if (T.length < this.MAX) plan(1, 40000, '', glass(1));
    for (const i of special) plan(1, 20000, SPECIALS[T.kinds[i][0]].name + ' entfernt', W => { W.T.kinds[i] = ''; });
    if (some && room) plan(16, 8000, '4 Einheiten getauscht', W => this.mixUp(W, 2));
    if (T.length + 1 < this.MAX) plan(1, 40000, '', glass(2));
    if (special.length) plan(1, 40000, 'Spezialgläser entfernt', W => { plain(W); glass(2)(W); });
    if (some) plan(30, 20000, 'neu gemischt', W => { glass(2)(W); this.mixUp(W, units); });
    if (some) plan(20, 20000, 'neu gemischt' + (special.length ? ', Spezialgläser entfernt' : ''), W => { plain(W); glass(3)(W); this.mixUp(W, units); });
    let hit = null, k = 0;
    for (const q of steps) {
      if (performance.now() - t0 > 20000) break;
      this.fixing = ++k; $('eState').textContent = this.status();
      const W = this.copy(base); q.fn(W);
      const own = Position.write(W.T), T2 = Position.read(own);
      if (Logic.won(T2)) { await pause(0); if (run !== this.run) return false; continue; }
      const r = await Solver.solve(T2, q.limit);
      if (run !== this.run) return false;                 // abgebrochen oder anderes Level geöffnet
      if (r.ok) { hit = { W, r, say: q.say }; break; }
    }
    this.fixing = 0;
    if (text !== this.text) { this.show(); toast('Das Level wurde inzwischen geändert. Tippe noch einmal auf „Korrigieren“.'); return false; }
    if (!hit) { this.show(); toast(some ? 'Keine lösbare Fassung gefunden. Mit weniger Farben klappt es eher.' : 'Mit nur einer Farbe gibt es nichts zu lösen. Nimm eine zweite dazu.'); return false; }
    if (hit.W.more) notes.push(hit.W.more + (hit.W.more === 1 ? ' Glas' : ' Gläser') + ' hinzugefügt');
    if (hit.say) notes.push(hit.say);
    const old = this.tubes.map(t => t.join());
    this.change((T, P) => { T.length = 0; hit.W.T.forEach(t => T.push(t)); T.kinds = hit.W.T.kinds; P.length = 0; hit.W.P.forEach(p => P.push(p)); });
    this.note = notes.length ? 'Korrigiert: ' + notes.join(', ') + '.' : '';
    this.verdict(hit.r); Sound.cling();
    this.view.forEach((g, i) => { if (old[i] !== this.tubes[i].join()) g.wig = .5; });
    return true;
  },

  /* ---- Bauplatz: Kamera, Finger, Bild ---- */
  size() {                                                // Fläche an den Bildschirm anpassen
    const cv = $('eBoard'), w = cv.clientWidth || 300, h = cv.clientHeight || 300, d = view.dpr;
    if (this.box.w === w && this.box.h === h && this.box.d === d) return;
    this.box = { w, h, d }; cv.width = Math.round(w * d); cv.height = Math.round(h * d); this.fit();
  },
  fit() {
    const xs = this.spots.map(p => p[0] * Spots.DX), ys = this.spots.map(p => p[1] * Spots.DY), x0 = Math.min(...xs) - 60, x1 = Math.max(...xs) + 60, y0 = Math.min(...ys) - 40, y1 = Math.max(...ys) + DEPTH + 40;
    this.cam = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: clamp(Math.min(Math.max(this.box.w - 96, this.box.w * .6) / (x1 - x0 - 40), this.box.h / (y1 - y0)), .25, 1.5) };
  },
  zoom(f, px = this.box.w / 2, py = this.box.h / 2) {     // um eine Bildstelle herum
    const c = this.cam, p = this.world(px, py), z = clamp(c.z * f, .25, 2.5);
    c.z = z; c.x = p[0] - (px - this.box.w / 2) / z; c.y = p[1] - (py - this.box.h / 2) / z; this.hold();
  },
  hold() { const c = this.cam; c.x = clamp(c.x, 0, Spots.W * Spots.DX); c.y = clamp(c.y, 0, Spots.H * Spots.DY + DEPTH); },
  world(px, py) { const c = this.cam; return [c.x + (px - this.box.w / 2) / c.z, c.y + (py - this.box.h / 2) / c.z]; },
  cell(x, y) { return [Math.round(x / Spots.DX), Math.round((y - 85) / Spots.DY)]; },       // Glas mit der Mitte unter dem Finger
  hit(x, y) { return this.spots.findIndex(p => Math.abs(x - p[0] * Spots.DX) < 31 && y > p[1] * Spots.DY - 14 && y < p[1] * Spots.DY + DEPTH + 14); },
  at2(e) { const r = $('eBoard').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; },
  down(e) {
    const p = this.at2(e); this.hands.set(e.pointerId, p);
    if (this.hands.size === 2) { this.letGo(); const [a, b] = [...this.hands.values()]; this.grab = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
    if (this.hands.size > 2) return;
    const w = this.world(p[0], p[1]), i = this.hit(w[0], w[1]);
    this.grab = { i, p, moved: false, off: i >= 0 ? [w[0] - this.spots[i][0] * Spots.DX, w[1] - this.spots[i][1] * Spots.DY] : null };
  },
  drag(e) {
    if (!this.hands.has(e.pointerId) || !this.grab) return;
    const p = this.at2(e), g = this.grab; this.hands.set(e.pointerId, p);
    if (g.pinch) {
      const [a, b] = [...this.hands.values()]; if (!b) return;
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      this.cam.x -= (mid[0] - g.mid[0]) / this.cam.z; this.cam.y -= (mid[1] - g.mid[1]) / this.cam.z; this.zoom(d / g.pinch, mid[0], mid[1]); g.pinch = d; g.mid = mid; return;
    }
    if (!g.moved && Math.hypot(p[0] - g.p[0], p[1] - g.p[1]) < 7) return;
    if (g.i >= this.view.length) { this.grab = null; return; }
    if (g.i < 0) { this.cam.x -= (p[0] - g.p[0]) / this.cam.z; this.cam.y -= (p[1] - g.p[1]) / this.cam.z; this.hold(); g.p = p; g.moved = true; return; }
    const w = this.world(p[0], p[1]), v = this.view[g.i], x = w[0] - g.off[0], y = w[1] - g.off[1];
    g.moved = true; v.hx = x; v.hy = y; g.cell = [Math.round(x / Spots.DX), Math.round(y / Spots.DY)]; g.ok = Spots.fits(this.spots, g.cell[0], g.cell[1], g.i);
  },
  up(e, off) {
    if (!this.hands.delete(e.pointerId)) return;
    const g = this.grab;
    if (this.hands.size) { if (g && !g.pinch) return; this.grab = null; return; }
    this.grab = null;
    if (!g || g.pinch || off && !g.moved) { this.place(); return; }
    if (g.moved) { if (g.i >= 0) { const ok = !off && g.ok && this.move(g.i, g.cell[0], g.cell[1]); if (ok) Sound.drop(); else { if (!off && !g.ok) { Sound.bad(); toast('Dort ist kein Platz.'); } this.place(); } } return; }
    const w = this.world(g.p[0], g.p[1]);
    if (g.i >= 0) this.tap(g.i); else { const q = this.cell(w[0], w[1]); this.put(q[0], q[1]); }
  },
  letGo() { this.grab = null; this.place(); },
  place() { this.view.forEach((g, i) => { if (this.spots[i]) { g.hx = this.spots[i][0] * Spots.DX; g.hy = this.spots[i][1] * Spots.DY; } }); },
  sync() {                                                // sichtbare Gläser an den Entwurf angleichen
    const T = this.tubes; this.view.length = Math.min(this.view.length, T.length);
    T.forEach((t, i) => {
      const key = T.kinds[i] + ':' + t.join(); let g = this.view[i];
      if (!g) { g = this.view[i] = newGlass(t); g.key = key; g.fresh = 3; g.hx = g.bx = g.x = g.ox = this.spots[i][0] * Spots.DX; g.hy = this.spots[i][1] * Spots.DY; g.by = g.y = g.oy = g.hy - 16; }
      if (g.key !== key) { g.key = key; g.layers = layersOf(t); g.phiV += rand(2, 4) * (Math.random() < .5 ? -1 : 1); const full = Logic.done(t); if (full !== !!g.cork) { g.cork = full ? 1 : 0; g.corkY = -40; g.corkV = 0; } }
      g.no = i; g.kind = T.kinds[i]; g.lock = g.kind[0] === 'L' ? +g.kind[1] : 0; g.mark = i === this.sel; g.lift = g.mark ? 10 : 0;
    });
    if (!this.grab || !this.grab.moved) this.place();
  },
  step() { for (const g of this.view) { g.ox = g.x; g.oy = g.y; g.oth = g.th; g.ophe = g.phe; stepIdle(g); stepLiquid(g); } },
  draw(a) {
    if (Screens.seen !== 'edit') return;
    this.size();
    const c = $('eBoard').getContext('2d'), { x, y, z } = this.cam, { w, h, d } = this.box, main = ctx, old = view.s;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, Math.round(w * d), Math.round(h * d));
    c.setTransform(d * z, 0, 0, d * z, d * (w / 2 - x * z), d * (h / 2 - y * z));
    const X0 = -40, X1 = Spots.W * Spots.DX + 40, Y0 = -34, Y1 = Spots.H * Spots.DY + DEPTH + 30;
    c.fillStyle = 'rgba(16,8,48,.62)'; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    c.lineWidth = 1 / z; c.strokeStyle = 'rgba(190,172,255,.16)'; c.beginPath();
    for (let i = 0; i <= Spots.W; i += 2) { c.moveTo(i * Spots.DX, Y0); c.lineTo(i * Spots.DX, Y1); }
    for (let i = 0; i <= Spots.H + 2; i++) { c.moveTo(X0, i * Spots.DY); c.lineTo(X1, i * Spots.DY); }
    c.stroke(); c.lineWidth = 2 / z; c.strokeStyle = 'rgba(190,172,255,.5)'; c.strokeRect(X0, Y0, X1 - X0, Y1 - Y0);
    const g = this.grab;
    if (g && g.moved && g.i >= 0 && g.cell) { c.fillStyle = g.ok ? 'rgba(53,196,107,.4)' : 'rgba(255,77,106,.4)'; c.fillRect(g.cell[0] * Spots.DX - 29, g.cell[1] * Spots.DY - 8, 58, DEPTH + 18); }
    ctx = c; view.s = z;
    try { this.view.forEach((q, i) => { if (!g || !g.moved || g.i !== i) drawGlass(q, a, -2); }); if (g && g.moved && this.view[g.i]) drawGlass(this.view[g.i], a, -2); } finally { ctx = main; view.s = old; }
  },

  show() {
    this.sync();
    const tab = this.tool === 'S' ? 'S' : this.tool === 'X' ? 'X' : 'B', one = this.sel >= 0;
    $('eName').value = this.name;
    $('eState').textContent = this.status(); $('eState').dataset.state = this.fixing ? 'wait' : this.state;
    $('bEUndo').disabled = !this.past.length; $('bERedo').disabled = !this.future.length;
    $('bEFix').textContent = this.fixing ? 'Abbrechen' : 'Korrigieren'; $('bEFix').disabled = !this.fixing && ['empty', 'yes', 'wait'].includes(this.state);
    $('bEPlay').disabled = !['yes', 'unknown', 'wait'].includes(this.state); $('bEShare').disabled = this.state !== 'yes';
    for (const k of ['B', 'S', 'X']) { $('eTab' + k).setAttribute('aria-selected', String(k === tab)); $('ePane' + k).hidden = k !== tab; }
    for (const k of ['G', 'L', 'F', 'V', 'Z']) $('eTool' + k).setAttribute('aria-pressed', String(this.tool === k));
    for (const id of ['bECopy', 'bEFlip', 'bEDrain', 'bEKill']) $(id).disabled = !one;
    $('eHint').textContent = one ? 'Glas ' + (this.sel + 1) + ' ausgewählt.' : 'Tippe ein Glas an, um es auszuwählen. Ziehen verschiebt es.';
    const count = this.count(this.tubes), pal = $('eColors'), left = pal.scrollLeft; pal.textContent = '';
    count.forEach((n, c) => {
      const b = make('button', 'ec' + (c === this.color && (this.tool === 0 || this.tool === 'F') ? ' on' : ''), LETTERS[c]);
      b.style.background = COLORS[c]; b.style.color = inkOn(COLORS[c]);
      if (n) b.appendChild(make('em', n % CAP ? 'part' : '', n + '/' + Math.ceil(n / CAP) * CAP));
      b.setAttribute('aria-label', COLOR_NAMES[c] + (n ? ', ' + n + ' Einheiten' : '')); b.setAttribute('aria-pressed', String(c === this.color));
      b.onclick = () => { this.color = c; if (this.tool !== 'F') this.tool = 0; Sound.pick(); this.show(); };
      pal.appendChild(b);
    });
    pal.scrollLeft = left || 0;
  }
};
