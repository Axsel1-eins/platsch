'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async f => { for (let i = 0; i < 3000 && !f(); i++) await wait(2); assert.ok(f()); };
const web = hash => ({ protocol: 'https:', origin: 'https://spiel.test', pathname: '/', search: '', hash: hash || '' });
// Spielt das laufende Duell mit eigener Uhr: jeder Zug dauert `pace` Millisekunden
async function race(g, pace, detour) {
  const { Duel, Game, solve } = g.T; let clock = 0; Duel.now = () => clock;
  await until(() => Duel.on && !Duel.waiting); if (detour) await detour(() => { clock += pace; });
  const path = solve(Game.tubes, 60000).path;
  for (const m of path) { clock += pace; if (m.a === m.b) Game.spin(m.a); else { Game.tap(m.a); Game.tap(m.b); } await until(() => !g.T.pours.length && !g.T.transfers.length); }
  await until(() => g.el('vDuel').classList.contains('on')); return path.length;
}

test('Protokolle: Packen, Nachspielen und jede Art von Schummeln', () => {
  const g = start(), { Runs, solve, Position } = g.T; g.stop(); const text = '4:0011/1100//';
  const good = solve(Position.read(text), 9999).path.map((m, i) => [m.a, m.b, 10 * (i + 1)]), end = good.length * 10;
  assert.deepEqual(Runs.unpack(Runs.pack(good)), good); assert.deepEqual([Runs.check(text, good).time, Runs.check(text, good).count], [end, good.length]);
  const back = [[0, 2, 5], [-1, -1, 6], ...good]; assert.equal(Runs.check(text, back).count, good.length); assert.deepEqual(Runs.unpack(Runs.pack(back)), back);
  const bad = [[], good.slice(0, -1), [...good, [0, 1, 99]], good.map(m => [m[0], m[1], 0]), [[0, 1, 5], ...good], [[9, 0, 5]], [[-1, -1, 1], ...good], [...good].reverse(), good.map(m => [m[0], m[1], 1.5]), [0, 1, 2, 3].flatMap(i => [[0, 2, i], [-1, -1, i]]).concat(good)];
  bad.forEach((m, i) => assert.throws(() => Runs.check(text, m), undefined, 'Fall ' + i));
  const code = Runs.write({ mode: 'z', text, name: 'A.b_c-d~', runs: [{ name: 'Zoë', moves: good }, { name: 'B', moves: back }] }), d = Runs.read('https://x.test/#' + code); assert.equal(d.name, 'A.b_c-d~'); assert.deepEqual(d.runs.map(r => r.name), ['Zoë', 'B']);
  for (const s of ['', 'duell=', code.slice(0, -3), code.replace('duell=z', 'duell=q'), code.replace('0011', '0101'), code + '-' + Array(8).fill('x_00001').join('-'), 'duell=z.%E0%A4.x.y_00001', 'x'.repeat(30000)]) assert.throws(() => Runs.read(s), undefined, s.slice(0, 40));
});

