'use strict';
// Das Spiel „Klecks“: Raster, Energie, zusammenführen, füttern
const test = require('node:test'), assert = require('node:assert');
const { game, plain, put, px, hand, pull, tap, mid } = require('./klecks'), { start } = require('./harness');

test('Ohne Ende: Jeder Wunsch lässt sich aus den offenen Strahlen herstellen, und es geht immer weiter etwas auf', () => {
  const g = game(), { K } = g, { HUES, OPENS, PAIRS, RULES } = g.T, rules = new Set(), kinds = new Set(); let had = 0;
  for (const n of [...Array(400).keys()].map(i => i + 1).concat([999, 5000, 99999, 123456, 1e6])) {
    const m = K.plan(n), on = OPENS.slice(0, n), cells = m.open.filter(Boolean).length; assert.deepEqual(plain(m), plain(K.plan(n))); assert.deepEqual(plain(m.on), plain(on)); assert.equal(m.pipes.length, on.length); for (let i = 1; i < m.pipes.length; i++) assert.ok(m.pipes[i][0] - m.pipes[i - 1][0] > 60);
    assert.ok(cells >= 20 && cells <= 42 && cells >= had, n + ': Felder gehen nur auf'); had = cells; assert.ok(m.slots.length >= 1 && m.slots.length <= 3 && m.say.length > 10); assert.equal(m.rules.length > 0, n > OPENS.length); for (const q of m.rules) rules.add(q); assert.ok(!m.key || m.key !== K.plan(n + 1).key, n + ': nie zweimal derselbe Raum'); assert.ok(m.nests.every(i => m.open[i]) && m.rocks <= 9 && m.frost <= 7);
    const others = []; for (let i = 0; i < 12; i++) { const w = K.wish(n * 3 + i, n, others.slice(-2)); kinds.add(w.c); assert.ok(w.c !== 'bunt' && w.n >= 1 && w.n <= 3 && w.s <= m.low + 5, n + JSON.stringify(w)); assert.ok(HUES[w.c].every(c => on.includes(c) && w.s > K.power(c, n)), n + ': ' + w.c + w.s + ' geht nicht aus ' + on); if (HUES[w.c].length > 1) assert.equal(PAIRS[plain(HUES[w.c]).sort().join('+')], w.c); others.push(w); }
    const q = K.gift(n), was = OPENS.map(c => on.includes(c) ? K.power(c, n) : 0), now = OPENS.map(c => OPENS.slice(0, n + 1).includes(c) ? K.power(c, n + 1) : 0), up = now.map((v, i) => v - was[i]); assert.equal(up.reduce((a, b) => a + b), 1, n + ': genau ein Strahl geht auf oder wird stärker'); assert.equal(OPENS[up.indexOf(1)], q.c); assert.equal(q.fresh, n < 5); assert.ok(K.need(n) >= 2 && K.need(n) <= 10);
  }
  assert.equal(had, 42, 'am Ende ist alles offen'); assert.deepEqual([...rules].sort(), Object.keys(RULES).sort(), 'jede Regel kommt vor'); assert.equal(kinds.size, g.T.KINDS.length, 'jede Farbe wird einmal gewünscht'); assert.ok(K.low(3000) > K.low(300) && K.low(300) > K.low(30));
});

test('Zusammenführen: gleiche werden größer, Grundfarben mischen sich, der Regenbogen passt immer, Ungleiches nie', () => {
  const g = game(1), { K } = g, t = (a, sa, b, sb) => K.both({ hue: a, stage: sa }, { hue: b, stage: sb });
  assert.equal(t('gelb', 1, 'gelb', 1), 'gelb'); assert.equal(t('gelb', 1, 'gelb', 2), ''); assert.equal(t('gelb', 2, 'blau', 2), 'grün'); assert.equal(t('rot', 1, 'weiß', 1), 'rosa'); assert.equal(t('grün', 1, 'rot', 1), ''); assert.equal(t('bunt', 3, 'lila', 3), 'lila'); assert.equal(t('bunt', 1, 'bunt', 1), 'bunt');
  const a = put(g, 16, 'gelb', 1), b = put(g, 25, 'gelb', 1); g.run(1); assert.equal(K.list.length, 2, 'von selbst passiert nichts'); assert.ok(pull(g, a, b)); g.run(.4); assert.equal(K.list.length, 1); const c = K.list[0]; assert.equal(c, b); assert.equal(c.cell, 25, 'er entsteht dort, wo man hinzieht'); assert.equal(c.stage, 2); assert.ok(c.r > 14); assert.equal(K.data.merged, 1); assert.equal(K.data.best.gelb, 2);
  const d = put(g, 15, 'blau', 2); g.run(.3); pull(g, d, c); g.run(.4); assert.deepEqual(K.list.map(b => [b.hue, b.stage, b.cell]), [['grün', 3, 25]]); g.T.render(1);
});

