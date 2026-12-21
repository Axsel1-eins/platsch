'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));
const settle = async g => { while (g.T.pours.length || g.T.transfers.length) await wait(1); };

test('Regeln von Schloss, Filter, Ventil und Zentrifuge', () => {
  const g = start(), { Logic, Position } = g.T; g.stop();
  let T = Position.read('4:0000/L21112/1222/3333/F1/V/Z4444/');
  assert.equal(Logic.missing(T, 1), 0, 'zwei fertige Gläser öffnen das Schloss'); assert.equal(Logic.amount(T, 1, 7), 1);
  T = Position.read('4:0001/L11110/3222//F1/V/Z3233/');
  assert.equal(Logic.missing(T, 1), 1); assert.equal(Logic.amount(T, 1, 7), 0); assert.equal(Logic.amount(T, 0, 1), 0);
  assert.equal(Logic.amount(T, 0, 4), 1); assert.equal(Logic.amount(T, 2, 4), 0, 'Filter');
  assert.equal(Logic.amount(T, 2, 5), 3); Logic.move(T, 2, 5, 3); assert.equal(Logic.amount(T, 5, 3), 0, 'Ventil'); Logic.move(T, 5, 2, 3);
  assert.ok(Logic.legal(T, 6, 6)); const before = Position.write(T); Logic.move(T, 6, 6, 0); assert.deepEqual(T[6], [3, 3, 2, 3]);
  assert.ok(!Logic.legal(T, 6, 6), 'nur einmal'); assert.ok(Position.write(T).includes('Y3323')); Logic.move(T, 6, 6, 0); assert.equal(Position.write(T), before);
});

test('Solver mit Spezialgläsern stimmt mit einer vollständigen Suche überein', () => {
  const g = start(), { Logic, Position, solve } = g.T; g.stop();
  const brute = first => {
    const seen = new Set(), todo = [first];
    while (todo.length) {
      const T = todo.pop(), k = Position.write(T);
      if (seen.has(k)) continue;
      seen.add(k); if (Logic.won(T)) return true;
      for (let a = 0; a < T.length; a++) for (let b = 0; b < T.length; b++) if (Logic.legal(T, a, b)) { const N = Logic.copy(T); Logic.move(N, a, b, Logic.amount(T, a, b)); todo.push(N); }
    }
    return false;
  };
  let seed = 11, yes = 0, no = 0; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  for (let i = 0; i < 500; i++) {
    const colors = 2 + rnd(2), u = []; for (let c = 0; c < colors; c++) u.push(c, c, c, c);
    for (let j = u.length - 1; j; j--) { const k = rnd(j + 1); [u[j], u[k]] = [u[k], u[j]]; }
    const parts = []; for (let c = 0; c < colors; c++) parts.push(['', '', 'L1', 'Z', 'V'][rnd(5)] + u.slice(c * 4, c * 4 + 4).join(''));
    parts.push(['', 'V', 'F' + rnd(colors), 'Z', 'L1'][rnd(5)]); if (rnd(2)) parts.push(['', 'V', 'F0'][rnd(3)]);
    const T = Position.read('4:' + parts.join('/')), r = solve(T, 1e6), want = brute(T);
    assert.equal(r.status, want ? 'solvable' : 'unsolvable', parts.join('/')); if (want) yes++; else no++;
    const N = Logic.copy(T); for (const m of r.path) { assert.ok(Logic.legal(N, m.a, m.b)); Logic.move(N, m.a, m.b, m.n); } if (want) assert.ok(Logic.won(N));
  }
  assert.ok(yes > 80 && no > 80, yes + '/' + no);
});

test('Bedienung: erklären, sperren, umdrehen, rückgängig, speichern', async t => {
  let g = start(); const { Game, Screens, Store, Position, Special } = g.T;
  g.WS.speed(10);
  g.WS.loadPosition('4:0001/L11110/Z2322/3233/V/F0/'); 
  Game.tap(1); assert.match(g.el('toast').textContent, /Schloss braucht noch ein/); assert.equal(Game.sel, -1);
  assert.deepEqual(g.WS.state().specials.map(s => s.type), ['lock', 'spin', 'valve', 'filter']);
  await assert.rejects(g.WS.move(1, 6), { code: 'locked' }); await assert.rejects(g.WS.move(0, 5), { code: 'filter' });
  Game.tap(0); Game.tap(4); await settle(g); await assert.rejects(g.WS.move(4, 6), { code: 'valve' });
  const before = g.WS.exportPosition(); assert.ok(g.WS.legalMoves().some(m => m.from === 2 && m.to === 2 && m.amount === 0));
  Game.spin(2); assert.deepEqual(Game.tubes[2], [2, 2, 3, 2]); await settle(g); assert.equal(g.T.glasses[2].layers.length, 3); assert.equal(g.T.glasses[2].spun, true);
  Game.undo(); await settle(g); assert.equal(g.WS.exportPosition(), before); assert.equal(g.T.glasses[2].spun, false);
  const r = await g.WS.move(2, 2); assert.equal(r.amount, 0); g.WS.stop();
  // Kampagne: Einführung einmal, Umdrehen übersteht das Neuladen
  Store.data.max = 36; Store.data.current = Store.begin(36); Game.load(); Screens.go('game'); Screens.reveal();
  assert.equal(g.el('aTitle').textContent, 'Neu: Zentrifuge'); assert.equal(g.el('bAskNo').hidden, true); g.el('bAskYes').onclick(); await wait(5); assert.ok(!g.el('vAsk').classList.contains('on'));
  const z = Game.start.kinds.indexOf('Z'); Game.spin(z); const pos = g.WS.exportPosition(); assert.ok(pos.includes('Y')); g.stop();
  const h = start({ storage: g.storage }); t.after(() => h.stop());
  assert.equal(h.WS.exportPosition(), pos); assert.deepEqual(h.T.Store.data.known, ['Z']);
  h.T.Game.restart(); assert.ok(h.WS.exportPosition().includes('Z')); assert.ok(Position.read(pos).kinds);
});

