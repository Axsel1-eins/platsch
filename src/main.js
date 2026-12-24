/* =====================================================================
   SPIELABLAUF  –  verbindet Eingaben, Logik und Darstellung
   ===================================================================== */
const ICON_ON = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h4l5 4v-13l-5 4z"/><path d="M16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h4l5 4v-13l-5 4z"/><path d="m17 9.500 5 5M22 9.500l-5 5"/></svg>';

const Game = {
  level: 1, tubes: [], start: [], hist: [], extra: false, sel: -1, hint: null, plan: null, won: false, queue: [], late: [], timer: 0,
  free: '',            // '' = eigener Fortschritt, 'replay' = altes Level nochmals, 'level' oder 'position' = frei geladen, 'own' = selbst gebaut oder geteilt, 'duel' = Duell oder Tagesrätsel,
                       // 'mix', 'blind', 'few' = eigene Levelreihen, 'race' = Zeitrennen
  spots: null,         // Plätze der Gläser in einem Level aus der Sandbox
  name: '', own: 0,    // Name und Eintrag eines eigenen Levels
  get loose() { return ['position', 'own', 'duel', 'race'].includes(this.free); },
  limit: 0, fog: null,                                    // erlaubte Züge (0 = beliebig viele); Verdecktes im Blindmodus
  get left() { return this.limit ? this.limit - this.hist.length : Infinity; },
  get dead() { return this.left < 1 || !Logic.hasMoves(this.tubes); },
  prize: null,         // Münzen für den letzten Sieg
  engine: false,       // API oder Engine war beteiligt
  par: 0, boss: false, colors: 0, formula: LEVEL_FORMULA, session: 0, stuckAt: '',

  load() {                                                // zurück zum gespeicherten Fortschritt
    const c = Store.data.current;
    this.open(c);
  },
  loadTrack(mode) { this.open(Object.assign({ free: mode }, Store.track(mode).current)); },
  save() {
    if (TRACKS.includes(this.free)) Store.track(this.free).current = this.won ? Store.beginMix(this.level + 1, this.free) : { level: this.level, extra: this.extra, moves: this.hist.map(m => [m.a, m.b]), engine: this.engine, form: Modes.form(this.free) };
    if (!this.free) {
      Store.data.current = this.won
        ? Store.begin(this.level + 1)
        : { level: this.level, formula: this.formula, extra: this.extra, moves: this.hist.map(m => [m.a, m.b]), engine: this.engine };
    }
    Store.data.sound = Sound.on;
    Store.flush();
  },
  open(o) {
    this.level = o.level; this.free = o.free || ''; this.name = o.name || ''; this.own = o.own || 0; this.engine = !!o.engine;
    const made = this.free === 'mix' ? mixLevel(o.level) : TRACKS.includes(this.free) ? Modes.level(this.free, o.level) : o.tubes ? { tubes: Logic.copy(o.tubes), par: o.par || 0, boss: false } : Levels.get(o.level, o.formula);
    this.start = made.tubes; this.par = made.par; this.boss = made.boss; this.formula = formulaOf(o.formula); this.limit = made.limit || 0;
    this.colors = new Set(this.start.flat()).size;        // bestimmt, ob Muster oder Zeichen helfen
    this.spots = o.at ? Spots.read(o.at, this.start.length) : null;
    if (o.extra) this.start.push([]);
    this.extra = !!o.extra || this.free === 'duel' || this.free === 'race' || this.start.length >= Position.MAX_GLASSES;
    this.reset();
    for (const m of o.moves || []) {                      // gespeicherten Stand nachspielen, dabei jeden Zug prüfen
      if (!Array.isArray(m) || !Number.isInteger(m[0]) || !Number.isInteger(m[1]) || !Logic.legal(this.tubes, m[0], m[1])) break;
      const n = Logic.amount(this.tubes, m[0], m[1]), mix = Logic.mixes(this.tubes, m[0], m[1]);
      Logic.move(this.tubes, m[0], m[1], n); this.hist.push({ a: m[0], b: m[1], n, mix }); Modes.look();
    }
    this.won = Logic.won(this.tubes);
    this.build(true);
    this.save(); this.ui();
    Bus.emit('levelStart', { level: this.loose ? null : this.level, position: Position.write(this.tubes) });
    if (this.won) this.onIdle(); else this.checkStuck();
    if (!o.tubes) Levels.supply(Store.data.current.level);
    if (!Lab.introduce()) Special.introduce();
  },
  next() {
    confetti = [];
    if (this.free === 'own') { this.load(); Screens.back(); return; }
    if (TRACKS.includes(this.free)) { this.loadTrack(this.free); return; }
    if (this.free === 'replay' && this.level + 1 < Store.data.current.level) this.open({ level: this.level + 1, free: 'replay' }); else this.load();
  },
  title() { return TRACKS.includes(this.free) ? MODES[this.free].name + ' ' + this.level : ['own', 'duel', 'race'].includes(this.free) ? this.name : this.free === 'position' ? 'Eigene Stellung' : (this.free === 'level' ? 'Freies ' : '') + (this.boss ? 'Boss-Level ' : 'Level ') + this.level; },
  key() { return this.session + '/' + Position.write(this.tubes); },
  calm() { return !pours.length && !this.queue.length; },
  assisted() { if (!this.engine && !this.won) { this.engine = true; this.save(); } },
  reset() {
    this.tubes = Logic.copy(this.start); this.hist = []; this.sel = -1; this.hint = null; this.plan = null; this.won = false; this.queue = []; this.late = [];
    this.session++; this.stuckAt = ''; this.fog = this.free === 'blind' ? [] : null; Modes.look();
    clearTimeout(this.timer);
    $('vWin').classList.remove('on'); $('vStuck').classList.remove('on');
  },
  build(intro) {                                          // Darstellung komplett aus der Logik aufbauen
    const open = pours;
    pours = []; transfers = []; sparks = []; Special.hide();
    for (const p of open) p.onCancel();
    glasses = this.tubes.map(t => newGlass(t));
    Special.sync(); Modes.sync();
    this.corks(); Lab.sync(); if (this.free === 'duel') Duel.sync();
    layout(true);
    if (intro && !Prefs.calm) glasses.forEach((g, i) => { g.alpha = 0; g.delay = i * .025; g.by = g.y = g.oy = g.hy - 34; });
  },
  corks() { if (this.tubes.mix) glasses.forEach((g, i) => { const on = Logic.closed(this.tubes, i); if (!g.role && !on) { g.cork = 0; g.corkY = -46; } }); },
  ui() {
    Lab.sync(); Wallet.show();
    $('tLevel').textContent = this.title();
    $('bNext').textContent = this.free === 'own' ? 'Fertig' : ['level', 'position'].includes(this.free) ? 'Zurück zu Level ' + Store.data.current.level : 'Nächstes Level';
    $('tLevel').classList.toggle('boss', this.boss);
    document.body.dataset.boss = String(this.boss);
    $('bEngine').hidden = !Runner.cur;
    $('tEngine').textContent = Runner.cur ? Runner.cur.name : '';
    const duel = this.free === 'duel';
    $('tMoves').classList.toggle('low', this.limit > 0 && this.left <= 2 && !this.won);
    if (this.free === 'race') Race.line(); else $('tMoves').textContent = duel && Duel.on ? Duel.line() : this.limit ? (this.left === 1 ? 'Noch 1 Zug' : 'Noch ' + this.left + ' Züge') : 'Züge: ' + this.hist.length;
    const p = this.par, m = this.hist.length, top = Math.ceil(p * 1.05), two = Math.ceil(p * 1.35), live = $('tStars').hidden = !p || duel || this.free === 'race' || this.limit > 0; if (!live) Stars.row($('tStars'), [m <= two ? 1 : .4, m <= top ? 1 : m <= two ? (two - m + 1) / (two - top + 1) : 0, m <= top ? Math.max(.22, (top - m + 1) / (top + 1)) : 0]);
    $('bUndo').disabled = !this.hist.length || this.won;
    $('bRestart').disabled = this.won || duel;
    $('bHint').disabled = this.won || duel || this.free === 'race';
    $('bExtra').disabled = this.extra || this.won;
    const q = this.queue.map(e => e.name);
    for (const [id, name] of [['bUndo', 'undo'], ['bRestart', 'restart'], ['bHint', 'hint'], ['bExtra', 'extra']]) $(id).classList.toggle('waiting', q.includes(name) || (name === 'hint' && this.thinking));
    $('bSound').innerHTML = Sound.on ? ICON_ON : ICON_OFF;
    $('bSound').setAttribute('aria-label', Sound.on ? 'Ton ausschalten' : 'Ton einschalten');
  },

  tap(i) {
    if (this.won || this.queue.length || !glasses[i] || Duel.waiting || this.free === 'race' && !Race.on) return;
    if (Runner.cur) { toast('„' + Runner.cur.name + '“ spielt gerade. Oben kannst du stoppen.'); return; }
    if (this.left < 1) { Sound.bad(); toast('Keine Züge mehr übrig.'); return; }
    this.hint = null;
    finishTransfers();
    const g = glasses[i];
    if (g.role || this.late.length) { if (this.late.length < 8) this.late.push(i); return; }      // das Glas gießt noch: Der Tipp wird gemerkt und gilt, sobald es frei ist
    if (this.sel < 0) {
      const say = Special.why(this.tubes, i);
      if (say) { g.wig = .5; Sound.bad(); toast(say); return; }
      if (!this.tubes[i].length || Logic.closed(this.tubes, i)) { g.wig = .5; Sound.drop(); return; }
      this.sel = i; setLift(g, 18); Sound.pick(); return;
    }
    const a = this.sel, A = glasses[a];
    this.sel = -1;
    if (a === i) { setLift(A, 0); Sound.drop(); return; }
    const n = Logic.amount(this.tubes, a, i);
    if (!n) {
      const say = Special.why(this.tubes, a, i) || Lab.why(this.tubes, a, i);
      A.lift = 0; A.wig = .5; Sound.bad(); if (say) toast(say);
      return;
    }
    this.pour(a, i, n);
  },
  pour(a, b, n, by, settled) {
    const c = this.tubes[a][this.tubes[a].length - 1];
    if (this.plan) { const m = this.plan[0]; if (m && m.a === a && m.b === b) this.plan.shift(); else this.plan = null; }
    const mix = Logic.mixes(this.tubes, a, b);
    Logic.move(this.tubes, a, b, n);
    this.hist.push({ a, b, n, mix }); Duel.log(a, b);
    this.won = Logic.won(this.tubes); this.prize = null;
    if (this.won && (['', 'replay'].includes(this.free) || TRACKS.includes(this.free))) this.prize = Store.result(this.level, this.hist.length, this.par, this.engine, TRACKS.includes(this.free) ? this.free : '');
    if (this.won && this.own && !this.engine && !this.extra) Mine.solved(this.own, Position.write(this.start), this.hist.length);
    this.save(); this.ui();
    const info = { from: a, to: b, amount: n, color: c, by: by || 'player' };
    startPour(a, b, c, n, p => {
      // Beide Darstellungen haben jetzt genau n Einheiten bewegt; nur Rundungsreste (< 1e-6) verschwinden hier.
      p.A.layers = layersOf(this.tubes[a]); p.B.layers = layersOf(this.tubes[b]);
      const now = this.tubes[b][0];
      if (Logic.closed(this.tubes, b)) { this.celebrate(p.B, now); Bus.emit('tubeDone', { tube: b, color: now }); }
      this.corks();
      Special.sync(true); Modes.sync();
    }, () => { Bus.emit('pourEnd', info); if (settled) settled(true); });
    pours[pours.length - 1].mix = mix;
    pours[pours.length - 1].onCancel = () => { if (settled) settled(false); };
    Bus.emit('move', info);
  },
  spin(i, by, settled) {                                  // Zentrifuge: dreht den Inhalt eines Glases um
    this.whenIdle('spin', () => {
      const ok = !this.won && !Duel.waiting && Logic.canSpin(this.tubes, i);
      if (ok) {
        this.drop(); finishTransfers();
        if (this.plan) { const m = this.plan[0]; if (m && m.a === i && m.b === i) this.plan.shift(); else this.plan = null; }
        this.whirl(i);
        this.hist.push({ a: i, b: i, n: 0 }); Duel.log(i, i); this.save();
        const info = { from: i, to: i, amount: 0, color: null, by: by || 'player' };
        Bus.emit('move', info); Bus.emit('pourEnd', info);
      }
      if (settled) settled(ok);
      this.checkStuck();
    });
  },
  whirl(i) {
    const g = glasses[i];
    Logic.move(this.tubes, i, i, 0);
    const layers = layersOf(this.tubes[i]);
    transfers.push({ spin: g, t: .7, done() { g.layers = layers; } });
    g.wig = .5; Special.sync(); Sound.tone(300, 900, .5, .12);
  },
  celebrate(g, c) {
    Flows.pour(g.hx * view.s, c);
    g.cork = 1; g.corkY = -46; g.corkV = 0;
    Sound.cling();
    for (let i = 0; i < 26 && Prefs.effects; i++) {
      const w = rand(-2.7, -.45), v = rand(70, 240);
      sparks.push({ g, x: rand(-14, 14), y: rand(-8, 4), vx: Math.cos(w) * v, vy: Math.sin(w) * v, r: rand(1.4, 3.4), t: 0, life: rand(.5, 1.05), col: i % 3 ? LIGHT[c] : '#fff3c4' });
    }
  },
  onIdle() {                                              // alle Gießvorgänge sind abgeschlossen
    if (this.won) {
      this.queue = [];
      Bus.emit('win', { level: this.loose ? null : this.level, moves: this.hist.length, engine: this.engine });
      if (this.free === 'race') { Race.solved(); return; }
      if (!this.won || pours.length) return;              // ein Empfänger hat schon weitergeschaltet
      this.timer = setTimeout(() => {
        if (Screens.now !== 'game') return;
        if (this.free === 'duel') { $('vPause').classList.remove('on'); Duel.finish(); return; }
        const n = this.hist.length, st = this.par ? Store.stars(n, this.par) : 0;
        Stars.big($('wStars'), st);
        $('vPause').classList.remove('on');
        $('wText').textContent = this.title() + ' in ' + n + (n === 1 ? ' Zug' : ' Zügen') + (this.engine ? ' mit Engine' : '') + ' gelöst.' + (st && st < 3 ? ' 3 Sterne gibt es bis ' + Math.ceil(this.par * 1.05) + ' Züge.' : '');
        const p = this.prize; $('wCoins').hidden = !p;
        if (p) { $('wCoins').textContent = p.coins ? '+' + coinText(p.coins) : ''; $('wWhy').textContent = p.why; } else $('wWhy').textContent = '';
        $('vWin').classList.add('on'); $('bNext').focus({ preventScroll: true });
        Sound.win(); burstConfetti();
        Flows.boost = 5;                                  // zum Sieg läuft die Farbe des Levels herunter
        [...new Set(this.start.flat())].forEach((c, i, all) => Flows.pour((i + .5) / all.length * view.cw, c));
      }, 650);
      return;
    }
    const q = this.queue; this.queue = [];
    for (const e of q) e.fn();
    this.ui(); this.checkStuck(); Bus.poke();
  },
  checkStuck() {
    if (this.won || pours.length || !this.dead || this.free === 'race' && !Race.on) return;
    const spent = this.left < 1;
    $('sTitle').textContent = spent ? 'Keine Züge mehr übrig' : 'Kein Zug mehr möglich';
    $('sText').textContent = spent ? 'Mehr als ' + this.limit + ' Züge sind hier nicht erlaubt. Nimm Züge zurück oder beginne das Level von vorn.' : 'Nimm Züge zurück oder beginne das Level von vorn.';
    $('bStuckGive').style.display = this.free === 'race' ? 'none' : '';
    $('bStuckExtra').style.display = this.extra || spent ? 'none' : ''; $('bStuckRestart').style.display = this.free === 'duel' ? 'none' : '';
    $('bStuckUndo').style.display = this.hist.length && (this.free !== 'duel' || Duel.undos) ? '' : 'none';
    if (Screens.now === 'game') $('vStuck').classList.add('on');
    if (this.stuckAt !== this.key()) { this.stuckAt = this.key(); Bus.emit('stuck', { position: Position.write(this.tubes), moves: this.hist.length }); }
  },
  catchUp() { while (this.late.length && !glasses[this.late[0]].role) { const [i, ...rest] = this.late; this.late = []; this.tap(i); this.late.push(...rest); if (this.won) this.late = []; } },
  whenIdle(name, fn) {
    this.late = [];
    if (!pours.length) { fn(); this.ui(); Bus.poke(); return; }
    if (this.won) return;
    if (name === 'restart') this.queue = [];
    else if (name !== 'undo' && this.queue.some(e => e.name === name)) return;
    else if (this.queue.length >= this.hist.length + 2) return;
    this.drop();
    this.queue.push({ name, fn }); this.ui();
  },
  drop() { if (this.sel >= 0) { setLift(glasses[this.sel], 0); this.sel = -1; } this.hint = null; },

  undo() {
    this.whenIdle('undo', () => {
      if (!this.hist.length || !Wallet.has('undo')) return;
      const m = this.hist.pop(); Wallet.use('undo'); Duel.log(-1, -1);
      this.drop(); finishTransfers(); this.plan = null; $('vStuck').classList.remove('on');
      if (m.a === m.b) { this.whirl(m.a); this.stuckAt = ''; this.save(); return; }
      if (m.mix) {                                        // Gemischtes trennt sich wieder
        Logic.back(this.tubes, m);
        for (const i of [m.a, m.b]) { const g = glasses[i]; g.layers = layersOf(this.tubes[i]); g.wig = .4; g.phiV += rand(-3, 3); g.cork = 0; g.corkY = -46; }
        Sound.drop(); this.stuckAt = ''; this.save(); return;
      }
      const c = this.tubes[m.b][this.tubes[m.b].length - 1], from = glasses[m.b], to = glasses[m.a];
      Logic.back(this.tubes, m); Special.sync();
      from.cork = 0; from.corkY = -46;
      from.phiV += rand(-2.500, 2.500); to.phiV += rand(-2.500, 2.500);
      // Ziel der Animation festhalten, falls sie vorzeitig beendet wird
      const lf = layersOf(this.tubes[m.b]), lt = layersOf(this.tubes[m.a]);
      transfers.push({ from, to, c, left: m.n, done() { from.layers = lf; to.layers = lt; } });
      Sound.drop(); this.stuckAt = ''; this.save();
    });
  },
  restart() { this.whenIdle('restart', () => { if (!Wallet.has('restart')) return; if (this.hist.length) Wallet.use('restart'); this.reset(); this.build(true); this.save(); Sound.drop(); Bus.emit('levelStart', { level: this.loose ? null : this.level, position: Position.write(this.tubes) }); }); },
  addGlass() {
    if (this.extra) return;
    this.whenIdle('extra', () => {
      if (this.extra || !Wallet.has('extra')) return;
      Wallet.use('extra'); this.drop(); finishTransfers();
      this.extra = true; this.plan = null; this.start.push([]); this.tubes.push([]);
      const g = newGlass([]); glasses.push(g); Special.sync(); Modes.sync();
      const s = view.s; layout(false);
      if (Math.abs(s - view.s) > 1e-6) for (const q of glasses) { q.bx *= s / view.s; q.by *= s / view.s; q.fresh = 3; }
      g.bx = g.x = g.ox = g.hx; g.by = g.y = g.oy = g.hy - 34; g.alpha = 0;
      $('vStuck').classList.remove('on'); Sound.pick(); this.save();
    });
  },
  tip() {
    if (this.hint) return;                                 // der Tipp ist noch zu sehen
    this.whenIdle('hint', () => {
      this.drop(); finishTransfers();
      if (this.plan && this.plan.length) { this.showTip(); return; }
      if (this.thinking) return;
      const key = this.key();
      this.thinking = true;
      (this.limit ? Modes.tip(this.tubes, this.left) : Solver.solve(this.tubes, 60000, true)).then(r => {
        this.thinking = false; this.ui();
        if (this.key() !== key || !this.calm()) return;   // inzwischen weitergespielt
        if (!r.ok) { toast(r.over ? 'Kein Tipp gefunden. Nimm am besten ein paar Züge zurück.' : this.limit ? 'Mit den übrigen Zügen geht es von hier aus nicht mehr. Nimm Züge zurück.' : 'Von hier aus ist das Level nicht mehr lösbar. Nimm Züge zurück.'); return; }
        this.plan = r.path; this.showTip();
      });
    });
  },
  showTip() {
    if (!this.plan.length || !Wallet.has('hint')) return;
    Wallet.use('hint'); this.drop();
    this.hint = { a: this.plan[0].a, b: this.plan[0].b };
    Sound.pick();
    if (this.hint.a === this.hint.b) toast('Tippe auf den Drehpfeil an diesem Glas.');
  },
  thinking: false,
  giveUp() {                                              // kostenlos: Level beginnt beim nächsten Mal von vorn
    if (this.free === 'duel') { Duel.stop(); this.load(); Screens.back(); return; }
    if (this.free === 'race') { Race.finish(); return; }
    if (this.hist.length && !Wallet.free) Wallet.data.streak = 0;
    if (TRACKS.includes(this.free)) { Store.track(this.free).current = Store.beginMix(this.level, this.free); this.load(); Screens.back(); return; }
    if (this.free === 'own') { this.load(); Screens.back(); return; }
    if (!this.free) Store.data.current = Store.begin(this.level);
    this.load(); Overview.open('classic');
  },
  toggleSound() { Sound.on = !Sound.on; if (Sound.on) Sound.unlock(); this.save(); this.ui(); }
};

