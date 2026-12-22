'use strict';
// Das Spiel „Klecks“: zusammenführen, füttern, Strahlen freischalten
const test = require('node:test'), assert = require('node:assert');
const { game, plain, dry, put, px, hand, pull } = require('./klecks');

test('Tausende Level: Jeder Wunsch lässt sich aus den Strahlen herstellen, neue Farben kommen der Reihe nach, Zahlen wachsen ohne Ende', () => {
  const g = game(), { K } = g, { HUES, OPENS, PAIRS } = g.T, twists = new Set(), decks = new Set(); let last = '';
  for (const n of [...Array(400).keys()].map(i => i + 1).concat([999, 5000, 99999, 123456, 1e6])) {
    const m = K.plan(n); if (n % 50 === 1) assert.deepEqual(plain(m), plain(K.plan(n))); assert.ok(m.on.length >= 1 && m.on.length <= 5 && new Set(m.on).size === m.on.length && m.on.every(c => OPENS.indexOf(c) < n), n + ' Strahlen ' + m.on); if (n <= OPENS.length) assert.ok(m.on.includes(OPENS[n - 1]), n + ': der neue Strahl ist dabei');
    assert.equal(m.pipes.length, m.on.length); for (let i = 1; i < m.pipes.length; i++) assert.ok(m.pipes[i][0] - m.pipes[i - 1][0] > 60);
    for (const w of m.wishes) { assert.ok(w.s > m.low && w.s <= m.low + 5 && w.n >= 1 && w.n <= 2 && w.c !== 'bunt', n + ' ' + JSON.stringify(w)); if (!m.on.includes(w.c)) { const l = HUES[w.c]; assert.ok(l.every(c => m.on.includes(c)) && PAIRS[l.slice().sort().join('+')] === w.c, n + ': ' + w.c + ' aus ' + m.on); } }
    assert.ok(m.ys.every(y => y > 235 && y <= K.FLOOR + .01), n + ' Steg'); m.twist.forEach(t => twists.add(t)); decks.add(m.ys.map(Math.round).join()); const me = JSON.stringify([m.on, m.wishes.map(w => [w.c, w.s - m.low]), m.twist]); assert.notEqual(me, last, n + ' gleicht dem Level davor'); last = me;
  }
  assert.equal(twists.size, 6); assert.ok(decks.size > 330, decks.size + ' Stege'); assert.ok(K.plan(3000).low > K.plan(300).low && K.plan(300).low > K.plan(30).low); assert.ok(K.plan(3000).wishes.length > K.plan(30).wishes.length);
});

test('Zusammenführen: gleiche werden größer, Grundfarben mischen sich, der Regenbogen passt immer, Ungleiches nie', () => {
  const g = game(1), { K } = g; dry(g); const t = (a, sa, b, sb) => K.both({ hue: a, stage: sa }, { hue: b, stage: sb });
  assert.equal(t('gelb', 1, 'gelb', 1), 'gelb'); assert.equal(t('gelb', 1, 'gelb', 2), ''); assert.equal(t('gelb', 2, 'blau', 2), 'grün'); assert.equal(t('rot', 1, 'weiß', 1), 'rosa'); assert.equal(t('grün', 1, 'rot', 1), ''); assert.equal(t('bunt', 3, 'lila', 3), 'lila'); assert.equal(t('bunt', 1, 'bunt', 1), 'bunt');
  const a = put(g, 90, 250, 'gelb', 1), b = put(g, 260, 250, 'gelb', 1); g.run(1); assert.equal(K.list.length, 2); assert.ok(pull(g, a, 260, 295)); g.run(.4); assert.equal(K.list.length, 1); const c = K.list[0]; assert.equal(c.stage, 2); assert.ok(c.r > 17); assert.equal(K.merged, 1);
  const d = put(g, 90, 250, 'blau', 2); g.run(.8); pull(g, d, c.x, c.y); g.run(.4); assert.deepEqual(K.list.map(b => [b.hue, b.stage]), [['grün', 3]]); g.T.render(1);
  const e = put(g, 80, 250, 'grün', 3), f = put(g, 80, 200, 'grün', 4); g.run(1.2); assert.equal(K.list.length, 3); pull(g, e, K.list[0].x, K.list[0].y); g.run(1.5); assert.ok(K.list.length <= 2, 'Kette möglich: ' + K.list.map(b => b.stage));
});

