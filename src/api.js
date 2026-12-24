/* =====================================================================
   ENGINE-API  –  window.WaterSort
   Nach außen gehen nur Kopien. Der Spielstand ändert sich ausschließlich
   über gültige Züge und das Laden von Leveln.
   ===================================================================== */
const sealed = () => Duel.on || Race.on;                    // hier darf niemand auslesen oder vorsagen lassen
const PROTOCOL = 1, MAX_STRIKES = 3;

class WaterSortError extends Error {
  constructor(code, message) { super(message); this.name = 'WaterSortError'; this.code = code; }
}

const Bus = {
  names: ['levelStart', 'move', 'pourEnd', 'tubeDone', 'win', 'stuck'], map: new Map(), waiting: [],
  on(name, fn) {
    if (!this.names.includes(name)) throw new WaterSortError('bad-event', 'Unbekanntes Ereignis. Möglich: ' + this.names.join(', '));
    if (typeof fn !== 'function') throw new WaterSortError('bad-argument', 'Es fehlt eine Funktion.');
    if (!this.map.has(name)) this.map.set(name, new Set());
    this.map.get(name).add(fn);
    return () => this.off(name, fn);
  },
  off(name, fn) { const s = this.map.get(name); return !!s && s.delete(fn); },
  emit(name, data) {
    if (sealed()) { this.poke(); return; }                 // im Duell erfährt niemand die Züge
    for (const fn of [...(this.map.get(name) || [])]) {
      try { fn(Object.assign({}, data)); } catch (e) { console.error('WaterSort: Fehler im Empfänger von "' + name + '"', e); }
    }
    this.poke();
  },
  // intern: warten, bis eine Bedingung gilt; geprüft wird bei jeder Zustandsänderung
  until(cond) { return cond() ? Promise.resolve() : new Promise(done => this.waiting.push({ cond, done })); },
  poke() {
    const ready = this.waiting.filter(w => w.cond());
    if (!ready.length) return;
    this.waiting = this.waiting.filter(w => !ready.includes(w));
    for (const w of ready) w.done();
  }
};

const pause = ms => new Promise(done => setTimeout(done, ms));
function withTimeout(promise, ms) {
  let t;
  return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(new WaterSortError('timeout', 'Keine Antwort innerhalb von ' + ms + ' ms.')), ms); })]).finally(() => clearTimeout(t));
}
function numberIn(value, fallback, min, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new WaterSortError('bad-argument', 'Hier wird eine Zahl erwartet.');
  return clamp(value, min, max);
}

