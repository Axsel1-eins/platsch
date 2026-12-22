// Glasformen, Bilder im Shop, Sandbox mit Korrektur
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms)), KEY = 'reagenz-sortierer-v2';

test('Jede Glasform fasst vier Einheiten, lässt sich ganz ausgießen und verliert nichts', async t => {
  const first = start(); first.stop(); const { SHAPES, pickShape, halfAt, bottomY } = first.T;
  assert.equal(Object.keys(SHAPES).join(), first.T.SLOTS.glass.parts.map(p => p[0]).join());
  for (const q of Object.values(SHAPES)) {
    pickShape(q); assert.ok(q.brim > 4.3 && q.brim < 5.6, q.key + ' ' + q.brim); assert.ok(q.tilt < 2.1, q.key); assert.equal(q.wall[0][0], 20); assert.ok(q.wide <= 28);
    for (let y = 0; y <= 168; y += 4) assert.ok(halfAt(y) > 0 && halfAt(y) <= q.wide + 1e-9, q.key + ' ' + y);
    for (let x = 0; x < 6; x++) assert.ok(bottomY(x) > 120 && bottomY(x) <= 170 + 1e-9);
  }
  await Promise.all(Object.keys(SHAPES).map(async key => {
    const g = start({ storage: { [KEY]: JSON.stringify({ v: 2, current: { level: 1 }, own: ['glass.' + key], look: { glass: key } }) } }); t.after(() => g.stop());
    assert.equal(g.T.Look.of('glass'), key); g.WS.loadPosition('4:0011/1100//'); g.WS.speed(4);
    const sum = () => g.T.glasses.reduce((n, x) => n + g.T.volume(x), 0) + g.T.pours.reduce((n, p) => n + p.n - p.left - p.arrived, 0);
    for (const [a, b] of [[0, 2], [1, 3], [0, 3], [1, 2]]) { g.T.Game.tap(a); g.T.Game.tap(b); for (let i = 0; i < 4000 && (g.T.pours.length || g.T.transfers.length); i++) { assert.ok(Math.abs(sum() - 8) < 1e-6, key + ' ' + sum()); await wait(1); } }
    assert.ok(g.T.Game.won, key); assert.ok(Math.abs(sum() - 8) < 1e-6);
  }));
});

test('Frühere Glasmaterialien verschwinden, der Kaufpreis kommt zurück, aber nur einmal', () => {
  const g = start({ storage: { [KEY]: JSON.stringify({ v: 2, current: { level: 3 }, wallet: { coins: 60 }, own: ['glass.neon', 'glass.milch', 'glass.neon', 'rim.gold'], look: { glass: 'neon' } }) } }); g.stop();
  const { Store, Wallet, Look } = g.T; assert.equal(Wallet.data.coins, 860); assert.deepEqual(Store.data.own, ['rim.gold']); assert.equal(Look.of('glass'), 'klar');
  assert.equal(Store.readCode(Store.write()).wallet.coins, 860);
});

test('Shop: Bild zu jedem Teil und jedem Bonus, kaufen mit Nachfrage', async t => {
  const g = start(), { Pics, PARTS, BONUS, Wallet, Store, Look, Ask, Screens } = g.T; t.after(() => g.stop());
  const cv = g.el('probe'), before = Look.of('glass'), shape = g.T.volume;
  for (const id of [...Object.keys(PARTS), ...Object.keys(BONUS).map(k => 'bonus.' + k)]) { Pics.draw(cv, id, 88, 74); assert.ok(cv.width > 0, id); assert.equal(Look.force, null); }
  assert.equal(Look.of('glass'), before); assert.ok(shape);
  Screens.go('shop'); Screens.reveal(); Wallet.data.coins = 299;
  let q = Wallet.want('glass.kelch'); assert.match(g.el('aText').textContent, /fehl/); g.el('bAskYes').onclick(); await q; assert.ok(!Look.owns('glass.kelch')); assert.equal(Wallet.data.coins, 299);
  Wallet.data.coins = 400; q = Wallet.want('glass.kelch'); g.el('bAskNo').onclick(); await q; assert.equal(Wallet.data.coins, 400);
  q = Wallet.want('glass.kelch'); g.el('bAskYes').onclick(); await q; assert.equal(Wallet.data.coins, 100); assert.equal(Look.of('glass'), 'kelch');
  await Wallet.want('glass.klar'); assert.equal(Look.of('glass'), 'klar'); await Wallet.want('glass.kelch'); assert.equal(Wallet.data.coins, 100, 'anlegen kostet nichts');
});

const done = async E => { for (let i = 0; i < 900 && E.state === 'wait'; i++) await wait(10); return E.state; };

