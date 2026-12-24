/* =====================================================================
   SPIELMODI  –  Zeitrennen, Blindmodus und Wenige Züge.
   Blindmodus und Wenige Züge haben eigene Level mit eigenem Fortschritt,
   das Zeitrennen ist eine Runde gegen die Uhr mit einem Rekord.
   Die Regeln des Gießens sind überall dieselben (logic.js).
   ===================================================================== */
const TRACKS = ['mix', 'blind', 'few'];                   // Modi mit eigener Levelreihe

/* Kürzeste Lösung per A*. Ein Zug vereint höchstens zwei Farbblöcke, also braucht man mindestens
   so viele Züge, wie es Blöcke mehr als Farben gibt. Nur für normale Gläser ohne Mischen. */
function shortest(start, limit) {
  const S = start.map(t => t.map(c => String.fromCharCode(65 + c)).join('')), seen = new Map(), open = [];
  const blocks = s => { let n = 0; for (let i = 0; i < s.length; i++) if (s[i] !== s[i - 1]) n++; return n; };
  const push = q => { (open[q.g + q.h] = open[q.g + q.h] || []).push(q); };
  let nodes = 0;
  const end = (status, path) => ({ ok: status === 'solvable', over: status === 'unknown', status, path, nodes });
  push({ s: S, g: 0, h: S.reduce((n, s) => n + blocks(s), 0) - new Set(S.join('')).size, p: null, m: null });
  for (let f = 0; f < open.length; f++) while (open[f] && open[f].length) {
    const q = open[f].pop();
    if (!q.h) { const path = []; for (let x = q; x.p; x = x.p) path.unshift(x.m); return end('solvable', path); }
    const k = q.s.slice().sort().join('|');
    if (seen.get(k) <= q.g) continue;
    seen.set(k, q.g);
    if (++nodes > limit) return end('unknown', []);
    for (let a = 0; a < q.s.length; a++) {
      const A = q.s[a], c = A[A.length - 1];
      let n = 1, empty = false;
      while (n < A.length && A[A.length - 1 - n] === c) n++;
      if (!A || n === CAP) continue;
      for (let b = 0; b < q.s.length; b++) {
        const B = q.s[b];
        if (a === b || B.length >= CAP) continue;
        if (B ? B[B.length - 1] !== c : empty || n === A.length) continue;         // von mehreren leeren Gläsern genügt eines
        if (!B) empty = true;
        const u = Math.min(n, CAP - B.length), s = q.s.slice();
        s[a] = A.slice(0, -u); s[b] = B + c.repeat(u);
        push({ s, g: q.g + 1, h: q.h - (B && u === n ? 1 : 0), p: q, m: { a, b, n: u } });
      }
    }
  }
  return end('unsolvable', []);
}