test('Raster: verschieben, tauschen, geschlossene Felder und alles daneben', () => {
  const g = game(1), { K } = g, a = put(g, 16, 'gelb', 1), b = put(g, 25, 'gelb', 3); g.run(.5); assert.ok(pull(g, a, 24)); g.run(1); assert.equal(a.cell, 24); assert.ok(Math.abs(a.x - K.homes[24][0]) < 1.5 && Math.abs(a.y - K.rest(a)[1]) < 1.5, 'steht mitten auf seinem Feld');
  pull(g, a, b); g.run(1); assert.deepEqual([a.cell, b.cell], [25, 24], 'Ungleiche tauschen den Platz'); assert.ok(Math.abs(b.x - K.homes[24][0]) < 1.5);
  assert.equal(K.map.open[0], false); pull(g, a, 0); g.run(1); assert.equal(a.cell, 25, 'ein geschlossenes Feld nimmt nichts an'); assert.ok(Math.abs(a.x - K.homes[25][0]) < 1.5, 'er federt zurück'); pull(g, a, [180, 10]); g.run(1); assert.equal(a.cell, 25);
  const [x, y] = mid(K, 25); hand(g, x, y, true); K.down(px(K, x, y)); assert.equal(K.grip, a); K.up({ type: 'pointercancel' }); assert.equal(K.grip, null); g.run(.5); assert.equal(a.cell, 25); K.notes = []; hand(g, x, y, true); K.down(px(K, x, y)); K.up(px(K, x, y)); assert.equal(K.notes[0].text, 'Gelb 1', 'ein Tipp sagt, was es ist');
  for (const q of [a, b]) assert.ok(K.list.includes(q)); assert.equal(new Set(K.list.map(q => q.cell)).size, K.list.length);
});

test('Energie: Jeder Tipp kostet eine, sie lädt sich mit der Zeit auf, auch wenn das Spiel zu ist, und nie über das Volle', () => {
  const g = game(1, {}, { e: 3 }), { K } = g, { POWER } = g.T, D = K.data, p = K.pipes[0]; K.start(); const n = () => K.list.length; tap(g, p); assert.equal(n(), 1); assert.equal(D.e, 2); const b = K.list[0]; assert.equal(b.loose, false, 'er fliegt noch'); g.run(.6); assert.ok(b.loose && K.map.open[b.cell]); assert.equal(b.hue, 'gelb'); g.T.render(1);
  tap(g, p); g.run(.2); tap(g, p); g.run(.6); assert.equal(D.e, 0); assert.equal(n(), 3); tap(g, p); assert.equal(n(), 3, 'der erste Hub reicht nicht'); assert.match(K.notes[K.notes.length - 1].text, /Von Hand/); g.run(.2); tap(g, p); g.run(.6); assert.deepEqual([n(), D.e], [4, 0], 'von Hand gepumpt, ohne Energie'); assert.equal(new Set(K.list.map(q => q.cell)).size, 4, 'jeder hat sein Feld');
  g.run(POWER.every + .5); assert.equal(D.e, 1); assert.match(g.el('klWait').textContent, /^\+1 in 0:\d\d$/); assert.equal(g.el('klE').textContent, '1'); K.leave(); g.now += 10 * POWER.every * 1000; K.pump(); assert.ok(Math.abs(D.e - 11) <= 1, 'auch bei geschlossenem Spiel: ' + D.e); g.now += 1e9; K.pump(); assert.equal(D.e, POWER.max); assert.equal(g.el('klWait').textContent, 'Voll'); g.now -= 5e9; K.pump(); assert.equal(D.e, POWER.max, 'eine zurückgestellte Uhr schadet nicht'); D.e = 5; K.pump(); g.now += POWER.every * 1000; K.pump(); assert.equal(D.e, 6);
  D.e = 150; K.pump(); g.now += 1e8; K.pump(); assert.equal(D.e, 150, 'Geschenktes bleibt');
});

