'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start, timed } = require('./harness');
const KEY = 'reagenz-sortierer-v2';
const settle = g => { let n = 0; do { for (let i = 0; i < 6; i++) g.T.advance(1 / 60); assert.ok(++n < 900, 'hängt'); } while (g.T.pours.length || g.T.transfers.length); };
const play = (g, m) => { g.T.Game.tap(m.a); g.T.Game.tap(m.b); settle(g); };
const wait = ms => new Promise(done => setTimeout(done, ms));

test('Kürzeste Lösung: gültig, nie länger als der Solver, gleich lang wie eine vollständige Suche', () => {
  const g = start(), { shortest, solve, mixUp, Logic, Position } = g.T; g.stop();
  const brute = first => {                                // Breitensuche über alle erlaubten Züge
    let rim = [first], n = 0; const seen = new Set([Position.write(first)]);
    while (rim.length) {
      if (rim.some(T => Logic.won(T))) return n;
      const next = [];
      for (const T of rim) for (let a = 0; a < T.length; a++) for (let b = 0; b < T.length; b++) if (a !== b && Logic.legal(T, a, b)) {
        const N = Logic.copy(T); Logic.move(N, a, b, Logic.amount(T, a, b)); const k = N.map(t => t.join()).sort().join('/'); if (!seen.has(k)) { seen.add(k); next.push(N); }
      }
      rim = next; n++;
    }
    return -1;
  };
  for (let seed = 1; seed <= 40; seed++) {
    const T = mixUp({ colors: 3, glasses: seed % 3 ? 5 : 4, seed }, 0); if (!T) continue;
    const r = shortest(T, 1e6), want = brute(T);
    assert.equal(r.ok ? r.path.length : -1, want, Position.write(T)); assert.equal(r.over, false);
  }
  for (let colors = 3; colors <= 8; colors++) for (let seed = 1; seed <= 12; seed++) {
    const T = mixUp({ colors, glasses: colors + 2, seed }, 0), s = T && solve(T, 12000); if (!s || !s.ok) continue;
    const r = shortest(T, 40000), N = Logic.copy(T);
    assert.ok(r.ok && r.path.length <= s.path.length);
    for (const m of r.path) { assert.equal(Logic.amount(N, m.a, m.b), m.n); Logic.move(N, m.a, m.b, m.n); }
    assert.ok(Logic.won(N));
  }
});

test('Level der Modi 1 bis 60: lösbar, Zuggrenze reicht, überall gleich, schnell', () => {
  const g = start(), h = start(), { Modes, Logic, Position, solve, shortest } = g.T; g.stop(); h.stop();
  for (const mode of ['blind', 'few']) for (let L = 1; L <= 60; L++) {
    const [r, ms] = timed(() => Modes.level(mode, L), 1200); assert.ok(ms < 1200, mode + L + ': ' + ms);
    assert.ok(!Logic.won(r.tubes)); assert.equal(Position.write(h.T.Modes.level(mode, L).tubes), Position.write(r.tubes));
    if (mode === 'few') { const s = shortest(r.tubes, 40000); assert.equal(s.path.length, r.par); assert.ok(r.limit >= r.par + (L > 25 && L % 10 === 0 ? 1 : 2) && r.limit <= r.par + 5); } else { assert.equal(r.limit, 0); assert.ok(solve(r.tubes, 12000).ok); }
  }
});

