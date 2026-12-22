'use strict';
// Das Spiel „Klecks“: zusammenführen, füttern, Strahlen freischalten
const test = require('node:test'), assert = require('node:assert');
const { game, plain, dry, put, px, hand, pull } = require('./klecks'), { start } = require('./harness');

test('Ohne Ende: Jeder Wunsch lässt sich aus den offenen Strahlen herstellen, und es geht immer weiter etwas auf', () => {
  const g = game(), { K } = g, { HUES, OPENS, PAIRS } = g.T, twists = new Set(), decks = new Set(), kinds = new Set(); let last = '';
  for (const n of [...Array(400).keys()].map(i => i + 1).concat([999, 5000, 99999, 123456, 1e6])) {
    const m = K.plan(n), on = OPENS.slice(0, n); if (n % 50 === 1) assert.deepEqual(plain(m), plain(K.plan(n))); assert.deepEqual(plain(m.on), plain(on)); assert.equal(m.pipes.length, on.length); for (let i = 1; i < m.pipes.length; i++) assert.ok(m.pipes[i][0] - m.pipes[i - 1][0] > 60);
    assert.ok(m.slots.length >= 1 && m.slots.length <= 3 && m.every > .25 && m.ys.every(y => y > 235 && y <= K.FLOOR + .01), n + ' Steg'); m.twist.forEach(t => twists.add(t)); decks.add(m.ys.map(Math.round).join()); assert.ok(m.say.length > 10);
    const others = []; for (let i = 0; i < 12; i++) { const w = K.wish(n * 3 + i, n, others.slice(-2)); kinds.add(w.c); assert.ok(w.c !== 'bunt' && w.n >= 1 && w.n <= 3 && w.s <= m.low + 5, n + JSON.stringify(w)); assert.ok(HUES[w.c].every(c => on.includes(c) && w.s > K.power(c, n)), n + ': ' + w.c + w.s + ' geht nicht aus ' + on); if (HUES[w.c].length > 1) assert.equal(PAIRS[plain(HUES[w.c]).sort().join('+')], w.c); others.push(w); }
    const q = K.gift(n), was = OPENS.map(c => on.includes(c) ? K.power(c, n) : 0), now = OPENS.map(c => OPENS.slice(0, n + 1).includes(c) ? K.power(c, n + 1) : 0), up = now.map((v, i) => v - was[i]); assert.equal(up.reduce((a, b) => a + b), 1, n + ': genau ein Strahl geht auf oder wird stärker'); assert.equal(OPENS[up.indexOf(1)], q.c); assert.equal(q.fresh, n < 5); assert.ok(K.need(n) >= 2 && K.need(n) <= 14);
    const me = JSON.stringify([m.ys, m.twist, m.pipes.length]); if (n > 2) assert.notEqual(me, last, n + ' gleicht dem davor'); last = me;
  }
  assert.equal(twists.size, 6); assert.equal(kinds.size, g.T.KINDS.length, 'jede Farbe wird einmal gewünscht'); assert.ok(decks.size > 330, decks.size + ' Stege'); assert.ok(K.low(3000) > K.low(300) && K.low(300) > K.low(30));
});

test('Zusammenführen: gleiche werden größer, Grundfarben mischen sich, der Regenbogen passt immer, Ungleiches nie', () => {
  const g = game(1), { K } = g; dry(g); const t = (a, sa, b, sb) => K.both({ hue: a, stage: sa }, { hue: b, stage: sb });
  assert.equal(t('gelb', 1, 'gelb', 1), 'gelb'); assert.equal(t('gelb', 1, 'gelb', 2), ''); assert.equal(t('gelb', 2, 'blau', 2), 'grün'); assert.equal(t('rot', 1, 'weiß', 1), 'rosa'); assert.equal(t('grün', 1, 'rot', 1), ''); assert.equal(t('bunt', 3, 'lila', 3), 'lila'); assert.equal(t('bunt', 1, 'bunt', 1), 'bunt');
  const a = put(g, 90, 250, 'gelb', 1), b = put(g, 260, 250, 'gelb', 1); g.run(1); assert.equal(K.list.length, 2); assert.ok(pull(g, a, 260, 295)); g.run(.4); assert.equal(K.list.length, 1); const c = K.list[0]; assert.equal(c.stage, 2); assert.ok(c.r > 17); assert.equal(K.data.merged, 1); assert.equal(K.data.best.gelb, 2);
  const d = put(g, 90, 250, 'blau', 2); g.run(.8); pull(g, d, c.x, c.y); g.run(.4); assert.deepEqual(K.list.map(b => [b.hue, b.stage]), [['grün', 3]]); g.T.render(1);
  const e = put(g, 80, 250, 'grün', 3), f = put(g, 80, 200, 'grün', 4); g.run(1.2); assert.equal(K.list.length, 3); pull(g, e, K.list[0].x, K.list[0].y); g.run(1.5); assert.ok(K.list.length <= 2, 'Kette möglich: ' + K.list.map(b => b.stage));
});