const Api = {
  speed: 1,

  state() {
    const busy = [];
    glasses.forEach((g, i) => { if (g.role) busy.push(i); });
    return {
      level: Game.loose ? null : Game.level, mode: ['replay', ...TRACKS].includes(Game.free) ? Game.free : Game.free ? 'free' : 'campaign', par: Game.par || null, capacity: CAP,
      tubes: Game.tubes.map(t => t.slice()), specials: this.specials(), orders: Game.tubes.mix ? Game.tubes.orders.slice() : null, position: Position.write(Game.tubes),
      moves: Game.hist.length, history: Game.hist.map(m => ({ from: m.a, to: m.b, amount: m.n })),
      movesLeft: Game.limit ? Game.left : null, busy, won: Game.won, stuck: !Game.won && Game.dead, engine: Game.engine
    };
  },
  specials() {                                            // nur Gläser, deren Fähigkeit gerade wirkt oder noch wirken kann
    const out = [], names = { L: 'lock', F: 'filter', V: 'valve', Z: 'spin' };
    Game.tubes.forEach((t, i) => {
      const k = Logic.kind(Game.tubes, i);
      if (k) out.push(Object.assign({ tube: i, type: names[k[0]] }, k[0] === 'L' ? { missing: Logic.missing(Game.tubes, i) } : k[0] === 'F' ? { color: Position.DIGITS.indexOf(k[1]) } : {}));
    });
    return out;
  },
  legalMoves() {
    const out = [];
    if (Game.won || Game.queue.length || Game.left < 1) return out;
    for (let a = 0; a < Game.tubes.length; a++) for (let b = 0; b < Game.tubes.length; b++) {
      const n = glasses[a].role || glasses[b].role ? 0 : Logic.amount(Game.tubes, a, b);
      if (n || a === b && !glasses[a].role && Logic.canSpin(Game.tubes, a)) out.push({ from: a, to: b, amount: n });
    }
    return out;
  },
  why(from, to) {                                         // Grund, warum ein Zug nicht geht, sonst null
    const T = Game.tubes, bad = (c, m) => new WaterSortError(c, m), ok = i => Number.isInteger(i) && i >= 0 && i < T.length;
    if (!ok(from) || !ok(to)) return bad('bad-index', 'Gläser haben die Nummern 0 bis ' + (T.length - 1) + '.');
    if (Game.won) return bad('game-over', 'Das Level ist schon gelöst.');
    if (Game.queue.length || glasses[from].role || glasses[to].role) return bad('busy', 'Ein beteiligtes Glas wird gerade umgegossen.');
    if (Game.left < 1) return bad('no-moves-left', 'Es sind keine Züge mehr übrig.');
    if (Logic.legal(T, from, to)) return null;
    const kf = Logic.kind(T, from), kt = Logic.kind(T, to);
    if (from !== to && (kf[0] === 'L' || kt[0] === 'L')) return bad('locked', Special.why(T, from, to));
    if (from !== to && kf === 'V') return bad('valve', Special.why(T, from));
    if (from === to) return bad('same-tube', 'Quelle und Ziel sind dasselbe Glas.');
    if (!T[from].length) return bad('empty-source', 'Glas ' + from + ' ist leer.');
    if (Logic.closed(T, from)) return bad('tube-done', 'Glas ' + from + ' ist schon fertig.');
    if (T[to].length >= CAP) return bad('target-full', 'Glas ' + to + ' ist voll.');
    if (kt[0] === 'F' && Special.why(T, from, to)) return bad('filter', Special.why(T, from, to));
    return bad('color-mismatch', 'Die obersten Farben von Glas ' + from + ' und ' + to + ' sind verschieden.');
  },
  move(from, to) {
    const err = this.why(from, to);
    if (err) return Promise.reject(err);
    Screens.play1();
    Game.assisted(); Game.drop(); finishTransfers();
    const amount = Logic.amount(Game.tubes, from, to);
    return new Promise((done, fail) => {
      const start = from === to ? then => Game.spin(from, 'api', then) : then => Game.pour(from, to, amount, 'api', then);
      start(ok => ok
        ? done({ from, to, amount, position: Position.write(Game.tubes), won: Game.won })
        : fail(new WaterSortError('cancelled', 'Das Level wurde während des Gießens gewechselt.')));
    });
  },
  async solve(options) {
    const limit = Math.round(numberIn((options || {}).limit, 200000, 1, 1000000)), t = performance.now();
    Game.assisted();
    const r = await (Game.limit ? Modes.tip(Game.tubes, Game.left, limit) : Solver.solve(Game.tubes, limit, !(options || {}).limit));
    return { status: r.status, moves: r.path.map(m => ({ from: m.a, to: m.b, amount: m.n })), nodes: r.nodes, ms: Math.round(performance.now() - t) };
  },
  load(level) {
    if (level === undefined) { Game.load(); Screens.play1(); return this.state(); }
    if (!Number.isInteger(level) || level < 1 || level > LEVEL_MAX) throw new WaterSortError('bad-argument', 'Das Level muss eine ganze Zahl von 1 bis ' + LEVEL_MAX + ' sein.');
    Game.open({ level, free: 'level' });
    Screens.play1();
    return this.state();
  },
  loadPosition(text) {
    let tubes;
    try { tubes = Position.read(text); } catch (e) { throw new WaterSortError('bad-position', e.message); }
    if (Logic.won(tubes)) throw new WaterSortError('bad-position', 'Diese Stellung ist schon gelöst.');
    Game.open({ level: 1, free: 'position', tubes });
    Screens.play1();
    return this.state();
  },
  next() {
    if (!Game.won) throw new WaterSortError('not-won', 'Das Level ist noch nicht gelöst.');
    Game.next();
    return this.state();
  },
  print() {
    const T = Game.tubes, rows = [], css = [];
    for (let y = CAP - 1; y >= 0; y--) {
      let row = '';
      T.forEach(t => { row += ' %c ' + (t[y] === undefined ? '·' : Position.DIGITS[t[y]]) + ' %c'; css.push(t[y] === undefined ? 'color:#888' : 'background:' + COLORS[t[y]] + ';color:' + inkOn(COLORS[t[y]]), ''); });
      rows.push(row);
    }
    rows.push(T.map((t, i) => ' ' + String(i).padStart(2) + ' ').join(''));
    if (T.kinds) rows.push(T.map((t, i) => ' ' + Logic.kind(T, i).padStart(2) + ' ').join(''));
    const used = [...new Set(T.flat())].sort((a, b) => a - b).map(c => Position.DIGITS[c] + ' = ' + COLOR_NAMES[c]).join(', ');
    console.log(Game.title() + ', Züge: ' + Game.hist.length + '\n' + rows.join('\n') + '\n' + used + '\n' + Position.write(T), ...css);
  },
  help() {
    console.log([
      'WaterSort – Engine-API. Gläser zählen ab 0, Schichten von unten nach oben.', '',
      'WaterSort.print()                      Spielfeld in der Konsole zeigen',
      'WaterSort.state()                      Zustand als Objekt',
      'WaterSort.legalMoves()                 jetzt mögliche Züge',
      'await WaterSort.move(0, 3)             von Glas 0 in Glas 3 gießen',
      'await WaterSort.solve({limit: 200000}) Lösung berechnen',
      'WaterSort.autoplay({delay: 200})       Lösung vorspielen',
      'WaterSort.stop()                       Vorspielen oder Engine beenden',
      'WaterSort.speed(5)                     Tempo 1 bis 10',
      'WaterSort.load(12)                     Level frei spielen, load() kehrt zurück',
      'WaterSort.next()                       nach dem Sieg weiter',
      'WaterSort.exportPosition()             Stellung als Text',
      'WaterSort.loadPosition("4:0011/1100//") Stellung laden',
      'WaterSort.on("win", e => console.log(e)) Ereignisse: ' + Bus.names.join(', '),
      'WaterSort.attachEngine({name: "Meine", nextMove(state) { return {from: 0, to: 3}; }})',
      'WaterSort.connectEngine("ws://127.0.0.1:8765")', '',
      'Mit API gelöste Level gelten als „mit Engine gelöst“.'
    ].join('\n'));
  }
};