test('Energie nachkaufen: nur auf Nachfrage und nur, wenn die Münzen reichen; Perlen wirken', async () => {
  const g = game(1, {}, { e: 4 }), { K } = g, { Wallet, Ask, POWER } = g.T; let said = []; Ask.open = async (...q) => { said = q; return g.yes; }; Wallet.data.coins = 10; g.yes = true; await K.refill(); assert.match(said[1], /du hast 10/); assert.equal(said[3], null); assert.deepEqual([K.data.e, Wallet.data.coins], [4, 10]);
  Wallet.data.coins = 130; g.yes = false; await K.refill(); assert.deepEqual([K.data.e, Wallet.data.coins], [4, 130]); g.yes = true; await K.refill(); assert.deepEqual([K.data.e, Wallet.data.coins], [4 + POWER.pack, 130 - POWER.price]);
  const with1 = perls => { const q = game(7, {}, { e: 50, drips: 0, perls }); for (let i = 0; i < 6; i++) { tap(q, q.K.pipes[1]); q.run(.2); } q.run(1); return [q.K.data.e, q.K.list.length]; }; assert.deepEqual([with1({}), with1({ spar: 4 }), with1({ zwei: 3 })], [[44, 8], [46, 8], [44, 9]]); const f = game(7, {}, { e: 1000, perls: { tank: 2 } }); f.K.data.e = 120; f.run(POWER.every + .5); assert.equal(f.K.data.e, 121, 'der große Tank fasst mehr');
});

test('Füttern: Nur der richtige Klecks wird gefressen, der falsche geht zurück auf sein Feld, im Wasser ist er weg', () => {
  const g = game(1), { K } = g; g.run(1); const o = K.guests[0]; assert.ok(o.home && o.wish); const { c, s } = o.wish, wrong = put(g, 25, c, s + 1); g.run(.4); pull(g, wrong, o); assert.ok(o.no > 0, 'schüttelt den Kopf'); g.run(1); assert.ok(K.list.includes(wrong) && wrong.cell === 25 && Math.abs(wrong.y - K.rest(wrong)[1]) < 2, 'wieder auf seinem Feld'); assert.equal(K.data.fed, 0);
  const coins = g.T.Wallet.data.coins, good = put(g, 16, c, s); g.run(.4); pull(g, good, o); g.run(1); assert.equal(K.data.fed, 1); assert.equal(K.data.hearts, 1); assert.ok(g.T.Wallet.data.coins > coins); assert.equal(g.el('klLeft').textContent, 'Noch ein Gast'); assert.ok(!K.list.includes(good)); const tank = K.tank; let n = 0; for (let i = 0; i < tank.n; i++) if (tank.ye[i] > .8 && tank.b[i] < .3) n++; assert.ok(n > 40, 'das Wasser wird bunt: ' + n);
  assert.ok(pull(g, wrong, [K.gap(wrong.x), K.SEA + 30])); g.run(1.5); assert.ok(!K.list.includes(wrong)); assert.equal(K.data.fed, 1); g.run(2); assert.ok(o.home && o.wish && o.wish !== null, 'der nächste Gast ist da');
});