test('Füttern: Nur der richtige Klecks wird gefressen, der falsche fliegt zurück, im Wasser ist er weg', () => {
  const g = game(1), { K } = g; dry(g); g.run(1); const o = K.guests[0]; assert.ok(o.home && o.wish); const { c, s } = o.wish, wrong = put(g, 300, 250, c, s + 1); g.run(.8); pull(g, wrong, o.x, o.y - 10); assert.ok(o.no > 0, 'schüttelt den Kopf'); g.run(2); assert.ok(K.list.includes(wrong) && wrong.y < K.floor(wrong.x), 'wieder oben: ' + wrong.y); assert.equal(K.data.fed, 0);
  const coins = g.T.Wallet.data.coins, good = put(g, 60, 250, c, s); g.run(.8); pull(g, good, o.x, o.y - 10); g.run(1); assert.equal(K.data.fed, 1); assert.equal(K.data.hearts, 1); assert.ok(g.T.Wallet.data.coins > coins); assert.equal(g.el('klFed').textContent, '1 Gast satt'); assert.equal(g.el('klLeft').textContent, 'Noch ein Gast'); assert.ok(!K.list.includes(good)); const tank = K.tank; let n = 0; for (let i = 0; i < tank.n; i++) if (tank.ye[i] > .8 && tank.b[i] < .3) n++; assert.ok(n > 40, 'das Wasser wird bunt: ' + n);
  assert.ok(pull(g, wrong, K.gap(wrong.x), K.SEA + 30)); g.run(1.5); assert.ok(!K.list.includes(wrong)); assert.equal(K.data.fed, 1); g.run(2); assert.ok(o.home && o.wish && o.wish !== null, 'der nächste Gast ist da');
});

test('Das Feld wartet: Kleckse, Gäste und Herzen sind nach dem Neuladen noch da, Unsinn wird verworfen', () => {
  const storage = {}, g = game(3, { storage }), { K } = g; dry(g); put(g, 100, 250, 'gelb', 2); put(g, 200, 250, 'rot', 1); g.run(1.2); K.guests[1].wish.n = 2; K.guests[1].wish.got = 1; K.data.hearts = 2; K.data.best.lila = 4; const said = K.guests.filter(o => o.home).map(o => plain(o.wish)); g.T.Screens.back(); g.T.Screens.reveal(); assert.equal(K.open, false);
  const h = start({ width: 375, height: 760, storage: JSON.parse(JSON.stringify(g.storage || storage)) }), L = h.T.Klecks; h.stop(); L.poster = () => {}; h.T.Screens.go('klecks'); h.T.Screens.reveal(); assert.deepEqual(L.list.map(b => [b.hue, b.stage]), [['gelb', 2], ['rot', 1]]); assert.deepEqual(L.guests.filter(o => o.home).map(o => plain(o.wish)), said); assert.deepEqual([L.n, L.data.hearts, L.data.best.lila], [3, 2, 4]);
  const C = q => plain(K.clean(q)), E = plain(K.fresh()); assert.deepEqual(C(null), E); assert.deepEqual(C({ max: 9, stars: { 1: 3 } }), E, 'Stände des ganz frühen Spiels'); assert.deepEqual(C({ v: 2, max: 4, stars: { 1: 3, 2: 1, 3: 2 }, run: null }), { ...E, n: 4, fed: 9 }, 'aus der Fassung mit Leveln bleiben die offenen Strahlen'); assert.equal(C({ v: 2, max: 77, stars: {} }).n, 5);
  assert.deepEqual(C({ v: 3, n: 2, hearts: 99, fed: -4, best: { gelb: 3, pink: 9, blau: 'x' }, wishes: [{ c: 'rot', s: 2, n: 1 }, { c: 'grün', s: 2, n: 9, got: 7 }, 5], board: [['gelb', 1, NaN, 3], ['pink', 1, 2, 3], ['blau', 1, 5000, -80], 7, ['gelb', 99, 5, 5]] }), { ...E, n: 2, hearts: 2, best: { gelb: 3 }, wishes: [null, { c: 'grün', s: 2, n: 3, got: 2, who: 0, vip: false }, null], board: [['blau', 1, 345, 20]] });
});