/* Läuft eine angeschlossene Engine: fragt sie nach Zügen und prüft jeden davon. */
const Runner = {
  cur: null,

  attach(engine, options) {
    const o = options || {};
    if (!engine || typeof engine.nextMove !== 'function') throw new WaterSortError('bad-argument', 'Eine Engine braucht die Funktion nextMove(state).');
    const run = {
      engine, name: String(engine.name || 'Engine').slice(0, 24), strikes: 0, error: null, skip: null,
      timeout: numberIn(o.timeout, 10000, 50, 120000), delay: numberIn(o.delay, 120, 0, 10000)
    };
    this.stop('replaced');
    Screens.play1();
    run.finished = new Promise(done => { run.finish = done; });
    this.cur = run;
    Game.drop(); Game.ui();
    this.loop(run);
    return run;
  },
  stop(reason, detail) {
    const run = this.cur;
    if (!run) return false;
    this.cur = null;
    if (typeof run.engine.close === 'function') { try { run.engine.close(reason); } catch (e) { console.error(e); } }
    run.finish({ reason, won: Game.won, moves: Game.hist.length });
    if (detail) { toast(run.name + ' getrennt: ' + detail); console.warn('WaterSort: ' + run.name + ' getrennt: ' + detail); }
    Game.ui(); Bus.poke();
    return true;
  },
  async loop(run) {
    const on = () => this.cur === run;
    const ready = () => !Game.won && Game.calm() && !Game.dead && Game.key() !== run.skip;
    while (on()) {
      await Bus.until(() => !on() || ready());
      if (on() && run.delay) await pause(run.delay);
      if (!on() || sealed()) return;
      if (!ready()) continue;
      const key = Game.key();
      let ans;
      try {
        Game.assisted();
        ans = await withTimeout(Promise.resolve().then(() => run.engine.nextMove(Api.state(), run.error)), run.timeout);
      } catch (e) {
        if (on()) this.stop('error', e && e.message ? String(e.message).slice(0, 120) : 'Fehler in der Engine');
        return;
      }
      if (!on()) return;
      if (!ready() || Game.key() !== key) continue;       // Stellung hat sich inzwischen geändert
      if (ans === null || ans === undefined) { run.skip = key; toast(run.name + ' hat keinen Zug gefunden.'); continue; }
      const from = ans.from, to = ans.to, bad = Api.why(from, to);
      if (bad) {
        run.error = { code: bad.code, message: bad.message, from, to };
        if (++run.strikes >= MAX_STRIKES) { this.stop('invalid-moves', bad.message); return; }
        continue;
      }
      run.strikes = 0; run.error = null;
      try { await Api.move(from, to); } catch (e) { /* Level gewechselt: mit der neuen Stellung weiter */ }
    }
  }
};