test('Das Feld wartet: Kleckse, Gäste, Herzen und Energie sind nach dem Neuladen noch da, alte Stände ziehen um, Unsinn wird verworfen', () => {
  const storage = {}, g = game(3, { storage }, { e: 41 }), { K } = g; put(g, 16, 'gelb', 2); put(g, 24, 'rot', 1); g.run(1.2); K.guests[1].wish.n = 2; K.guests[1].wish.got = 1; K.data.hearts = 2; K.data.best.lila = 4; const said = K.guests.filter(o => o.home).map(o => plain(o.wish)); tap(g, K.pipes[0]); const cell = K.list[2].cell; g.T.Screens.back(); g.T.Screens.reveal(); assert.equal(K.open, false);
  const h = start({ width: 375, height: 760, storage: plain(g.storage || storage) }), L = h.T.Klecks; h.stop(); L.poster = () => {}; L.clock = () => g.now; h.T.Screens.go('klecks'); h.T.Screens.reveal(); assert.deepEqual(plain(L.list.map(b => [b.cell, b.hue])), [[16, 'gelb'], [24, 'rot'], [cell, 'gelb']], 'auch was gerade noch flog'); assert.deepEqual(L.guests.filter(o => o.home).map(o => plain(o.wish)), said); assert.deepEqual([L.n, L.data.hearts, L.data.best.lila, L.data.e], [3, 2, 4, 40]);
  const C = q => plain(K.clean(q)), E = plain(K.fresh()); assert.deepEqual(C(null), E); assert.deepEqual(C({ max: 9, stars: { 1: 3 } }), E, 'Stände des ganz frühen Spiels'); assert.deepEqual(C({ v: 2, max: 4, stars: { 1: 3, 2: 1, 3: 2 }, run: null }), { ...E, n: 4, fed: 9 }, 'aus der Fassung mit Leveln bleiben die offenen Strahlen');
  const old = C({ v: 3, n: 2, hearts: 1, fed: 5, merged: 9, turn: 6, best: { gelb: 3 }, wishes: [{ c: 'grün', s: 2, n: 1, got: 0, who: 3, vip: false }], board: Array.from({ length: 26 }, (_, i) => ['gelb', 1 + i % 5, 20 + i * 9, 200]) }); assert.equal(old.board.length, 22, 'aus dem freien Feld zieht um, was Platz hat'); assert.ok(old.board.every(q => K.plan(2).open[q[0]]) && new Set(old.board.map(q => q[0])).size === 22); assert.equal(old.board.filter(q => q[2] === 5).length, 5, 'die größten zuerst'); assert.deepEqual([old.e, old.fed, old.hearts], [100, 5, 1]);
  assert.deepEqual(C({ v: 4, n: 2, hearts: 99, fed: -4, e: 5000, at: 'x', best: { gelb: 3, pink: 9, blau: 'x' }, wishes: [{ c: 'rot', s: 2, n: 1 }, { c: 'grün', s: 2, n: 9, got: 7 }, 5], board: [[17, 'gelb', 1], [17, 'blau', 2], ['x', 'pink', 1], 7, [18, 'gelb', 99], [18, 'constructor', 1], [0, 'blau', 3]] }), { ...E, n: 2, hearts: 2, e: 999, best: { gelb: 3 }, wishes: [null, { c: 'grün', s: 2, n: 3, got: 2, who: 0, vip: false, gift: '', big: false }, null], board: [[17, 'gelb', 1], [K.order[0] === 17 ? K.order[1] : K.order[0], 'blau', 2], [K.order.filter(i => i !== 17)[1], 'blau', 3]] });
});

test('Rohr gedrückt halten: Es tropft von selbst weiter, bis man loslässt oder nichts mehr hineinpasst', () => {
  const g = game(1, {}, { e: 60 }), { K } = g, p = K.pipes[0], hold = down => { hand(g, p.x, 30, down); }; K.list = []; hold(true); K.down(px(K, p.x, 30)); assert.equal(K.list.length, 1); g.run(.3); assert.equal(K.list.length, 1, 'ein Tipp bleibt ein Tipp'); g.run(1); const n = K.list.length; assert.ok(n >= 5 && n <= 8, n); hold(false); K.up(px(K, p.x, 30)); g.run(1); assert.equal(K.list.length, n, 'losgelassen ist Schluss');
  hold(true); K.down(px(K, p.x, 30)); g.run(8); assert.equal(K.spare, 0); assert.equal(K.data.e, 60 - K.list.length); assert.ok(K.notes.filter(q => /Kein Platz/.test(q.text)).length <= 1, 'sagt es nur einmal'); assert.ok(!K.flowing); K.data.e = 0; K.list.splice(0, 5); K.up(px(K, p.x, 30)); hold(true); K.down(px(K, p.x, 30)); const m = K.list.length; g.run(1.6); assert.ok(K.list.length > m && K.data.e === 0, 'auch von Hand gepumpt'); hand(g, 180, 300, true); g.run(.1); const q = K.list.length; g.run(1); assert.equal(K.list.length, q, 'weggerutscht zählt nicht');
});