test('Füttern: Nur der richtige Klecks wird gefressen, der falsche fliegt zurück, im Wasser ist er weg und kostet Sterne', () => {
  const g = game(1), { K } = g; dry(g); g.run(1); const o = K.guests[0]; assert.ok(o.home && o.wish); const { c, s } = o.wish, wrong = put(g, 300, 250, c, s + 1); g.run(.8); pull(g, wrong, o.x, o.y - 10); assert.ok(o.no > 0, 'schüttelt den Kopf'); g.run(2); assert.ok(K.list.includes(wrong) && wrong.y < K.floor(wrong.x), 'wieder oben: ' + wrong.y); assert.equal(K.fed[0], 0); assert.equal(K.stars, 3);
  const good = put(g, 60, 250, c, s); g.run(.8); pull(g, good, o.x, o.y - 10); g.run(1); assert.equal(K.fed[0], 1); assert.ok(!K.list.includes(good)); const tank = K.tank; let n = 0; for (let i = 0; i < tank.n; i++) if (tank.ye[i] > .8 && tank.b[i] < .3) n++; assert.ok(n > 40, 'das Wasser wird bunt: ' + n);
  assert.ok(pull(g, wrong, K.gap(wrong.x), K.SEA + 30)); g.run(1.5); assert.ok(!K.list.includes(wrong)); assert.equal(K.waste, 1); assert.equal(K.stars, 2); K.waste = 4; assert.equal(K.stars, 1);
});

test('Ein angefangenes Level wartet: Kleckse, Wünsche und Verlorenes sind nach dem Neuladen noch da, Unsinn wird verworfen', () => {
  const g = game(3), { K } = g, { Store } = g.T; Store.data.klecks.max = 3; dry(g); put(g, 100, 250, 'gelb', 2); put(g, 200, 250, 'rot', 1); g.run(1); K.fed[0] = 1; K.waste = 2; K.save(); const old = plain(Store.data.klecks), h = game(3, { storage: g.storage || {} }); h.T.Store.data.klecks = h.K.clean(old); h.K.start(3); assert.deepEqual(h.K.list.map(b => [b.hue, b.stage]), [['gelb', 2], ['rot', 1]]); assert.equal(h.K.waste, 2); assert.equal(h.K.fed[0], 1);
  h.K.again(); assert.equal(h.K.waste, 0); assert.ok(h.K.fed.every(v => !v));
  const C = q => plain(K.clean(q)); assert.deepEqual(C(null), { v: 2, max: 1, stars: {}, run: null }); assert.deepEqual(C({ max: 9, stars: { 1: 3 } }), { v: 2, max: 1, stars: {}, run: null }, 'Stände des früheren Spiels'); assert.equal(C({ v: 2, max: 5, stars: {}, run: { level: 9, fed: [], board: [] } }).run, null); assert.deepEqual(C({ v: 2, max: 5, stars: {}, run: { level: 2, waste: -4, fed: ['x', 99], board: [['gelb', 1, NaN, 3], ['pink', 1, 2, 3], ['blau', 1, 5000, -80], 7] } }).run.board, [['blau', 1, 345, 20]]);
});

test('Oktopus: streckt die Arme nur nach etwas ganz in seiner Nähe', () => {
  const g = game(1), { K } = g; dry(g); g.run(1); const o = K.guests[0], b = put(g, 60, 200, o.wish.c, o.wish.s); g.run(.6); let far = 0; hand(g, 60, 120, true); K.grip = b; g.run(1.5, () => { for (const a of o.arms) { assert.equal(a.goal, null, 'greift quer über das Feld'); for (const p of a.pts) far = Math.max(far, Math.hypot(p[0] - o.x, p[1] - o.y)); } }); hand(g, o.x + 20, o.y - 40, true); g.run(.4); assert.ok(o.arms.some(a => a.goal) && o.gape > .5, 'nah dran macht er den Mund auf'); assert.ok(far < o.r * 4, far);
});

test('Tipp, Rohr antippen, voller Steg, Karte und Zeichnen in jeder Größe', () => {
  const g = game(6), { K } = g, { Atlas, Store } = g.T; K.list = []; K.due = 9; const p = K.pipes[1], n = K.list.length; hand(g, p.x, 30, true); K.down(px(K, p.x, 30)); assert.equal(K.list.length, n + 1); assert.equal(K.list[n].hue, p.c); for (let i = 0; i < 40; i++) { K.down(px(K, p.x, 30)); g.run(.25); } assert.equal(K.list.length, K.CAP, 'mehr passt nicht'); K.tip(); assert.ok(K.aim && K.aim.a); g.run(.2); g.T.render(1);
  Store.data.klecks.max = 34; Atlas.show(K); assert.ok(g.el('vMap').classList.contains('on')); Atlas.show(null, 3); assert.equal(Atlas.page, 3); g.el('vMap').classList.remove('on');
  for (const [w, h] of [[375, 760], [812, 375], [1280, 800], [320, 480]]) { g.window.innerWidth = w; g.window.innerHeight = h; g.T.layout(true); K.layout(); assert.ok(K.k > .3 && K.ox >= 0 && K.oy > 0 && K.oy + K.H * K.k <= h, [w, h, K.k].join()); for (const l of [5, 7, 12, 40]) { K.start(l); ['gelb', 'bunt', 'rosa', 'vanille', 'grün', 'blau', 'rot', 'lila'].forEach((c, i) => put(g, 40 + i * 40, 160, c, K.map.low + i)); g.run(.5); g.T.render(1); } }
});