test('Sandbox: setzen, ziehen, verdoppeln, löschen, rückgängig und wiederholen', async t => {
  const g = start(), { Editor, Spots, Screens, Store, Game, view } = g.T; t.after(() => g.stop());
  Editor.open(null); Screens.reveal(); await wait(20);
  const n = Editor.tubes.length, px = (x, y) => { const c = Editor.cam; return { clientX: (x - c.x) * c.z + Editor.box.w / 2, clientY: (y - c.y) * c.z + Editor.box.h / 2 + 100, pointerId: 1 }; };
  const click = (x, y) => { Editor.down(px(x, y)); Editor.up(px(x, y)); }, glass = i => [Editor.spots[i][0] * Spots.DX, Editor.spots[i][1] * Spots.DY + 85];
  Editor.color = 2; click(...glass(0)); assert.deepEqual(Editor.tubes[0], [2]);
  click(2 * Spots.DX, 0 * Spots.DY + 85); assert.equal(Editor.tubes.length, n + 1); assert.deepEqual(Editor.tubes[n], [2]); assert.deepEqual(Editor.spots[n], [2, 0]);
  Editor.down(px(...glass(n))); Editor.drag(px(5 * Spots.DX, 9 * Spots.DY + 85)); Editor.up(px(5 * Spots.DX, 9 * Spots.DY + 85)); assert.deepEqual(Editor.spots[n], [5, 9]);
  const other = Editor.spots[0]; Editor.down(px(...glass(n))); Editor.drag(px(other[0] * Spots.DX, other[1] * Spots.DY + 85)); Editor.up(px(0, 0)); assert.deepEqual(Editor.spots[n], [5, 9], 'nicht aufeinander');
  assert.equal(Store.data.mine[0].at, Spots.write(Editor.spots));
  Editor.pick('S'); Editor.tap(n); assert.equal(Editor.sel, n); Editor.copyGlass(); assert.equal(Editor.tubes.length, n + 2); assert.deepEqual(Editor.tubes[n + 1], [2]);
  Editor.undo(); assert.equal(Editor.tubes.length, n + 1); Editor.redo(); assert.equal(Editor.tubes.length, n + 2);
  Editor.pick('X'); Editor.tap(n + 1); assert.equal(Editor.tubes[n + 1].length, 0); Editor.tap(n + 1); assert.equal(Editor.tubes.length, n + 1);
  while (Editor.past.length) Editor.undo(); assert.equal(Editor.tubes.length, n); assert.equal(Editor.text, '4:////'.slice(0, Editor.text.length));
  for (let i = 0; i < 60; i++) Editor.addGlass(); assert.equal(Editor.tubes.length, Editor.MAX); assert.ok(Spots.read(Spots.write(Editor.spots), Editor.MAX), 'kein Glas überlappt');
  assert.equal(Spots.read('0000', 2), null); assert.equal(Spots.read('zz', 1), null);
  Editor.open({ id: 0, name: 'Platz', text: '4:0011/1100//', at: '00400585' }); assert.equal(await done(Editor), 'yes'); Editor.play(); Screens.reveal(); assert.deepEqual(Game.spots, [[0, 0], [4, 0], [0, 5], [8, 5]]);
  g.T.layout(true); const [a, b, c, d] = g.T.glasses; assert.ok(a.hx < b.hx && b.hx < d.hx && a.hx === c.hx && a.hy < c.hy);
  for (const x of g.T.glasses) assert.ok(x.hx > 20 && x.hx < view.w - 20 && x.hy > view.top && x.hy + 170 < view.h);
});

test('Link nimmt die Plätze mit', async t => {
  const g = start(), { Share, Mine, Ask } = g.T; t.after(() => g.stop()); const at = '00400585';
  const code = Share.link('4:0011/1100//', 'Ort', at); assert.equal(Share.read(code).at, at); assert.equal(Share.read(code).name, 'Ort'); assert.equal(Share.read(code.replace(at, '00000585')).at, '');
  const o = Share.open(code); while (!Ask.cancel) await wait(1); g.el('bAskYes').onclick(); await o; assert.equal(Mine.list[0].at, at); assert.equal(Mine.clean(Mine.list)[0].at, at);
});

test('Korrigieren: immer lösbar, ein Schritt zurück, unlösbare und unvollständige Stellungen', async t => {
  const g = start(), { Editor, Position, solve, Logic } = g.T; t.after(() => g.stop());
  const cases = { '4:0/1//': 'unvollständig', '4:0011/1100': 'kein freies Glas', '4:0000/1111//': 'schon gelöst', '4:0011/1100/L1/L1/': 'Schlösser', '4:012/2201/110/F3/': 'Filter', '4:0123/1230/2301/3012': 'voll', '4:01234/': '' };
  for (const [text, why] of Object.entries(cases)) {
    if (!why) continue;
    Editor.open({ id: 0, name: 'x', text }); await done(Editor);
    if (Editor.state === 'yes') continue;
    const old = Editor.text; assert.equal(await Editor.repair(), true, why); assert.equal(Editor.state, 'yes', why); assert.equal(Editor.missing().length, 0);
    const T = Position.read(Editor.text); assert.ok(!Logic.won(T)); assert.ok(solve(T, 200000).ok, why); assert.equal(Editor.spots.length, Editor.tubes.length); assert.match(Editor.status(), /Korrigiert/);
    Editor.undo(); assert.equal(Editor.text, old, why);
  }
  Editor.open({ id: 0, name: 'x', text: '4:00//' }); await done(Editor); const one = await Editor.repair(); assert.equal(Editor.fixing, 0); assert.equal(Editor.state, one ? 'yes' : 'open', 'eine Farbe: lösbar oder ehrlich abgelehnt');
  Editor.open({ id: 0, name: 'x', text: '4:0123/1230/2301/3012' }); await done(Editor); const p = Editor.repair(); assert.ok(Editor.fixing); assert.equal(await Editor.repair(), false); assert.equal(await p, false); assert.equal(Editor.text, '4:0123/1230/2301/3012', 'abgebrochen ändert nichts');
});