async function autoplay(options) {
  const delay = numberIn((options || {}).delay, 120, 0, 10000);
  let plan = [], expect = '', status = 'stopped';
  const run = Runner.attach({
    name: 'Autoplay',
    async nextMove(state) {
      if (!plan.length || state.position !== expect) {
        const r = await Api.solve();
        if (r.status !== 'solvable') { status = r.status; Runner.stop('done', r.status === 'unsolvable' ? 'Von hier aus nicht mehr lösbar.' : 'Keine Lösung gefunden.'); return null; }
        plan = r.moves;
      }
      const m = plan.shift(), T = Logic.copy(Game.tubes);
      Logic.move(T, m.from, m.to, m.amount); expect = Position.write(T);
      return m;
    }
  }, { delay, timeout: 120000 });
  const off = Bus.on('win', () => { if (Runner.cur === run) { status = 'won'; Runner.stop('won'); } });
  const off2 = Bus.on('levelStart', () => { if (Runner.cur === run) Runner.stop('level-changed'); });
  const end = await run.finished;
  off(); off2();
  return { status, moves: end.moves };
}

/* Externe Engine per WebSocket, nur auf dem eigenen Rechner. */
async function connectEngine(address, options) {
  let u;
  try { u = new URL(address); } catch (e) { throw new WaterSortError('bad-address', 'Beispiel für eine Adresse: ws://127.0.0.1:8765'); }
  if (u.protocol !== 'ws:' || !['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname) || u.username || u.password)
    throw new WaterSortError('bad-address', 'Erlaubt sind nur Programme auf diesem Rechner, z. B. ws://127.0.0.1:8765');
  const timeout = numberIn((options || {}).timeout, 10000, 50, 120000);
  if (!await Ask.open('Engine verbinden?', 'Das Programm unter ' + u.host + ' darf dann den Spielstand lesen und Züge machen.', 'Verbinden', 'Ablehnen')) throw new WaterSortError('denied', 'Die Verbindung wurde abgelehnt.');

  const ws = new WebSocket(u.href);
  let pending = null, id = 0, run = null, open = false;
  const send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const settle = (ok, v) => { const p = pending; pending = null; if (p) (ok ? p.done : p.fail)(v); };
  const engine = {
    name: 'Externe Engine',
    nextMove(state, error) {
      if (error) send(Object.assign({ type: 'error' }, error));
      return new Promise((done, fail) => {
        pending = { done, fail, id: ++id };
        send(Object.assign({ type: 'state', id, legalMoves: Api.legalMoves() }, state));
      });
    },
    close(reason) { settle(true, null); send({ type: 'end', reason }); ws.close(); }
  };
  ws.onmessage = e => {
    if (typeof e.data !== 'string' || e.data.length > 4096) return;
    for (const line of e.data.split('\n')) {
      if (!line.trim()) continue;
      let m;
      try { m = JSON.parse(line); } catch (x) { send({ type: 'error', code: 'bad-json', message: 'Kein gültiges JSON.' }); continue; }
      if (!m || typeof m !== 'object') continue;
      if (m.type === 'hello' && typeof m.name === 'string' && m.name.trim()) {
        engine.name = m.name.trim().slice(0, 24);
        if (run) { run.name = engine.name; Game.ui(); }
      } else if (pending && (m.id === undefined || m.id === pending.id)) {
        if (m.type === 'move') settle(true, { from: m.from, to: m.to });
        else if (m.type === 'resign') settle(true, null);
      }
    }
  };
  await withTimeout(new Promise((done, fail) => {
    ws.onopen = () => { open = true; done(); };
    ws.onerror = ws.onclose = () => { if (!open) fail(new WaterSortError('no-connection', 'Unter ' + u.host + ' antwortet kein Programm.')); };
  }), 8000).catch(e => { ws.onopen = null; ws.close(); throw e; });
  if (sealed()) { ws.close(); fair(); }
  send({ type: 'hello', game: 'water-sort', protocol: PROTOCOL });
  run = Runner.attach(engine, { timeout, delay: (options || {}).delay });
  const off = Bus.on('win', e => send(Object.assign({ type: 'win' }, e)));
  ws.onerror = null;
  ws.onclose = () => { off(); if (Runner.cur === run) Runner.stop('closed', 'Verbindung beendet'); };
  return { name: run.name, address: u.host };
}

// In Duellen und im Zeitrennen sind Auslesen, Lösen und Ziehen gesperrt, für alle gleich.
// Im Blindmodus zeigt die Schnittstelle auch Verdecktes, darum zählt schon das Auslesen als Hilfe.
const peek = () => { fair(); if (Game.fog) Game.assisted(); };
const fair = () => { if (sealed()) throw new WaterSortError('locked-online', 'In Duellen, Tagesrätseln und im Zeitrennen ist die Schnittstelle gesperrt. Danach geht sie wieder.'); };

window.WaterSort = Object.freeze({
  version: 1,
  help: () => Api.help(),
  print: () => { peek(); return Api.print(); },
  state: () => { peek(); return Api.state(); },
  legalMoves: () => { peek(); return Api.legalMoves(); },
  move: async (from, to) => { fair(); return Api.move(from, to); },
  solve: async options => { fair(); return Api.solve(options); },
  load: level => { fair(); return Api.load(level); },
  loadPosition: text => { fair(); return Api.loadPosition(text); },
  exportPosition: () => { peek(); return Position.write(Game.tubes); },
  next: () => { fair(); return Api.next(); },
  autoplay: async options => { fair(); return autoplay(options); },
  attachEngine(engine, options) { fair(); const run = Runner.attach(engine, options); return { name: run.name, finished: run.finished }; },
  connectEngine: async (address, options) => { fair(); return connectEngine(address, options); },
  stop: () => Runner.stop('stopped'),
  speed(x) { if (x !== undefined) fair(); if (x !== undefined) Api.speed = numberIn(x, 1, 1, 10); return Api.speed; },
  on: (name, fn) => Bus.on(name, fn),
  off: (name, fn) => Bus.off(name, fn)
});