test('Schloss öffnet sich im Spiel sichtbar erst nach dem Gießen', async t => {
  const g = start(); t.after(() => g.stop());
  g.WS.loadPosition('4:000/0111/L11222/2//'.replace('/0111', '/0111')); const L = g.T.glasses[2]; assert.equal(L.lock, 1);
  g.WS.speed(10); await g.WS.move(1, 4); await g.WS.move(1, 0); assert.equal(L.lock, 0); assert.ok(g.WS.state().specials.length === 0);
});

test('Autoplay und JavaScript-Engine lösen Level mit allen Spezialgläsern', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  WS.speed(10);
  for (const l of [15, 22, 29, 36, 50, 61, 110]) { WS.load(l); assert.ok(WS.state().specials.length, 'Level ' + l); assert.equal((await WS.autoplay({ delay: 0 })).status, 'won'); }
  const code = fs.readFileSync(path.join(__dirname, '..', 'engines', 'beispiel-engine.js'), 'utf8');
  new Function('window', code)({ WaterSort: { attachEngine: e => WS.attachEngine(e, { delay: 0 }) } });
  for (const l of [15, 22, 29, 36, 41, 50]) { const won = new Promise(done => { const off = WS.on('win', e => { off(); done(e); }); }); WS.load(l); assert.equal((await won).level, l); }
});

test('Vorrat: immer 100 Level voraus, übersteht Neuladen, Kaputtes wird neu berechnet', async t => {
  const fake = T => { const s = T.Solver; s.worker = { postMessage(d) { setImmediate(() => { const j = s.jobs.get(d.id); s.jobs.delete(d.id); j.done(T.packLevel(d.level, d.formula)); }); }, terminate() {} }; };
  let g = start(); fake(g.T); const { Levels } = g.T;
  Levels.supply(3); while (Levels.busy) await wait(20);
  assert.equal(Levels.ready(), 100); assert.deepEqual([Math.min(...Levels.stock.keys()), Math.max(...Levels.stock.keys())], [3, 103]);
  await Levels.supply(4); assert.equal(Levels.ready(), 100); assert.ok(Levels.stock.has(104) && !Levels.stock.has(3)); g.stop();
  const saved = JSON.parse(g.storage[Levels.KEY]); assert.ok(g.storage[Levels.KEY].length < 20000);
  saved.levels[5] = ['4:0101/1010', 3]; saved.levels[6] = ['quatsch', 3]; g.storage[Levels.KEY] = JSON.stringify(saved);
  g = start({ storage: g.storage }); t.after(() => g.stop());
  assert.ok(g.T.Levels.stock.size >= 97);
  for (const l of [5, 6, 7, 36, 104]) assert.deepEqual(g.T.Levels.get(l), (({ tubes, par, boss }) => ({ tubes, par, boss }))(g.T.buildLevel(l, 4)));
  const old = start({ storage: { [Levels.KEY]: JSON.stringify({ formula: 3, levels: { 5: ['4:0011/1100/', 2] } }) } }); old.stop(); assert.equal(old.T.Levels.stock.size, 0);
});

test('Erklärung beim Darüberfahren und langem Drücken passt zum Zustand', async t => {
  const g = start(), { Special, Game } = g.T, info = g.el('info'); t.after(() => g.stop());
  g.WS.loadPosition('4:0001/L11110/Z2322/3233/V/F0//');
  Special.hover(0); await wait(330); assert.ok(!info.classList.contains('on'), 'normales Glas');
  Special.hover(1); await wait(330); assert.ok(info.classList.contains('on')); assert.match(g.el('iText').textContent, /fehlt noch eines/);
  Special.hover(5); assert.ok(!info.classList.contains('on')); await wait(330); assert.match(g.el('iText').textContent, /nur Cyan/);
  Special.hover(-1); Game.tap(2); assert.equal(Game.sel, 2); Special.hold(2); await wait(530); assert.equal(Game.sel, -1); assert.equal(Game.hist.length, 0); assert.ok(info.classList.contains('on'));
  Special.release(); assert.ok(info.classList.contains('on'), 'bleibt nach dem Loslassen lesbar'); Special.hide();
  Special.hold(1); Special.release(); await wait(530); assert.ok(!info.classList.contains('on'), 'kurzes Tippen zeigt nichts');
  Game.spin(2); await settle(g); assert.match(Special.describe(2), /schon benutzt/);
});