const MODES = {
  race: { name: 'Zeitrennen' }, blind: { name: 'Blindmodus' }, few: { name: 'Wenige Züge' }, mix: { name: 'Mischlabor' }
};
const Modes = {
  last: null, tone: [92, 60, 190],
  poster(cv) {                                            // Bild von Farbfluss, einmal vorausberechnet
    const f = Pad.sheet(cv); if (!f) return;
    const c = cv.getContext('2d'), R = River, keep = [R.level, Store.data.river];
    R.demo = Worlds.finish({ name: '', say: '', walls: [], ink: 900, pipes: [[112, 'gelb'], [248, 'blau']], drinks: [[180, 236, ['gelb', 'blau']]], way: [[[80, 96], [164, 152]], [[280, 96], [196, 152]]] }); R.start(1);
    for (const v of R.map.way) { R.strokes.push(v); R.block(...v[0], ...v[1], R.R); }
    const quiet = Sound.on; Sound.on = false; for (let i = 0; i < 170; i++) R.step(); Sound.on = quiet; const q = R.drinks[0]; q.got = q.need * .55; q.blink = 1; q.yuck = 0; q.sip = .2; q.s = 0; q.look = [-.5, -.7];
    c.setTransform(1.92 * f, 0, 0, 1.92 * f, (220 - 180 * 1.92) * f, -94 * f); R.scene(c); c.setTransform(1, 0, 0, 1, 0, 0);
    R.demo = null; R.tank.n = 0; R.tank.fresh = true; R.strokes = []; R.level = keep[0];
  },
  fresh() { return { blind: this.track(null), few: this.track(null), race: { best: 0, day: '', coins: 0 } }; },
  track(m) {                                              // gespeicherte Levelreihe prüfen
    const d = { current: Store.beginMix(1), max: 1, results: {} }, c = m && m.current; if (c) d.current.level = Store.level(c.level);
    if (!c || typeof c !== 'object') return d;
    d.current = Object.assign(Store.beginMix(Store.level(c.level)), { extra: !!c.extra, engine: !!c.engine, moves: d.current.level > this.OLD && c.form !== this.FORM ? [] : Store.moves(c.moves) });
    d.max = Math.max(Store.level(m.max), d.current.level); d.results = Store.results(m.results, d.max);
    return d;
  },
  clean(s) {
    const d = this.fresh(), r = s && s.race, n = (v, top) => Number.isInteger(v) && v > 0 ? Math.min(v, top) : 0;
    if (!s || typeof s !== 'object') return d;
    d.blind = this.track(s.blind); d.few = this.track(s.few);
    if (r && typeof r === 'object') d.race = { best: n(r.best, 9999), day: typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day) ? Wallet.past(r.day) : '', coins: n(r.coins, Race.DAY) };
    return d;
  },
  // Was hier nichts kostet: Wer nicht alles sieht oder gegen die Uhr spielt, darf frei zurücknehmen und neu beginnen.
  gratis(mode, k) { return k === 'restart' && ['race', 'blind', 'few'].includes(mode) || k === 'undo' && ['race', 'blind'].includes(mode); },
  barred(mode, k) { return mode === 'race' && (k === 'hint' || k === 'extra'); },

  colors(mode, n) { return mode === 'race' ? Math.min(8, 3 + Math.floor(n / 2)) : mode === 'few' ? Math.min(8, 3 + Math.floor((n - 1) / 4)) : Math.min(10, 3 + Math.floor((n - 1) / 3)); },
  slack(n) { return n <= 5 ? 5 : n <= 12 ? 4 : n <= 25 ? 3 : n % 10 ? 2 : 1; },      // Züge mehr als die kürzeste Lösung, jedes zehnte Level ist eine Meisterprüfung
  FORM: 2, OLD: 22,                                       // bis Level 22 steigt nur die Zahl der Farben, danach hat jedes Level seine eigene Form
  shape(mode, n) {                                        // calm: Zeitrennen ohne Uhr, n zählt dort die gelösten Rätsel
    if (n <= (mode === 'calm' ? 8 : this.OLD)) return { colors: this.colors(mode === 'calm' ? 'race' : mode, n), empty: 2, specials: [] };
    const R = rng(Math.imul(n, 7919) + mode.charCodeAt(0) * 131), up = 1 - Math.exp(-(n - 8) / 140), k = R(), some = (a, b) => a + Math.floor(R() * (b - a + 1)), any = 'LFVZ';
    if (k < .24 - .1 * up) return { colors: some(4, 5), empty: 1, specials: [] };                                              // wenige Farben, aber nur ein leeres Glas
    if (mode === 'few') return { colors: Math.min(10, Math.round(lerp(5.4 + 1.6 * up, 7.6 + 2.6 * up, R()))), empty: 2, specials: [] };
    if (k < .52) return { colors: some(5 + Math.round(2 * up), 7 + Math.round(3 * up)), empty: 2, specials: Array.from({ length: R() < .3 + .5 * up ? 2 : 1 }, () => any[some(0, 3)]) };      // mit Spezialgläsern
    const colors = Math.round(lerp(6.4 + 2.6 * up, 10 + 6 * up, R())); return { colors, empty: colors > 12 ? 3 : 2, specials: [] };
  },
  mixed(q, seed) {                                        // erste lösbare Mischung ab einer Startzahl
    if (typeof q === 'number') q = { colors: q, empty: 2, specials: [] };
    for (let i = 0; ; i++) {
      const tubes = mixUp({ colors: q.colors, glasses: q.colors + q.empty + (i > 400 ? 1 : 0), seed }, i); if (tubes && q.specials.length) decorate(tubes, q, i, rng(seed * 31 + i));
      const r = tubes && solve(tubes, 12000);
      if (r && r.ok) return { tubes, path: r.path };
    }
  },
  level(mode, n) {                                        // gleiche Nummer, gleiches Level, auf jedem Gerät
    const key = mode + n;
    if (!this.last || this.last.key !== key) {
      const q = this.mixed(this.shape(mode, n), n * 4 + (mode === 'few' ? 1 : 2)), r = mode === 'few' && shortest(q.tubes, 40000), par = (r && r.ok ? r.path : q.path).length;
      this.last = { key, tubes: q.tubes, par, limit: mode === 'few' ? par + this.slack(n) : 0 };
    }
    return { tubes: Logic.copy(this.last.tubes), par: this.last.par, limit: this.last.limit, boss: false };
  },
  async tip(tubes, left, limit) {                         // Lösung, die mit den übrigen Zügen auskommt
    const r = shortest(tubes, 40000), none = { ok: false, path: [], nodes: r.nodes };
    if (!r.over) return r.path.length <= left ? r : Object.assign(none, { status: 'unsolvable', over: false });
    const s = await Solver.solve(tubes, limit || 60000);
    return s.ok && s.path.length <= left ? s : Object.assign(none, { status: 'unknown', over: true });
  },

  /* Blindmodus: Game.fog zählt je Glas die untersten Einheiten, die noch niemand gesehen hat. */
  look() {
    const F = Game.fog;
    if (F) Game.tubes.forEach((t, i) => { let n = t.length; while (n && t[n - 1] === t[t.length - 1]) n--; F[i] = Math.min(F[i] === undefined ? n : F[i], n); });
  },
  sync() { this.look(); glasses.forEach((g, i) => { g.fog = Game.fog ? Game.fog[i] : 0; }); },

  show() {
    const d = Store.data.modes;
    for (const k of ['classic', 'race', 'blind', 'few', 'mix', 'duel']) Pics.draw($('moPic-' + k), 'mode.' + k, 62, 70);
    const run = Store.data.current, v = River.data, stars = Object.values(v.stars).reduce((a, b) => a + b, 0), bg = hexOf(this.tone);
    $('sModes').style.background = 'linear-gradient(180deg, ' + veil(mix(bg, '#1d0f45', .55), .9) + ', ' + veil(mix(bg, '#12082f', .82), .94) + ')';      // im Ton des Knopfes, der gerade geplatzt ist
    $('moAt-classic').textContent = 'Level ' + run.level.toLocaleString('de-DE'); this.poster($('gaPic-river'));
    $('gaAt-river').textContent = stars ? Worlds.realm(Worlds.of(v.max)).name + ' · Level ' + v.max.toLocaleString('de-DE') + ' · ' + stars + '\u00a0★' : 'Neu: Level ohne Ende';
    const kl = Store.data.klecks; Klecks.poster($('gaPic-klecks')); $('gaAt-klecks').textContent = kl.fed ? num(kl.fed) + (kl.fed === 1 ? ' Gast' : ' Gäste') + ' satt · ' + Math.min(OPENS.length, kl.n) + (kl.n > 1 ? ' Strahlen' : ' Strahl') + ' offen' : 'Neu: Zusammenführen und füttern';
    const found = Store.data.isle.book.length; Isle.poster($('gaPic-isle')); $('gaAt-isle').textContent = found > 4 ? found + ' von ' + PAGES.length + ' Farben entdeckt' : 'Neu: Säen, gießen, Farben entdecken';
    Bench.poster($('gaPic-rig')); Yard.poster($('gaPic-yard'));
    $('moAt-race').textContent = d.race.best ? 'Dein Rekord: ' + this.solved(d.race.best) : 'Noch kein Rekord';
    const day = Store.data.duel.daily; $('moAt-duel').textContent = day.day === Wallet.today() && day.best ? 'Tagesrätsel geschafft' : 'Das Tagesrätsel wartet';
    $('moAt-mix').textContent = 'Auftrag ' + Store.data.mix.current.level.toLocaleString('de-DE');
    for (const k of ['blind', 'few']) { const c = d[k].current; $('moAt-' + k).textContent = 'Level ' + c.level.toLocaleString('de-DE') + (c.moves.length ? ', angefangen' : ''); }
  },
  solved(n) { return n + ' Rätsel gelöst'; }
};