test('Duell zu dritt über weitergeschickte Links, API gesperrt, 3 Rückgängig, Boni zu', async t => {
  const a = start({ location: web() }), T = a.T; t.after(() => a.stop()); const bag = JSON.stringify(T.Wallet.data.bag), cur = JSON.stringify(T.Store.data.current);
  T.Screens.go('duel'); await T.Duel.fresh(); assert.ok(T.Duel.on);
  for (const f of ['state', 'print', 'legalMoves', 'exportPosition', 'load', 'next']) assert.throws(() => a.WS[f](), e => e.code === 'locked-online', f);
  for (const f of ['solve', 'move', 'autoplay', 'connectEngine']) await assert.rejects(a.WS[f](), e => e.code === 'locked-online', f);
  assert.throws(() => a.WS.attachEngine({ nextMove() {} }), e => e.code === 'locked-online'); assert.throws(() => a.WS.speed(9)); const seen = []; a.WS.on('move', e => seen.push(e));
  T.Game.tap(0); assert.equal(T.Game.sel, -1, 'vor dem Start passiert nichts');
  const n = await race(a, 900, async tick => {
    const free = T.Game.tubes.findIndex(q => !q.length);
    for (let i = 0; i < 3; i++) { tick(); T.Game.tap(0); T.Game.tap(free); await until(() => !T.pours.length); a.el('bUndo').onclick(); await until(() => !T.transfers.length && !T.Game.hist.length); }
    assert.equal(T.Duel.undos, 0); assert.equal(T.Wallet.has('undo'), false); T.Game.tip(); await wait(20); assert.equal(T.Game.hint, null); T.Game.addGlass(); T.Game.restart(); assert.equal(T.Game.tubes.length, 7);
  });
  assert.equal(seen.length, 0); assert.equal(JSON.stringify(T.Wallet.data.bag), bag); a.WS.state();
  a.el('dNick').value = 'Anna_<b>'; a.el('bDSend').onclick(); const one = a.el('cText').value; assert.match(one, /^https:\/\/spiel\.test\/#duell=z\./);
  a.el('bDEnd').onclick(); assert.equal(T.Screens.now, 'duel'); assert.equal(T.Game.free, ''); assert.equal(JSON.stringify(T.Store.data.current), cur);
  const join = async (link, pace) => { const g = start({ location: web(link.slice(link.indexOf('#'))) }); t.after(() => g.stop()); await until(() => g.T.Ask.cancel); assert.match(g.el('aText').textContent, /Annab/); g.el('bAskYes').onclick(); await race(g, pace); return g; };
  const b = await join(one, 700); assert.equal(b.el('uTitle').textContent, 'Gewonnen!'); assert.equal(b.T.Duel.done.runs.length, 2); assert.equal(b.T.Duel.done.runs[0].count, n); b.el('dNick').value = 'Ben'; b.el('bDSend').onclick();
  const c = await join(b.el('cText').value, 1500); assert.equal(c.el('uTitle').textContent, 'Platz 3 von 3'); assert.deepEqual(c.T.Duel.done.runs.map(r => r.name), ['Ben', 'Annab', 'Du']);
  assert.ok(c.T.Store.readCode(c.T.Store.write()).duel.last.startsWith('duell='));
});

test('Tagesrätsel: für alle gleich, Münzen einmal, eigener Rekord als Gegner; Verlassen zählt nicht', async t => {
  const g = start(), h = start(), { Duel, Wallet, Store, Screens, Game } = g.T; t.after(() => { g.stop(); h.stop(); });
  for (const d of ['2030-01-07', '2030-01-12', '2030-01-13']) { const x = await Duel.find(Duel.dailySpec(d)); assert.ok(x); assert.equal(x, await h.T.Duel.find(h.T.Duel.dailySpec(d))); }
  Wallet.today = () => '2030-01-07'; Screens.go('duel'); await Duel.daily(); await race(g, 2000); assert.equal(Wallet.data.coins, 40); const best = Store.data.duel.daily.best; assert.ok(best);
  g.el('bDEnd').onclick(); await Duel.daily(); assert.equal(Duel.cur.runs[0].name, 'Dein Rekord'); await race(g, 5000); assert.equal(Wallet.data.coins, 40); assert.equal(Store.data.duel.daily.best, best, 'langsamer ersetzt den Rekord nicht'); assert.equal(g.el('uTitle').textContent, 'Platz 2 von 2');
  g.el('bDEnd').onclick(); await Duel.daily(); g.el('bBack').onclick(); assert.ok(g.T.Ask.cancel); g.el('bAskYes').onclick(); await wait(5); assert.equal(Duel.on, false); assert.equal(Game.free, ''); assert.equal(Screens.now, 'duel');
  await Duel.daily(); Screens.home(); assert.equal(Duel.on, false); assert.equal(Game.free, ''); g.WS.state();
});