test('Blindmodus: nur Gesehenes ist sichtbar, Wissen bleibt beim Zurücknehmen, Hilfen kosten nichts', t => {
  let g = start(); const { Game, Store, Screens, shownLayers, solve } = g.T; g.stop();
  Screens.go('modes'); Screens.reveal(); g.el('mo-blind').onclick(); Screens.reveal(); g.el('huStart').onclick(); Screens.reveal();
  assert.equal(Game.free + Game.level, 'blind1'); Store.data.wallet.bag.undo = Store.data.wallet.bag.restart = 0;
  const check = () => g.T.glasses.forEach((x, i) => {
    const t = Game.tubes[i], f = Game.fog[i], S = shownLayers(x); let top = t.length; while (top && t[top - 1] === t[t.length - 1]) top--;
    assert.equal(x.fog, f); assert.ok(f <= top, 'oberste Farbe verdeckt');
    assert.equal(!!(S[0] && S[0].hid), f > 0); if (f) { assert.equal(S[0].v, f); assert.equal(S[0].c, -1); }
    assert.ok(S.slice(1).every(l => !l.hid));
  });
  check(); assert.ok(Game.fog.some(f => f > 1));
  const path = solve(Game.tubes, 12000).path;
  play(g, path[0]); check(); const seen = Game.fog.slice();
  assert.equal(g.el('nUndo').hidden, true); g.el('bUndo').onclick(); settle(g); assert.equal(Game.hist.length, 0); assert.deepEqual(Game.fog, seen, 'Gesehenes bleibt bekannt'); check();
  play(g, path[0]); play(g, path[1]);
  const h = start({ storage: { ...g.storage } }); h.stop(); h.T.Screens.playTrack('blind'); assert.deepEqual(h.T.Game.tubes, Game.tubes); assert.deepEqual(h.T.Game.fog, Game.fog, 'nach dem Neuladen');
  assert.equal(h.T.Game.engine, false); h.WS.state(); assert.equal(h.T.Game.engine, true, 'Auslesen zählt als Hilfe');
  for (const m of path.slice(2)) { play(g, m); check(); }
  assert.ok(Game.won); assert.equal(Store.data.modes.blind.max, 2); assert.ok(Store.data.modes.blind.results[1]); assert.equal(Store.data.max, 1, 'normale Level unberührt');
  Game.next(); assert.equal(Game.free + Game.level, 'blind2'); check();
  Game.restart(); assert.equal(Game.hist.length, 0);
});

test('Wenige Züge: Grenze, Fenster am Ende, Neustart kostenlos, Tipp bleibt im Rahmen', async t => {
  const g = start(), { Game, Store, Screens, Logic, Wallet, Modes } = g.T; t.after(() => g.stop());
  Screens.go('modes'); Screens.reveal(); g.el('mo-few').onclick(); Screens.reveal(); g.el('huStart').onclick(); Screens.reveal();
  assert.equal(Game.free, 'few'); const limit = Game.limit; assert.equal(g.el('tMoves').textContent, 'Noch ' + limit + ' Züge');
  const bag = Store.data.wallet.bag, back = () => { for (let a = 0; a < Game.tubes.length; a++) for (let b = 0; b < Game.tubes.length; b++) if (a !== b && !Logic.closed(Game.tubes, a) && Logic.legal(Game.tubes, a, b)) { const N = Logic.copy(Game.tubes); Logic.move(N, a, b, Logic.amount(N, a, b)); if (!Logic.won(N) && Logic.hasMoves(N)) return { a, b }; } return null; };
  while (Game.left > 0) { const m = back(); assert.ok(m); play(g, m); }
  assert.ok(!Game.won && g.el('vStuck').classList.contains('on')); assert.match(g.el('sTitle').textContent, /Keine Züge/); assert.equal(g.el('bStuckExtra').style.display, 'none');
  const m = back(); Game.tap(m.a); assert.equal(Game.sel, -1, 'gesperrt'); await assert.rejects(g.WS.move(m.a, m.b), { code: 'no-moves-left' }); assert.deepEqual(g.WS.legalMoves(), []);
  const undo = bag.undo, again = bag.restart; g.el('bStuckUndo').onclick(); settle(g); assert.equal(Game.left, 1); assert.equal(bag.undo, undo - 1);
  g.el('bStuckRestart').onclick(); settle(g); assert.equal(Game.left, limit); assert.equal(bag.restart, again, 'Neustart kostet nichts');
  bag.hint = 99;
  while (!Game.won) {                                     // nur nach Tipps spielen reicht immer
    Game.hint = null; Game.tip(); for (let i = 0; i < 100 && !Game.hint; i++) await wait(2);
    assert.ok(Game.hint, 'kein Tipp'); play(g, Game.hint);
  }
  assert.ok(Game.hist.length <= limit); assert.equal(Store.data.modes.few.results[1].stars, 3); assert.equal(Store.data.modes.few.max, 2);
  const bad = await Modes.tip(Modes.level('few', 1).tubes, 2); assert.equal(bad.ok || bad.over, false, 'zu wenige Züge werden erkannt');
  g.WS.speed(10); Game.next(); assert.equal((await g.WS.autoplay({ delay: 0 })).status, 'won'); assert.equal(Store.data.modes.few.results[2].engine, true);
  assert.equal(Wallet.has('undo'), true);
});