test('Oktopus: streckt die Arme nur nach etwas ganz in seiner Nähe', () => {
  const g = game(1), { K } = g; g.run(1); const o = K.guests[0], b = put(g, 15, o.wish.c, o.wish.s); g.run(.6); let far = 0; hand(g, 60, 120, true); K.grip = b; g.run(1.5, () => { for (const a of o.arms) { assert.equal(a.goal, null, 'greift quer über das Feld'); for (const p of a.pts) far = Math.max(far, Math.hypot(p[0] - o.x, p[1] - o.y)); } }); hand(g, o.x + 20, o.y - 40, true); g.run(.4); assert.ok(o.arms.some(a => a.goal) && o.gape > .5, 'nah dran macht er den Mund auf'); assert.ok(far < o.r * 4, far);
});

test('Tipp, volles Raster, Sammlung und Zeichnen in jeder Größe', () => {
  const g = game(7, {}, { e: 200 }), { K } = g; const p = K.pipes[1]; assert.equal(K.pipes[0].s, 2, 'Gelb ist schon stärker'); const all = K.map.open.filter(Boolean).length; for (let i = 0; i < all + 4; i++) { tap(g, p); g.run(.15); } g.run(.6); assert.equal(K.list.length, all, 'mehr passt nicht'); assert.equal(K.data.e, 200 - all, 'was nicht passt, kostet nichts'); assert.equal(K.spare, 0); K.tip(); assert.ok(K.aim && K.aim.a); g.run(.2); g.T.render(1);
  K.data.best = { gelb: 4, lila: 7 }; g.el('klShelf').onclick(); assert.ok(g.el('vShelf').classList.contains('on')); assert.equal(g.el('kcCount').textContent, '2 von 10 Farben'); assert.equal(g.el('kcList').children.length, 10); const was = K.time; g.run(1); assert.equal(K.time, was, 'solange die Sammlung offen ist, steht das Spiel'); g.el('kcDone').onclick(); g.run(1); assert.ok(K.time > was);
  for (const [w, h] of [[375, 760], [812, 375], [1280, 800], [320, 480]]) { g.window.innerWidth = w; g.window.innerHeight = h; g.T.layout(true); K.layout(); assert.ok(K.k > .3 && K.ox >= 0 && K.oy > 0 && K.oy + K.H * K.k <= h, [w, h, K.k].join()); for (const l of [5, 7, 12, 40]) { Object.assign(K.data, { n: l, board: [], wishes: [] }); K.start(); ['gelb', 'bunt', 'rosa', 'vanille', 'grün', 'blau', 'rot', 'lila'].forEach((c, i) => put(g, K.order[i], c, K.map.low + i)); g.run(.5); g.T.render(1); } }
});

test('Tutorial noch einmal: Ein Probefeld lässt das eigene Feld in Ruhe und führt am Ende dorthin zurück', async () => {
  const g = game(7, {}, { fed: 30, merged: 90, e: 12, board: [[16, 'gelb', 4]] }), { K } = g, { Screens, Hub, Coach, Store } = g.T; Screens.back(); Screens.reveal(); const mine = plain(Store.data.klecks); Hub.open('klecks'); Screens.reveal(); assert.match(g.el('huN0').textContent, /30/); assert.match(g.el('huN2').textContent, /12/);
  g.el('huTeach').onclick(); Screens.reveal(); assert.equal(K.n, 1); assert.deepEqual(plain(K.list.map(b => [b.hue, b.stage])), [['gelb', 1], ['gelb', 1]], 'zwei gleiche warten schon'); assert.equal(g.el('klTitle').textContent, 'Probefeld'); g.run(1); K.save(); assert.deepEqual(plain(Store.data.klecks), mine); K.advance(); assert.equal(K.trial, null); assert.equal(K.n, 7); assert.deepEqual(K.list.map(b => [b.hue, b.stage]), [['gelb', 4]]); g.run(1); g.T.render(1);
  Hub.open('klecks'); g.T.Ask.open = async () => false; await K.wipe(); assert.equal(Store.data.klecks.n, 7); g.T.Ask.open = async () => true; await K.wipe(); assert.deepEqual(plain(Store.data.klecks), plain(K.fresh()));
});