test('Oktopus: streckt die Arme nur nach etwas ganz in seiner Nähe', () => {
  const g = game(1), { K } = g; dry(g); g.run(1); const o = K.guests[0], b = put(g, 60, 200, o.wish.c, o.wish.s); g.run(.6); let far = 0; hand(g, 60, 120, true); K.grip = b; g.run(1.5, () => { for (const a of o.arms) { assert.equal(a.goal, null, 'greift quer über das Feld'); for (const p of a.pts) far = Math.max(far, Math.hypot(p[0] - o.x, p[1] - o.y)); } }); hand(g, o.x + 20, o.y - 40, true); g.run(.4); assert.ok(o.arms.some(a => a.goal) && o.gape > .5, 'nah dran macht er den Mund auf'); assert.ok(far < o.r * 4, far);
});

test('Tipp, Rohr antippen, voller Steg, Sammlung und Zeichnen in jeder Größe', () => {
  const g = game(6), { K } = g, { Screens } = g.T; K.list = []; K.due = 9; const p = K.pipes[1], n = K.list.length; hand(g, p.x, 30, true); K.down(px(K, p.x, 30)); assert.equal(K.list.length, n + 1); assert.equal(K.list[n].hue, p.c); assert.equal(K.list[n].stage, 1); assert.equal(K.pipes[0].s, 2, 'Gelb ist schon stärker'); for (let i = 0; i < 40; i++) { K.down(px(K, p.x, 30)); g.run(.25); } assert.equal(K.list.length, K.CAP, 'mehr passt nicht'); K.tip(); assert.ok(K.aim && K.aim.a); g.run(.2); g.T.render(1);
  K.data.best = { gelb: 4, lila: 7 }; g.el('klShelf').onclick(); assert.ok(g.el('vShelf').classList.contains('on')); assert.equal(g.el('kcCount').textContent, '2 von 10 Farben'); assert.equal(g.el('kcList').children.length, 10); const was = K.time; g.run(1); assert.equal(K.time, was, 'solange die Sammlung offen ist, steht das Spiel'); g.el('kcDone').onclick(); g.run(1); assert.ok(K.time > was);
  for (const [w, h] of [[375, 760], [812, 375], [1280, 800], [320, 480]]) { g.window.innerWidth = w; g.window.innerHeight = h; g.T.layout(true); K.layout(); assert.ok(K.k > .3 && K.ox >= 0 && K.oy > 0 && K.oy + K.H * K.k <= h, [w, h, K.k].join()); for (const l of [5, 7, 12, 40]) { Object.assign(K.data, { n: l, board: [], wishes: [] }); K.start(); ['gelb', 'bunt', 'rosa', 'vanille', 'grün', 'blau', 'rot', 'lila'].forEach((c, i) => put(g, 40 + i * 40, 160, c, K.map.low + i)); g.run(.5); g.T.render(1); } }
});

test('Tutorial noch einmal: Ein Probefeld lässt das eigene Feld in Ruhe und führt am Ende dorthin zurück', async () => {
  const g = game(7, {}, { fed: 30, merged: 90, board: [['gelb', 4, 100, 200]] }), { K } = g, { Screens, Hub, Coach, Store } = g.T; Screens.back(); Screens.reveal(); const mine = plain(Store.data.klecks); Hub.open('klecks'); Screens.reveal(); assert.match(g.el('huN0').textContent, /30/);
  g.el('huTeach').onclick(); Screens.reveal(); assert.equal(K.n, 1); assert.equal(K.list.length, 0); assert.equal(g.el('klTitle').textContent, 'Probefeld'); g.run(1); K.save(); assert.deepEqual(plain(Store.data.klecks), mine); K.advance(); assert.equal(K.trial, null); assert.equal(K.n, 7); assert.deepEqual(K.list.map(b => [b.hue, b.stage]), [['gelb', 4]]); g.run(1); g.T.render(1);
  Hub.open('klecks'); g.T.Ask.open = async () => false; await K.wipe(); assert.equal(Store.data.klecks.n, 7); g.T.Ask.open = async () => true; await K.wipe(); assert.deepEqual(plain(Store.data.klecks), plain(K.fresh()));
});