let toastTimer = 0;
function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200);
}

/* Eingaben */
function glassAt(e) {                                     // nächstes Glas unter dem Zeiger oder -1
  const x = e.clientX / view.s, y = e.clientY / view.s;
  let best = -1, dist = 1e9;
  glasses.forEach((g, i) => {
    const dx = Math.abs(x - g.hx);
    if (dx < 34 && y > g.hy - 30 && y < g.hy + DEPTH + 12 && dx < dist) { dist = dx; best = i; }
  });
  return best;
}
const Brush = {                                           // über die Gläser wischen: die Flüssigkeit schwappt mit
  at: null,
  move(e) {
    const t = performance.now(), h = this.at, i = glassAt(e), g = glasses[i];
    this.at = { x: e.clientX, t };
    if (!h || !g || g.role || Prefs.calm) return;
    const v = (e.clientX - h.x) / Math.max(4, t - h.t);
    if (Math.abs(v) > .15) g.phiV = clamp(g.phiV - clamp(v, -2, 2) * .5, -4, 4);
  }
};
canvas.addEventListener('pointermove', e => { if (Lead.palm(e)) return; if (Screens.now === 'game') Brush.move(e); if (e.pointerType === 'mouse' || e.pointerType === 'pen' && !e.buttons) Special.hover(Screens.now === 'game' && !Screens.timer ? glassAt(e) : -1); });
canvas.addEventListener('pointerleave', () => { Special.hover(-1); Brush.at = null; });
// Zeiger und Finger wirken auf jedem Bildschirm auf Becken, Strahlen und Tasten
window.addEventListener('pointerdown', e => { if (!Lead.take(e)) return; Touch.kind = e.pointerType; Touch.move(e.clientX, e.clientY); Touch.down = true; }, { capture: true, passive: true });
window.addEventListener('pointermove', e => { if (!Lead.follow(e)) return; Touch.kind = e.pointerType; Touch.move(e.clientX, e.clientY); Reach.move(e); Mixer.drag(e.clientX); if (Screens.now === 'menu') { Jelly.drag(e.clientX, e.clientY); Menu.move(e.clientX, e.clientY); } if (Screens.now === 'river') River.move(e); if (Screens.now === 'isle') Isle.move(e); if (Screens.now === 'rig') Rig.move(e); }, { passive: true });
const lift = (e, ev) => { Touch.down = false; Mixer.up(); Jelly.free(); River.up(e); Klecks.up(e); Isle.up(e); Rig.up(e); Menu.lift(ev === 'pointerup' && e.target === canvas ? e.clientX : undefined, e.clientY); if (e.pointerType !== 'mouse') { Touch.lift(); Reach.leave(); Brush.at = null; } };
for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, e => { if (Lead.free(e)) lift(e, ev); });
Lead.drop = () => { lift({ type: 'pointercancel', pointerType: 'touch', palm: true }, 'pointercancel'); for (const f of Yard.fingers.values()) Yard.release(f); Yard.fingers.clear(); Editor.hands.clear(); Editor.letGo(); };
window.addEventListener('pointerout', e => { if (e.pointerType === 'pen' && !e.relatedTarget && !e.buttons) { Touch.lift(); Reach.leave(); Special.hover(-1); } });      // der Pencil schwebt nicht mehr über dem Glas
document.addEventListener('pointerleave', () => { Touch.lift(); Reach.leave(); });
$('bPlay').addEventListener('pointerdown', e => { if (e.button) return; try { $('bPlay').setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } Jelly.moved = false; if (!Prefs.calm && Prefs.effects) { Jelly.press(e.clientX, e.clientY); Sound.pick(); } });
$('bPlay').addEventListener('dragstart', e => e.preventDefault());
for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, () => Special.release());
canvas.addEventListener('pointerdown', e => {
  if (e.button) return;
  e.preventDefault();
  if (Screens.timer || !(Screens.now === 'game' ? !Lead.palm(e) : Lead.is(e))) return;
  if (Screens.now === 'menu') { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } Menu.down(e.clientX, e.clientY); return; }
  if (Screens.now === 'river') { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } River.down(e); return; }
  if (Screens.now === 'isle') { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } Isle.down(e); return; }
  if (Screens.now === 'rig') { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } Rig.down(e); return; }
  if (Screens.now === 'klecks') { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } Klecks.down(e); return; }
  if (Screens.now === 'mixer') { Mixer.down(e.clientX); return; }
  if (Screens.now !== 'game') return;
  Special.hide();
  const x = e.clientX / view.s, y = e.clientY / view.s;
  const spin = glasses.findIndex((g, i) => g.kind === 'Z' && !g.role && Math.hypot(x - g.hx, y - g.hy - DEPTH) < BADGE_R * badgeScale() + 5 && Logic.canSpin(Game.tubes, i));
  if (spin >= 0 && (Game.sel < 0 || Game.sel === spin)) { if (Runner.cur) Game.tap(spin); else Game.spin(spin); return; }
  const best = glassAt(e);
  if (e.pointerType !== 'mouse') Special.hold(best);
  if (best >= 0) Game.tap(best);
  else if (Game.sel >= 0) { Game.drop(); Sound.drop(); }
});
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => { Sound.unlock(); if (!ev.startsWith('pointer')) Tilt.again(); }, { capture: true, passive: true });
$('bUndo').onclick = $('bStuckUndo').onclick = () => { if (Game.hist.length) Wallet.press('undo', () => Game.undo()); };
$('bRestart').onclick = $('bStuckRestart').onclick = () => { if (Game.hist.length) Wallet.press('restart', () => Game.restart()); else Game.restart(); };
$('bExtra').onclick = $('bStuckExtra').onclick = () => { if (!Game.extra) Wallet.press('extra', () => Game.addGlass()); };
$('bStuckGive').onclick = () => Game.giveUp();
$('bHint').onclick = () => Wallet.press('hint', () => Game.tip());
$('bSound').onclick = () => Game.toggleSound();
$('bNext').onclick = () => { if (!Game.won || !$('vWin').classList.contains('on')) return; Game.next(); };
$('bEngine').onclick = () => Runner.stop('stopped');
window.addEventListener('keydown', e => {
  const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase();
  if (Screens.now === 'edit' && e.target !== $('eName') && !Ask.cancel) {
    if (z === 'z' || z === 'y') { e.preventDefault(); if (z === 'y' || e.shiftKey) Editor.redo(); else Editor.undo(); }
    if (e.key === 'Delete' && Editor.sel >= 0) Editor.removeGlass(Editor.sel);
  }
  if (Screens.now === 'mixer' && z === 'z') { e.preventDefault(); Mixer.undo(); }
  if (Screens.now === 'game' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (Game.hist.length && !Game.won && !Ask.cancel) $('bUndo').onclick(); }
});
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (Ask.cancel) Ask.cancel();
  else if ($('vCode').classList.contains('on')) $('vCode').classList.remove('on');
  else if ($('vDuel').classList.contains('on')) $('bDEnd').onclick();
  else if ($('vRace').classList.contains('on')) Race.done();
  else if ($('vRiver').classList.contains('on')) Finish.press('again');
  else if ($('vMap').classList.contains('on')) $('vMap').classList.remove('on');
  else if (Duel.waiting) Duel.quit();
  else if (['vRecipes', 'vDaily', 'vLook', 'vGlass', 'vBook', 'vShelf'].some(id => $(id).classList.contains('on'))) { for (const id of ['vRecipes', 'vDaily', 'vLook', 'vGlass', 'vBook', 'vShelf']) $(id).classList.remove('on'); }
  else if (Screens.now === 'game') { if (!$('vWin').classList.contains('on') && !$('vStuck').classList.contains('on')) Screens.pause(!$('vPause').classList.contains('on')); }
  else Screens.back();
});
const refit = () => {
  if (Pad.typing && window.innerWidth === view.cw && window.innerHeight < view.ch) return;      // nur die Bildschirmtastatur; danach merkt es frame()
  const fine = view.dpr * Pad.z; layout(true); if (Screens.seen === 'menu') Menu.layout(); if (Screens.seen === 'mixer') Mixer.layout(); if (Screens.seen === 'river') River.layout(); if (Screens.seen === 'klecks') Klecks.layout(); if (Screens.seen === 'isle') Isle.layout(); if (Screens.seen === 'rig') { Rig.layout(); Pad.edge($('rgPick')); } if (Screens.seen === 'levels') Overview.show(true); if (Screens.seen === 'look') Look.fit();
  if (fine !== view.dpr * Pad.z) { if (Screens.seen === 'hub') Hub.show(); if (Screens.seen === 'modes') Modes.show(); if (Screens.seen === 'shop') Wallet.show(); if (Screens.seen === 'look') Look.list(); if (Gift.on) Gift.shelf(); }      // andere Größe: Bilder neu zeichnen statt strecken
};
window.addEventListener('resize', refit);