test('Zeitrennen: Uhr, Pause, neue Sekunden, Sperre, Rekord und Tagesgrenze', async () => {
  const g = start(), { Race, Game, Store, Screens, solve, Prefs } = g.T, at = async s => { for (let i = 0; i < s * 60; i++) g.T.advance(1 / 60); }; g.stop();
  Screens.go('modes'); Screens.reveal(); g.el('mo-race').onclick(); Screens.reveal(); g.el('huStart').onclick(); Screens.reveal();
  assert.ok(Race.on); assert.throws(() => g.WS.state(), { code: 'locked-online' }); await assert.rejects(g.WS.solve(), { code: 'locked-online' });
  assert.ok(g.el('bHint').disabled && g.el('bExtra').disabled); assert.match(g.el('tMoves').textContent, /1:30/);
  await at(3); assert.equal(Race.left, 90, 'steht bis zum ersten Zug'); assert.equal(g.T.Api ? g.T.Api.speed : 1.6, 1.6, 'gießt im Rennen schneller');
  const coins = Store.data.wallet.coins, own = JSON.stringify(Store.data.current); let score = 0;
  for (; score < 2; score++) {
    const path = solve(Game.tubes, 12000).path, first = Game.tubes;
    path.slice(0, -1).forEach(m => play(g, m)); Screens.pause(true); const held = Race.left; await at(2); assert.equal(Race.left, held, 'Pause'); Screens.pause(false); await at(.5); assert.ok(Race.left < held);
    const before = Race.left; play(g, path[path.length - 1]); assert.ok(Race.left > before); assert.equal(Race.score, score + 1); const stand = Race.left; await at(1); assert.equal(Race.left, stand, 'steht nach dem Lösen');
    await wait(760); assert.notEqual(Game.tubes, first); assert.equal(Game.won, false);
  }
  Game.undo(); await at(Race.left + 1);
  assert.equal(Race.on, false); assert.ok(g.el('vRace').classList.contains('on')); assert.equal(g.el('raTitle').textContent, 'Neuer Rekord!');
  assert.equal(Store.data.modes.race.best, 2); assert.equal(Store.data.wallet.coins, coins + 10); assert.equal(JSON.stringify(Store.data.current), own);
  Game.tap(0); assert.equal(Game.sel, -1, 'nach Ablauf gesperrt');
  g.el('bRaAgain').onclick(); assert.ok(Race.on); Race.score = 40; Race.running = true; Screens.back(); Screens.reveal();
  assert.equal(Race.on, false); assert.equal(Game.free, ''); assert.equal(Store.data.modes.race.best, 40, 'Verlassen zählt'); assert.equal(Store.data.wallet.coins, coins + 100, 'höchstens 100 am Tag');
  assert.ok(Prefs); assert.equal(g.WS.state().mode, 'campaign');
});

test('Kaputte Spielstände der Modi werden repariert, der Code nimmt alles mit', () => {
  const g = start({ storage: { [KEY]: JSON.stringify({ v: 2, current: { level: 3 }, modes: { blind: { max: -1, current: { level: 'x', moves: [[1], 5] } }, few: 7, race: { best: 1e9, day: 'heute', coins: -4 } } }) } }), { Store } = g.T; g.stop();
  const m = Store.data.modes; assert.equal(m.blind.current.level, 1); assert.deepEqual(m.blind.current.moves, []); assert.equal(m.few.max, 1); assert.deepEqual(m.race, { best: 9999, day: '', coins: 0 });
  m.few = { current: Store.beginMix(4), max: 4, results: { 1: { moves: 9, stars: 3, engine: false } } }; m.race = { best: 7, day: '2026-01-02', coins: 35 };
  assert.deepEqual(Store.readCode(Store.write()), Store.data);
});