/* Zeitrennen: Ein Rätsel nach dem anderen, jedes bringt neue Sekunden. Die Uhr beginnt mit dem ersten Zug
   und steht, solange ein Rätsel fertig ist, eine Frage offen ist oder Pause gedrückt wurde. */
const Race = {
  START: 90, GAIN: 6, PACE: 1.6, COINS: 5, DAY: 100,      // Sekunden zu Beginn und je Farbe, Tempo beim Gießen (sonst frisst das Zusehen die Uhr), Münzen je Rätsel und höchstens am Tag
  on: false, running: false, left: 0, score: 0, seed: 1, shown: -1, calm: false,      // calm: ohne Uhr, dafür ohne Rekord und Münzen

  start(calm = false) {
    Runner.stop('race'); Api.speed = this.PACE; $('vRace').classList.remove('on');
    this.on = true; this.calm = !!calm; this.running = false; this.left = this.START; this.score = 0; this.shown = -1; this.seed = 1 + Math.floor(Math.random() * 99999999);
    this.open(); Screens.go('game');
  },
  open() {
    const q = Modes.mixed(this.calm ? Modes.shape('calm', this.score) : Modes.colors('race', this.score), this.seed * 10 + this.score);
    Game.open({ level: this.score + 1, free: 'race', tubes: q.tubes, par: q.path.length, name: MODES.race.name });
  },
  more() {                                                // nach dem Ende ohne Uhr am selben Rätsel weiter
    $('vRace').classList.remove('on'); this.on = this.calm = true; this.running = false; Api.speed = this.PACE; Sound.pick(); if (Game.won) this.open(); else { this.line(); Game.ui(); Game.checkStuck(); }
  },
  get held() { return !!Ask.cancel || $('vPause').classList.contains('on'); },
  step(dt) {
    if (!this.on || Screens.seen !== 'game' || Screens.timer) return;
    const held = this.held;
    document.body.classList.toggle('covered', held);      // in der Pause ist das Rätsel nicht zu sehen
    if (held || Game.won) return;
    if (!this.running) { if (!Game.hist.length) return; this.running = true; }
    if (this.calm) return;
    this.left = Math.max(0, this.left - dt);
    const sec = Math.ceil(this.left);
    if (sec !== this.shown) { this.shown = sec; this.line(); if (sec && sec <= 5) Sound.pick(); }
    if (!this.left) this.finish();
  },
  line() {
    const s = Math.ceil(this.left), e = $('tMoves');
    if (this.calm) { e.textContent = Modes.solved(this.score) + ', ohne Uhr'; e.classList.toggle('low', false); return; }
    e.textContent = 'Zeit ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' · ' + this.score + ' gelöst';
    e.classList.toggle('low', this.on && s <= 10);
  },
  solved() {
    if (!this.on) return;
    const more = this.GAIN * Game.colors;
    this.score++; if (!this.calm) { this.left += more; toast('+' + more + ' Sekunden'); } this.line();
    Game.timer = setTimeout(() => { if (this.on && Screens.now === 'game') this.open(); }, 700);
  },
  book() {                                                // Rekord und Münzen gutschreiben
    const r = Store.data.modes.race, t = Wallet.today(), old = r.best;
    if (t > r.day) { r.day = t; r.coins = 0; }
    const coins = Math.min(this.score * this.COINS, this.DAY - r.coins);
    r.coins += coins; r.best = Math.max(old, this.score); Wallet.earn(coins);
    return { coins, record: this.score > old, old };
  },
  finish() {
    if (!this.on) return;
    const n = this.score, calm = this.calm, b = calm ? { coins: 0, record: false, old: 0 } : this.book();
    this.stop(); Game.drop(); this.line();
    $('bRaCalm').hidden = calm; $('raTitle').textContent = calm ? 'Schön gespielt!' : b.record ? 'Neuer Rekord!' : 'Zeit vorbei!';
    $('raText').textContent = Modes.solved(n) + '.' + (b.record ? b.old ? ' Vorher waren es ' + b.old + '.' : '' : b.old ? ' Dein Rekord: ' + b.old + '.' : '');
    $('raCoins').hidden = !n || calm; $('raCoins').textContent = b.coins ? '+' + coinText(b.coins) : 'Für heute hast du alle Münzen aus dem Zeitrennen.';
    $('vPause').classList.remove('on'); $('vStuck').classList.remove('on'); $('vRace').classList.add('on'); $('bRaAgain').focus({ preventScroll: true });
    if (b.record || calm) { Sound.win(); burstConfetti(); } else Sound.bad();
  },
  stop() { this.on = false; Api.speed = 1; clearTimeout(Game.timer); document.body.classList.remove('covered'); },
  leave() { if (this.on) { if (!this.calm) this.book(); this.stop(); } },                      // verlassen: was gelöst ist, zählt
  async quit() { if (await Ask.open('Zeitrennen beenden?', 'Bisher ' + Modes.solved(this.score) + '. ' + (this.calm ? 'Ohne Uhr gibt es keinen Rekord.' : 'Das zählt auch, wenn du jetzt aufhörst.'), 'Beenden', 'Weiterspielen') && this.on) this.finish(); },
  done() { $('vRace').classList.remove('on'); Screens.back(); }
};
