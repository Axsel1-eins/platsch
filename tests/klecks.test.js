'use strict';
// Das Spiel „Klecks“
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const game = (n = 2, o = {}) => { const g = start({ width: 375, height: 760, ...o }), T = g.T, K = T.Klecks; g.stop(); K.poster = () => {}; T.Coach.tick = () => {}; T.Screens.go('klecks'); T.Screens.reveal(); K.start(n); return Object.assign(g, { K, run(s, each) { for (let i = 0; i < s * 120; i++) { K.step(); if (each) each(i); } } }); };
const plain = q => JSON.parse(JSON.stringify(q)), alone = g => { g.K.queue = []; g.K.dry = -1e9; g.K.octo.left = 1e9; };
const put = (g, x, y, r, p, top = Math.max(...p)) => { const b = g.K.add(new g.T.Blob(x, y, r, p)); b.top = top; b.tone(); b.age = 2; b.think = 1e9; return b; };

test('500 Level: Für jeden Wunsch kommt genug von jeder Farbe, Rohre und Mulden liegen im Feld, gleiche Zahl gleiches Level', () => {
  const g = game(), { K } = g, names = new Set(); let sizes = new Set();
  for (const n of [...Array(500).keys()].map(i => i + 1).concat([9999, 123456, 1e6])) {
    const m = K.plan(n); if (n % 50 === 1) assert.deepEqual(plain(m), plain(K.plan(n))); const have = {}, need = {}; m.queue.forEach(c => { have[c] = (have[c] || 0) + 1; });
    for (const w of m.wishes) { const own = {}; w.mix.forEach(c => { own[c] = (own[c] || 0) + 6 / w.mix.length; }); for (const c in own) need[c] = (need[c] || 0) + own[c]; names.add(w.name); assert.ok(w.rgb.every(v => v >= 0 && v <= 255) && w.name !== 'undefined'); }
    for (const c in need) assert.ok(have[c] > need[c], n + ': von ' + c + ' ' + have[c] + ' statt über ' + need[c]);
    const colors = new Set(m.queue); assert.ok(colors.size <= 4 && [...colors].every(c => m.pipes.some(p => p[1] === c)), n + ' Rohre'); assert.ok(m.wishes.length >= 1 && m.wishes.length <= 3); sizes.add(m.wishes.length);
    for (const b of m.bars) assert.ok(b.every(Number.isFinite) && Math.min(b[0], b[2]) >= 0 && Math.max(b[0], b[2]) <= 360 && Math.max(b[1], b[3]) < K.SEA, n + ' Mulde ' + b);
    for (const p of m.pipes) assert.ok(m.bars.some(b => b[1] === b[3] && p[0] > b[0] && p[0] < b[2]), n + ': unter jedem Rohr eine Mulde');
  }
  assert.ok(names.size >= 13, [...names].join()); assert.deepEqual([...sizes].sort(), [1, 2, 3]);
});

test('Verschmelzen mischt nach Menge: Gelb und Blau zu gleichen Teilen sind genau der Wunsch Grün', () => {
  const g = game(2), { K } = g; alone(g); const a = put(g, 150, 330, 34, [0, 1, 0]), b = put(g, 190, 330, 34, [0, 0, 1]); const blau = g.T.mixture(['blau']), gelb = g.T.mixture(['gelb']); a.p = gelb.want.slice(); a.top = gelb.top; b.p = blau.want.slice(); b.top = blau.top; g.run(.4);
  assert.equal(K.list.length, 1); const q = K.list[0]; assert.ok(Math.abs(q.area - 2 * 34 * 34) < 2, 'Fläche bleibt: ' + q.area); assert.ok(K.pure(q) === 1 && K.worth(q) > 70, 'rein: ' + [K.pure(q), K.worth(q)]); assert.ok(q.c[1] > q.c[0] + 40 && q.c[1] > q.c[2] + 40, 'grün: ' + q.c);
  const red = put(g, 300, 200, 40, [1, 0, 0]); assert.equal(K.worth(red), 0, 'falsche Farbe'); assert.ok(!K.ready(put(g, 60, 200, 20, blau.want)), 'zu klein');
});

test('Antippen lässt platzen: im Zittern gibt es am meisten, von selbst nur die Hälfte, falsche Farbe nichts', () => {
  const points = (r, how) => { const g = game(9), { K } = g; alone(g); K.wishes = K.wishes.concat(K.wishes); const w = K.wish, b = put(g, 180, 300, r, w.want, w.top); if (how === 'hot') b.swell = 1; if (how === 'late') K.boom(b); else K.pop(b); const s = K.sum; g.run(2); assert.ok(K.tank.n <= K.tank.cap); assert.ok(!K.list.includes(b)); return s; };
  const small = points(37), big = points(51), hot = points(51, 'hot'), late = points(51, 'late'); assert.ok(big > small + 30 && hot === big + 20 && late === Math.round(big / 2), [small, big, hot, late].join());
  const g = game(9), { K } = g; alone(g); const w = K.wish, bad = put(g, 180, 300, 45, w.want[0] > .5 ? [0, 0, 1] : [1, 0, 0]); K.pop(bad); assert.equal(K.sum, 0); assert.equal(K.at0, 0, 'der Wunsch bleibt offen');
  const h = game(2), k = h.K; alone(h); const q = put(h, 180, 330, 52, k.wish.want, k.wish.top); let at = 0; h.run(4, i => { if (!at && !k.list.includes(q)) at = i / 120; }); assert.ok(at > 2 && at < 3.6, 'zittert und platzt dann von selbst: ' + at); assert.ok(k.won && k.sum > 40 && k.sum < 60);
});

