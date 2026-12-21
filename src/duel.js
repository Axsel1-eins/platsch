/* =====================================================================
   DUELLE PER LINK UND TAGESRÄTSEL  –  gegen aufgezeichnete Läufe, ohne Server
   Ein Lauf ist ein Zugprotokoll mit Zeiten in Zehntelsekunden. Es zählt nie eine
   gemeldete Zeit, sondern nur das Protokoll, nachgespielt mit derselben Logik.
   Züge: [Quelle, Ziel, Zeit], Rückgängig: [-1, -1, Zeit]
   ===================================================================== */
const nickOf = s => (typeof s === 'string' ? s : '').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const clockText = t => Math.floor(t / 600) + ':' + String(Math.floor(t / 10) % 60).padStart(2, '0') + ',' + t % 10;

const Runs = {
  UNDOS: 3, MAX: 8, LONGEST: 300, FASTEST: .8,            // höchstens so viele Läufe und Einträge; kein Mensch ist schneller als 0,08 s je Zug
  // Spielt ein Protokoll nach: { time, count, frames } oder ein Fehler mit Begründung
  check(text, moves) {
    const T = Position.read(text), hist = [], frames = [{ t: 0, tubes: Logic.copy(T) }];
    let undos = 0, t = 0;
    if (!Array.isArray(moves) || !moves.length || moves.length > this.LONGEST) throw new Error('Das Protokoll ist leer oder zu lang.');
    moves.forEach(([a, b, at], i) => {
      if (!Number.isInteger(at) || at < t) throw new Error('Die Zeiten passen nicht.');
      t = at;
      if (Logic.won(T)) throw new Error('Nach dem Ende kommen noch Züge.');
      if (a === -1) {
        if (!hist.length || ++undos > this.UNDOS) throw new Error('Zu oft Rückgängig.');
        Logic.back(T, hist.pop());
      } else {
        if (![a, b].every(x => Number.isInteger(x) && x >= 0 && x < T.length) || !Logic.legal(T, a, b)) throw new Error('Zug ' + (i + 1) + ' ist nicht erlaubt.');
        const n = Logic.amount(T, a, b);
        Logic.move(T, a, b, n); hist.push({ a, b, n, mix: null });
      }
      frames.push({ t, tubes: Logic.copy(T) });
    });
    if (!Logic.won(T)) throw new Error('Der Lauf endet nicht mit einer Lösung.');
    if (t < moves.length * this.FASTEST) throw new Error('Der Lauf ist unmöglich schnell.');
    return { time: t, count: hist.length, frames };
  },
  pack(moves) {
    let last = 0;
    return moves.map(([a, b, t]) => { const d = Math.min(46655, t - last); last += d; return (a < 0 ? 'zz' : a.toString(36) + b.toString(36)) + d.toString(36).padStart(3, '0'); }).join('');
  },
  unpack(s) {
    if (!/^(?:[0-9a-z]{5})+$/.test(s)) throw new Error('Ein Lauf ist nicht lesbar.');
    let t = 0;
    return s.match(/.{5}/g).map(q => { t += parseInt(q.slice(2), 36); return q.startsWith('zz') ? [-1, -1, t] : [parseInt(q[0], 36), parseInt(q[1], 36), t]; });
  },
  // z: Wettrennen, s: Sparsam. Bei Gleichstand entscheidet der andere Wert.
  order(mode) { return (p, q) => mode === 's' ? p.count - q.count || p.time - q.time : p.time - q.time || p.count - q.count; },
  write(d) {
    const enc = s => encodeURIComponent(s).replace(/[._~-]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    return 'duell=' + d.mode + '.' + d.text + '.' + enc(d.name) + '.' + d.runs.map(r => enc(r.name) + '_' + this.pack(r.moves)).join('-');
  },
  read(input) {                                           // { mode, text, name, runs } mit nachgespielten Läufen oder ein Fehler
    const s = String(input).trim();
    if (s.length > 20000) throw new Error('Das ist zu lang.');
    const m = /(?:^|[#&?])duell=([zs])\.([^.&\s]+)\.([^.&\s]*)\.([^.&\s]+)/.exec(s);
    if (!m) throw new Error('Der Link ist unvollständig.');
    const dec = x => { try { return decodeURIComponent(x); } catch (e) { throw new Error('Der Link ist beschädigt.'); } };
    const start = Position.read(dec(m[2]));
    if (start.mix || start.used || Logic.won(start)) throw new Error('Mit diesem Level geht kein Duell.');
    const text = Position.write(start), parts = m[4].split('-');
    if (parts.length > this.MAX) throw new Error('Zu viele Läufe.');
    const runs = parts.map(p => {
      const q = p.split('_');
      if (q.length !== 2) throw new Error('Ein Lauf ist nicht lesbar.');
      const moves = this.unpack(q[1]);
      return Object.assign({ name: nickOf(dec(q[0])) || 'Spieler', moves }, this.check(text, moves));
    });
    return { mode: m[1], text, name: cleanName(dec(m[3]), 'Duell'), runs };
  }
};

const Duel = {
  SIZES: [{ colors: 5, glasses: 7, extras: false }, { colors: 8, glasses: 10, extras: false }, { colors: 12, glasses: 14, extras: true }],
  size: 0, mode: 'z', on: false, waiting: false, cur: null, moves: [], undos: 0, t0: 0, timer: 0, shown: -1, boards: [], busy: false,
  now() { return performance.now(); },

  clean(s) {                                              // gespeicherte Angaben prüfen
    const d = { nick: '', last: '', daily: { day: '', best: '', coins: '' } }, day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
    if (!s || typeof s !== 'object') return d;
    d.nick = nickOf(s.nick);
    try { Runs.read(s.last); d.last = s.last; } catch (e) { /* kein letztes Duell */ }
    if (s.daily && typeof s.daily === 'object') { d.daily.day = day(s.daily.day); d.daily.coins = day(s.daily.coins); if (typeof s.daily.best === 'string' && /^[0-9a-z]*$/.test(s.daily.best)) d.daily.best = s.daily.best; }
    return d;
  },

  // Erste lösbare Mischung ab einer Startzahl; gleiche Zahl ergibt überall dasselbe Level
  async find(spec) {
    for (let i = 0; i < 400; i++) {
      const T = mixUp(spec, i);
      if (T && (await Solver.solve(T, 12000)).ok) return Position.write(T);
    }
    return '';
  },
  dailySpec(day) {
    const week = new Date(day + 'T12:00:00Z').getUTCDay(), colors = [10, 5, 6, 7, 8, 9, 10][week];                 // montags leicht, am Wochenende mit Spezialgläsern
    return { colors, glasses: colors + 2, extras: week === 0 || week === 6, seed: +day.replace(/-/g, '') };
  },
  dayName(day) { return day.split('-').reverse().join('.'); },
  async daily() {
    if (this.busy) return;
    this.busy = true;
    const day = Wallet.today(), text = await this.find(this.dailySpec(day)), mine = Store.data.duel.daily;
    this.busy = false;
    if (!text || Screens.now !== 'duel') return;
    let runs = [];
    if (mine.day === day && mine.best) try { const moves = Runs.unpack(mine.best); runs = [Object.assign({ name: 'Dein Rekord', moves }, Runs.check(text, moves))]; } catch (e) { mine.best = ''; }
    this.start({ mode: 's', text, name: 'Tagesrätsel ' + this.dayName(day), runs, day });
  },
  async fresh() {
    if (this.busy) return;
    this.busy = true; $('bDuNew').disabled = true;
    const text = await this.find(Object.assign({ seed: 1 + Math.floor(Math.random() * 999999999) }, this.SIZES[this.size]));
    this.busy = false; $('bDuNew').disabled = false;
    if (text && Screens.now === 'duel') this.start({ mode: this.mode, text, name: 'Duell', runs: [] });
  },

  start(d) {
    Runner.stop('duel'); Api.speed = 1;
    this.stop();
    this.cur = d; this.on = this.waiting = true; this.moves = []; this.undos = Runs.UNDOS; this.shown = -1;
    Game.open({ level: 1, free: 'duel', tubes: Position.read(d.text), name: d.name });
    Screens.go('game');
    const tick = n => {
      if (!this.waiting) return;
      if (n) { $('tCount').textContent = String(n); Sound.pick(); this.timer = setTimeout(() => tick(n - 1), 800); return; }
      this.waiting = false; this.t0 = this.now(); $('vCount').classList.remove('on'); Sound.cling();
    };
    $('vCount').classList.add('on'); $('tCount').textContent = '3';
    this.timer = setTimeout(() => tick(3), Prefs.calm ? 0 : 500);
  },
  stop() { clearTimeout(this.timer); this.on = this.waiting = false; this.cur = null; $('vCount').classList.remove('on'); this.sync(); },
  time() { return Math.max(0, Math.round((this.now() - this.t0) / 100)); },
  log(a, b) { if (this.on) this.moves.push([a, b, this.time()]); },

  sync() {                                                // Leiste mit den kleinen Spielfeldern der anderen
    const box = $('rivals'), runs = this.on ? this.cur.runs : [];
    box.hidden = !runs.length; box.textContent = '';
    this.boards = runs.map(r => {
      const e = make('div', 'rival'), n = r.frames[0].tubes.length, c = make('canvas'), t = make('small');
      c.width = n * 14; c.height = 60; c.style.width = n * 7 + 'px';
      e.appendChild(make('b', '', r.name)); e.appendChild(c); e.appendChild(t); box.appendChild(e);
      return { r, c: c.getContext('2d'), w: n * 14, t, at: -1 };
    });
  },
  step() {                                                // einmal je Bild
    if (!this.on || this.waiting) return;
    const t = this.time(), sec = Math.floor(t / 10);
    if (sec !== this.shown && !Game.won) { this.shown = sec; $('tMoves').textContent = this.line(); }
    for (const b of this.boards) {
      let i = b.at < 0 ? 0 : b.at; const f = b.r.frames;
      while (i + 1 < f.length && f[i + 1].t <= t) i++;
      if (i === b.at) continue;
      b.at = i; const T = f[i].tubes;
      b.c.clearRect(0, 0, b.w, 60);
      T.forEach((q, x) => { b.c.fillStyle = 'rgba(255,255,255,.16)'; b.c.fillRect(x * 14 + 1, 2, 12, 56); q.forEach((c, y) => { b.c.fillStyle = COLORS[c]; b.c.fillRect(x * 14 + 1, 44 - y * 14, 12, 14); }); });
      b.t.textContent = i === f.length - 1 ? 'Fertig ' + clockText(b.r.time) : i + ' Züge';
    }
  },
  line() { return 'Züge: ' + this.moves.filter(m => m[0] >= 0).length + ' · ' + clockText(this.waiting ? 0 : this.time()).slice(0, -2); },

  finish() {                                              // eigener Lauf ist fertig
    const d = this.cur, s = Store.data.duel;
    if (!d || !this.on) return;
    this.on = false;
    const me = Object.assign({ name: s.nick || 'Du', moves: this.moves, me: true }, Runs.check(d.text, this.moves));
    let coins = '';
    if (d.day) {
      const old = d.runs[0];
      if (!old || Runs.order('s')(me, old) < 0) { s.daily.day = d.day; s.daily.best = Runs.pack(me.moves); }
      if (d.day > s.daily.coins) { s.daily.coins = d.day; Wallet.earn(40); coins = '+' + coinText(40); }
    }
    const others = d.day ? [] : d.runs.slice().sort(Runs.order(d.mode)).slice(0, Runs.MAX - 1);
    this.done = { mode: d.mode, text: d.text, name: d.name, runs: [...others, me] };
    s.last = Runs.write(this.done); Store.flush();
    const all = [...d.runs, me].sort(Runs.order(d.mode)), place = all.indexOf(me) + 1, box = $('dTable');
    $('uTitle').textContent = all.length === 1 ? 'Geschafft!' : place === 1 ? 'Gewonnen!' : 'Platz ' + place + ' von ' + all.length;
    $('uText').textContent = d.name + (d.mode === 's' ? ', es zählen die Züge' : ', es zählt die Zeit') + (all.length === 1 && !d.day ? '. Schick den Link weiter, dann treten andere gegen deinen Lauf an.' : '.');
    $('uCoins').textContent = coins; $('uCoins').hidden = !coins;
    box.textContent = '';
    all.forEach((r, i) => { const e = make('div', r.me ? 'me' : ''); e.appendChild(make('b', '', i + 1 + '. ' + r.name)); e.appendChild(make('span', '', clockText(r.time) + ' · ' + r.count + ' Züge')); box.appendChild(e); });
    $('dNick').value = s.nick;
    $('vDuel').classList.add('on'); Sound.win(); if (place === 1) burstConfetti();
  },
  nick() {
    const s = Store.data.duel; s.nick = nickOf($('dNick').value); $('dNick').value = s.nick;
    this.done.runs[this.done.runs.length - 1].name = s.nick || 'Spieler';
    s.last = Runs.write(this.done); Store.flush();
  },
  send() { this.nick(); Share.duel(Store.data.duel.last); },
  leave() { $('vDuel').classList.remove('on'); Game.load(); Screens.back(); },
  async quit() {                                          // mitten im Duell: erst nachfragen
    if (await Ask.open('Duell verlassen?', 'Dein Lauf zählt dann nicht.', 'Verlassen', 'Weiterspielen') && this.on) { this.stop(); Game.load(); Screens.back(); }
  },
  async accept(input) {                                   // Einladung aus einem Link
    let d;
    try { d = Runs.read(input); } catch (e) { toast('Kein gültiges Duell: ' + e.message); return false; }
    $('vCode').classList.remove('on');
    const list = d.runs.slice().sort(Runs.order(d.mode)).slice(0, 4).map(r => r.name + ' (' + clockText(r.time) + ', ' + r.count + ' Züge)').join(', ');
    const more = d.runs.length > 4 ? ' und ' + (d.runs.length - 4) + ' weitere' : '';
    if (await Ask.open('Duell annehmen?', (d.mode === 's' ? 'Sparsam, es zählen die Züge. ' : 'Wettrennen, es zählt die Zeit. ') + Craft.size(Position.read(d.text)) + '. Gegen ' + list + more + '. Nach dem Annehmen zählt ein kurzer Countdown herunter.', 'Annehmen')) this.start(d);
    return true;
  },
  show() {
    const s = Store.data.duel, day = Wallet.today(), done = s.daily.day === day && s.daily.best, moves = done ? Runs.unpack(done) : [];
    $('duDay').textContent = this.dayName(day);
    $('duDaily').textContent = done ? 'Dein bester Lauf: ' + (moves.filter(m => m[0] >= 0).length - moves.filter(m => m[0] < 0).length) + ' Züge in ' + clockText(moves[moves.length - 1][2]) + '. Beim nächsten Versuch läuft er als Gegner mit.' : 'Jeden Tag ein neues Level, für alle dasselbe. Die erste Lösung bringt 40 Münzen.';
    this.SIZES.forEach((_, i) => $('duSize' + i).setAttribute('aria-checked', String(i === this.size)));
    for (const m of ['z', 's']) $('duMode-' + m).setAttribute('aria-checked', String(m === this.mode));
    $('duNote').textContent = this.mode === 'z' ? 'Wer zuerst alle Farben sortiert hat, gewinnt.' : 'Wer am wenigsten Züge braucht, gewinnt.';
    $('bDuLast').hidden = !s.last;
  }
};