$('bPlay').onclick = e => { if (Jelly.moved && !(e && e.detail === 0)) Jelly.moved = false; else Menu.play(); };      // verschoben ist nicht gedrückt
for (const [id, mode] of [['bClassic', 'classic'], ['gaRiver', 'river'], ['gaKlecks', 'klecks'], ['gaIsle', 'isle'], ['mo-race', 'race'], ['mo-blind', 'blind'], ['mo-few', 'few'], ['bMix', 'mix']]) $(id).onclick = () => Hub.open(mode);      // erst das Menü des Spiels
$('huBack').onclick = () => Screens.back(); $('huStart').onclick = () => Hub.start(); $('huLevels').onclick = () => Hub.levels(); $('huTeach').onclick = () => Hub.teach(); $('huLuck').onclick = () => Hub.luck(); for (const i of [0, 1]) $('huMore' + i).onclick = () => Hub.cur.more[i][3]();
$('bPauseLevels').onclick = $('bWinLevels').onclick = () => Overview.open(Game.free); $('rvLevelsAll').onclick = () => Overview.open('river');
$('bRaAgain').onclick = () => Race.start(Race.calm); $('bRaCalm').onclick = () => Race.more();
$('bRaDone').onclick = () => Race.done();
$('mxJobs').onclick = () => Screens.playTrack('mix');
BASES.forEach((b, k) => { $('mxBase' + k).onclick = () => Mixer.choose(k); });
{
  const run = $('mxRun'), tilt = $('mxTilt'), rest = () => { tilt.value = '0'; if (!Mixer.empty) Mixer.tilt(0); };
  run.addEventListener('pointerdown', e => { if (e.button) return; try { run.setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } Mixer.flow(true); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) run.addEventListener(ev, () => Mixer.flow(false));
  run.addEventListener('contextmenu', e => e.preventDefault());
  run.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); Mixer.flow(true); } }); run.addEventListener('keyup', () => Mixer.flow(false));
  tilt.addEventListener('input', () => { const v = +tilt.value; Mixer.tilt(Math.abs(v) < 5 ? 0 : v / 100); });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) tilt.addEventListener(ev, rest);      // loslassen stellt das Glas wieder auf
}
$('coNext').onclick = () => Coach.next(); $('coSkip').onclick = () => Coach.skip(); $('bTeach').onclick = () => Coach.again();
$('mxPour').onclick = () => Mixer.pour(); $('mxSwap').onclick = () => Mixer.ask(); $('mxUndo').onclick = () => Mixer.undo();
$('gzSize').oninput = () => { Mixer.draft.ml = +$('gzSize').value; $('gzMl').textContent = Mixer.draft.ml + ' ml'; };
$('gzYes').onclick = () => Mixer.take(); $('gzNo').onclick = () => $('vGlass').classList.remove('on');
$('bShop').onclick = () => Screens.go('shop');
$('bShLook').onclick = () => Screens.go('look');
$('bGift').onclick = () => Wallet.openDaily(); $('bDaily').onclick = $('dStage').onclick = () => Gift.press();
$('bLkBuy').onclick = () => Look.buy();
$('bDice').onclick = () => Look.dice();
$('oWild').onclick = () => { Store.data.wild = !Store.data.wild; Store.flush(); Sound.pick(); Look.list(); };
$('lkGlass').onclick = () => Look.tap();
$('bBuild').onclick = () => Screens.go('build');
$('gColors').oninput = () => Craft.set({ colors: $('gColors').value });
$('gGlasses').oninput = () => Craft.set({ glasses: $('gGlasses').value });
$('gSeed').onchange = () => Craft.set({ seed: $('gSeed').value });
$('bSeed').onclick = () => { Craft.dice(); Sound.pick(); };
$('gExtras').onclick = () => { Craft.set({ extras: !Craft.extras }); Sound.pick(); };
[0, 1, 2].forEach(i => { $('gHard' + i).onclick = () => { Craft.set({ hard: i }); Sound.pick(); }; });
$('bMake').onclick = () => Craft.press();
$('bGPlay').onclick = () => { const q = Craft.result; if (q) Mine.play(q.text, q.par, Craft.name()); };
$('bGEdit').onclick = () => { const q = Craft.result; if (q) Editor.open({ id: 0, name: Craft.name(), text: q.text }); };
$('bGSave').onclick = () => { const q = Craft.result; if (q && Mine.add(q.text, q.par, Craft.name())) { Craft.result = null; Craft.note = 'Gespeichert unter „Meine Level“.'; Craft.show(); Mine.show(); Sound.cling(); } };
$('bGShare').onclick = () => { const q = Craft.result; if (q) Share.show(q.text, Craft.name()); };
$('bNew').onclick = () => Editor.open(null);
$('bPaste').onclick = () => Share.ask();
$('eName').onchange = () => { Editor.rename($('eName').value); $('eName').value = Editor.name; };
$('bEUndo').onclick = () => Editor.undo(); $('bERedo').onclick = () => Editor.redo(); $('bEFix').onclick = () => Editor.repair();
$('bECopy').onclick = () => Editor.copyGlass(); $('bEFlip').onclick = () => Editor.flip(); $('bEDrain').onclick = () => Editor.drain(); $('bEKill').onclick = () => { if (Editor.sel >= 0) Editor.removeGlass(Editor.sel); };
$('bEOrder').onclick = () => Editor.order(); $('bEClear').onclick = () => Editor.clear();
$('bEIn').onclick = () => Editor.zoom(1.3); $('bEOut').onclick = () => Editor.zoom(1 / 1.3); $('bEFit').onclick = () => Editor.fit();
$('bEPlay').onclick = () => Editor.play(); $('bEShare').onclick = () => { if (Editor.state === 'yes') Share.show(Editor.text, Editor.name, Editor.at); };
$('eTabB').onclick = () => Editor.pick(0); $('eTabS').onclick = () => Editor.pick('S'); $('eTabX').onclick = () => Editor.pick('X');
for (const k of ['G', 'L', 'F', 'V', 'Z']) $('eTool' + k).onclick = () => Editor.pick(Editor.tool === k ? 0 : k);
$('eBoard').addEventListener('pointerdown', e => { if (e.button || Lead.palm(e)) return; e.preventDefault(); try { $('eBoard').setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } Editor.down(e); });
$('eBoard').addEventListener('pointermove', e => Editor.drag(e));
$('eBoard').addEventListener('pointerup', e => Editor.up(e)); $('eBoard').addEventListener('pointercancel', e => Editor.up(e, true));
$('eBoard').addEventListener('wheel', e => { e.preventDefault(); const p = Editor.at2(e); Editor.zoom(Math.exp(-clamp(e.deltaY, -200, 200) * .0016), p[0], p[1]); }, { passive: false });
window.addEventListener('hashchange', () => Share.arrive());
$('bRecipes').onclick = () => Lab.recipes();
$('bRecipesOk').onclick = () => $('vRecipes').classList.remove('on');
$('bSettings').onclick = $('bPauseSettings').onclick = () => Screens.go('settings');
$('bBack').onclick = () => { if (Duel.on) Duel.quit(); else if (Race.on) Race.quit(); else if (Game.free === 'race') Race.done(); else Screens.back(); };
$('bDuel').onclick = () => Screens.go('duel');
$('bDuDaily').onclick = () => Duel.daily();
$('bDuNew').onclick = () => Duel.fresh();
$('bDuLast').onclick = () => Share.duel(Store.data.duel.last);
$('bDuPaste').onclick = () => Share.ask();
[0, 1, 2].forEach(i => { $('duSize' + i).onclick = () => { Duel.size = i; Sound.pick(); Duel.show(); }; });
for (const m of ['z', 's']) $('duMode-' + m).onclick = () => { Duel.mode = m; Sound.pick(); Duel.show(); };
$('bDSend').onclick = () => Duel.send();
$('bDEnd').onclick = () => { Duel.nick(); Duel.leave(); };
$('bDuBack').onclick = $('bMoBack').onclick = $('mxBack').onclick = $('bShBack').onclick = $('bBdBack').onclick = $('bEdBack').onclick = $('bLkBack').onclick = $('bLvBack').onclick = $('bSetBack').onclick = () => Screens.back();
$('lvList').addEventListener('scroll', () => Overview.draw(), { passive: true });
$('bPause').onclick = () => Screens.pause(true);
$('bResume').onclick = () => Screens.pause(false);
$('bGiveUp').onclick = () => Game.giveUp();
$('bHome').onclick = $('bWinHome').onclick = () => Screens.home();
$('isBack').onclick = () => Screens.back(); $('isBook').onclick = () => { Sound.pick(); Isle.book(); }; $('isWish').onclick = () => Isle.ask(); $('bkDone').onclick = () => $('vBook').classList.remove('on');
for (const k of ['pour', 'seed', 'draw', 'blob', 'wipe']) $('is-' + k).onclick = () => Isle.use(k);
$('gaYard').onclick = () => Screens.go('yard'); $('ydBack').onclick = () => Screens.back(); $('ydPause').onclick = () => { Yard.still = !Yard.still; Sound.pick(); Yard.show(); }; $('ydStep').onclick = () => Yard.once(); $('ydSlow').onclick = () => { Yard.slow = !Yard.slow; Sound.pick(); Yard.show(); };
for (const k of ['hand', 'thing', 'pour', 'hose', 'rub', 'scene', 'cam', 'clear']) $('yd-' + k).onclick = () => Yard.use(k);
{ const s = $('space'), hold = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (x) { /* geht auch ohne */ } }; s.addEventListener('pointerdown', e => { e.preventDefault(); if (Screens.now !== 'yard' || Screens.timer || Lead.palm(e)) return; hold(s, e); Yard.down(e); }); s.addEventListener('pointermove', e => Yard.move(e)); for (const ev of ['pointerup', 'pointercancel']) s.addEventListener(ev, e => Yard.up(e)); s.addEventListener('contextmenu', e => e.preventDefault()); s.addEventListener('wheel', e => { e.preventDefault(); Yard.wheel(e); }, { passive: false });
  const p = $('ydPad'); p.addEventListener('pointerdown', e => { e.preventDefault(); hold(p, e); Yard.pad(e, true); p.held = true; }); p.addEventListener('pointermove', e => { if (p.held) Yard.pad(e, true); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(ev, e => { p.held = false; Yard.pad(e, false); }); window.addEventListener('keydown', e => Yard.key(e, true)); window.addEventListener('keyup', e => Yard.key(e, false)); window.addEventListener('blur', () => Yard.keys.clear()); }
$('gaRig').onclick = () => Screens.go('rig'); $('rgBack').onclick = () => Screens.back(); $('rgPause').onclick = () => Rig.pause(); $('dim2').onclick = () => Dims.to('rig'); $('dim3').onclick = () => Dims.to('yard'); $('rgStep').onclick = () => Rig.once(); $('rgSlow').onclick = () => { Rig.slow = !Rig.slow; Sound.pick(); Rig.show(); };
for (const k of ['pour', 'wall', 'body', 'stir', 'scene', 'view', 'clear']) $('rg-' + k).onclick = () => Rig.use(k);
$('klBack').onclick = () => Screens.back(); $('klTip').onclick = () => Klecks.tip(); $('klPow').onclick = () => Klecks.refill(); $('klFeat').onclick = () => Raum.explain(); $('klShelf').onclick = () => { Sound.pick(); Klecks.shelf(); }; $('kcDone').onclick = () => $('vShelf').classList.remove('on');
$('rvBack').onclick = () => Screens.back(); $('rvUndo').onclick = () => River.undo(); $('rvWipe').onclick = () => River.wipe(); $('rvNext').onclick = () => Finish.press('next'); $('rvAgain').onclick = () => Finish.press('again'); $('rvHome').onclick = () => Screens.back();
$('rvTip').onclick = () => River.tip(); $('rvMap').onclick = () => { Sound.pick(); Atlas.show(River); }; $('rvPrev').onclick = () => Atlas.show(null, Atlas.page - 1); $('rvMore').onclick = () => Atlas.show(null, Atlas.page + 1); $('rvShut').onclick = () => $('vMap').classList.remove('on');
for (const id of Object.keys(Settings.rows)) $(id).onclick = () => Settings.toggle(Settings.rows[id]);
for (const l of Store.LABELS) $('oLabel-' + l).onclick = () => Settings.label(l);
document.addEventListener('pointerdown', e => Paint.splash(e), { passive: true });
$('bExport').onclick = () => Settings.code('export');
$('bImport').onclick = () => Settings.code('import');
$('bWipe').onclick = () => Settings.wipe();
$('bCodeNo').onclick = () => $('vCode').classList.remove('on');

/* Hauptschleife: fester Zeitschritt mit Akkumulator */
let turns = 0, last = 0, acc = 0, lastFrame = 0, lastBack = 0;
function advance(dt) {
  dt = clamp(dt, 0, .1);                                  // nach Tabwechsel wird nichts nachgeholt
  const began = performance.now();
  clock += dt; acc += dt * Api.speed;
  beat(); if (Game.late.length) Game.catchUp();
  let q = 0, fill = 0;
  for (const p of pours) if (p.flow > 0) { q = Math.max(q, p.flow / QMAX); fill = volume(p.B) / CAP; }
  Sound.flow(q, fill);
  Tilt.step(dt); Touch.step(dt); Flows.step(dt); Duel.step(); Race.step(dt); Gift.step(dt);
  render(evenly() ? 1 : acc / DT);
  stepConfetti(dt);
  if (!(Rig.open && Rig.many)) Pace.note(performance.now() - began, dt);      // ein Stresstest soll nicht das ganze Spiel sparsamer machen
}
/* Der Takt: Spiele rechnen in festen Schritten, dazwischen wird überblendet. Wo überall Wasser fließt, bekommt dagegen jedes Bild gleich viele
   und gleich lange Schritte. Sonst stünde auf einem Monitor mit 144 Bildern je Sekunde jedes sechste Bild still, und andere sprängen doppelt so weit. */
function evenly() { return !['game', 'river', 'edit'].includes(Screens.seen); }
function beat() {
  if (!evenly()) { DT = 1 / 120; while (acc >= DT) { physicsStep(); acc -= DT; } return; }
  if (acc < 1 / 200) return; const n = Math.max(1, Math.ceil(acc * 120 - .35)); DT = acc / n; acc = 0; for (let i = 0; i < n; i++) physicsStep();
}
function frame(now) {
  requestAnimationFrame(frame); if (window.devicePixelRatio !== view.raw || (++turns & 15) === 0 && (Math.max(1, window.innerWidth) !== view.cw || Math.max(1, window.innerHeight) !== view.ch)) refit();      // auf einen anderen Monitor gezogen: gleich wieder scharf. Beim Drehen nennt das iPad zuerst noch die alte Größe, darum wird nachgesehen
  lastFrame = performance.now();
  const dt = (now - last) / 1000; last = now;
  advance(dt);
}
document.addEventListener('visibilitychange', () => {
  last = performance.now(); acc = 0;
  if (document.hidden) { Sound.flow(0, 0); if (!stale) { Isle.save(); Klecks.save(); } }      // wer die App wegwischt, verliert nichts auf seiner Insel
});

// Ist das Fenster verdeckt, ruht die Bildschleife. Begonnene Güsse laufen dann ohne Bild weiter,
// damit eine angeschlossene Engine nicht stehen bleibt.
setInterval(() => {
  const now = performance.now(), dt = Math.min(1.2, (now - lastBack) / 1000);
  lastBack = now;
  if (now - lastFrame < 500 || !(pours.length || transfers.length)) return;
  for (let i = Math.round(dt * Api.speed / DT); i > 0 && (pours.length || transfers.length); i--) physicsStep();
}, 250);

// Hat ein anderer Tab gespeichert, gilt dessen Stand, sobald dieser hier wieder benutzt wird.
let stale = false;
function adopt() {
  if (!stale || document.hidden) return;
  stale = false;
  Store.load(); Sound.on = Store.data.sound; Overview.count = 0; Look.apply();
  if (Editor.id && !Mine.find(Editor.id)) Editor.id = 0;
  if (!Game.free) Game.load(); else if (TRACKS.includes(Game.free)) Game.loadTrack(Game.free);
  Screens.show(true);
}
window.addEventListener('storage', e => { if (e.key === Store.KEY) stale = true; });
setInterval(() => { if (!document.hidden && $('bGift').hidden === Wallet.gift()) Wallet.show(); }, 20000);      // bleibt das Spiel über Nacht offen, taucht das neue Geschenk von selbst auf
window.addEventListener('focus', adopt);
document.addEventListener('visibilitychange', adopt);
document.addEventListener('pointerdown', adopt, { capture: true, passive: true });

// Installierbar und offline nutzbar, aber nur von einem Webserver, nicht als geöffnete Datei
if (window.isSecureContext && navigator.serviceWorker && /^https?:$/.test(window.location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { /* geht auch ohne */ });

Store.load(); Tilt.init(); Pad.init();
Levels.load();
Sound.on = Store.data.sound;
Look.apply();
Game.load();
if (Gpu.init()) Pace.test();
Screens.init();
Share.arrive();
requestAnimationFrame(t => { last = t; frame(t); });
if (typeof location === 'object' && location.protocol === 'file:') for (const a of document.querySelectorAll('#moLinks a')) a.href += 'index.html';      // ohne Webserver gibt es keine Startseite je Ordner