test('In den Mulden bleibt ein Klecks ganz, im Wasser löst er sich auf, der Oktopus wohnt dort', () => {
  const g = game(5), { K } = g; g.run(12); const l = K.list.filter(b => !b.crumb && !b.on); assert.ok(l.length > 1 && l.every(b => b.area >= 440 && !b.wet), l.map(b => [b.area | 0, b.wet]).join(' ')); assert.ok(K.octo.home, 'Oktopus da');
  const b = put(g, 25, 480, 21, [1, 0, 0]); let t = 0; g.run(14, i => { if (!t && !K.list.includes(b)) t = i / 120; }); assert.ok(t > 1 && t < 12, 'aufgelöst nach ' + t); assert.ok(K.tank.n <= K.full + 260, 'überschüssiges Wasser läuft ab: ' + [K.tank.n, K.full]);
  assert.ok(K.tank.x.subarray(0, K.tank.n).every(x => x >= 0 && x <= 360) && K.tank.y.subarray(0, K.tank.n).every(y => y >= 0 && y <= 560));
});

test('Ein ganzes Level mit dem Finger: greifen, ziehen, platzen lassen, Sterne, Münzen und nächstes Level', () => {
  const g = game(2), { K } = g, { Touch, Store, Finish, Wallet } = g.T, px = (x, y) => ({ clientX: x * K.k + K.ox, clientY: y * K.k + K.oy }), hand = (x, y, down) => { const p = px(x, y); Object.assign(Touch, { on: true, down, x: p.clientX, y: p.clientY, vx: 0, vy: 0, still: 0 }); };
  const coins = Wallet.data.coins; g.run(9);
  for (let turn = 0; turn < 12 && !K.won; turn++) {
    const hot = K.list.find(b => b.swell > 0) || (K.queue.length ? null : K.list.find(b => K.worth(b) > 40)); if (hot) { hand(hot.x, hot.y, true); K.down(px(hot.x, hot.y)); K.up(px(hot.x, hot.y)); g.run(.5); continue; }
    const l = K.list.filter(b => b.loose).sort((a, b) => a.area - b.area), a = l[0], b = l.find(q => q !== a && Math.abs(q.p[1] - a.p[1]) > .3) || l[1]; if (!b) { g.run(1); continue; }
    hand(a.x, a.y, true); K.down(px(a.x, a.y)); assert.ok(K.grip); const held = K.grip; let x = a.x, y = a.y; for (const [tx, ty] of [[a.x, 230], [b.x, 230], [b.x, b.y]]) for (let i = 0; i < 160 && K.grip === held; i++) { x += Math.max(-4, Math.min(4, tx - x)); y += Math.max(-4, Math.min(4, ty - y)); hand(x, y, true); K.step(); } hand(x, y, false); K.up(px(x + 80, y)); g.run(1);
  }
  assert.ok(K.won, 'geschafft: ' + [K.sum, K.queue.length, K.list.length]); assert.ok(K.stars >= 1); assert.equal(Store.data.klecks.max, 3); assert.equal(Store.data.klecks.stars[2], K.stars); assert.ok(Wallet.data.coins >= coins + 30);
  Finish.show(K, { title: 'Platsch!', stars: K.stars, text: '', coins: 40, next: 'Nächstes Level' }); assert.ok(g.el('vRiver').classList.contains('on')); g.el('rvNext').onclick(); assert.equal(K.level, 3); assert.ok(!g.el('vRiver').classList.contains('on') && !K.won);
});

test('Reicht der Rest nicht mehr, endet das Level; Karte, Neustart und Zeichnen gehen immer', () => {
  const g = game(6), { K } = g, { Atlas, Store, ctx } = g.T; K.queue = []; K.list = []; g.run(3); assert.ok(K.lost && !K.won); g.el('klAgain').onclick(); assert.ok(!K.lost && K.queue.length > 5);
  Store.data.klecks.max = 34; Atlas.show(K); assert.ok(g.el('vMap').classList.contains('on')); assert.equal(Atlas.page, 0); Atlas.show(null, 3); assert.equal(Atlas.page, 3); Atlas.show(null, 99); assert.equal(Atlas.page, 4); g.el('vMap').classList.remove('on');
  for (const [w, h] of [[375, 760], [812, 375], [1280, 800], [320, 480]]) { g.window.innerWidth = w; g.window.innerHeight = h; g.T.layout(true); K.layout(); assert.ok(K.k > .3 && K.ox >= 0 && K.oy > 0 && K.oy + 560 * K.k <= h, [w, h, K.k].join()); put(g, 180, 250, 50, K.wish.want, K.wish.top); g.run(.3); g.T.render(); }
});
