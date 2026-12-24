'use strict';
const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));

const lab = hex => {                                       // OKLab, Helligkeit 0 bis 100
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s].map(x => x * 100);
};

test('24 Farben: jede neue ist weiter von allen anderen entfernt als das ähnlichste alte Paar', () => {
  const g = start(), { COLORS, COLOR_NAMES, SYMBOLS, PATTERNS, PALETTE, LETTERS, Position } = g.T; g.stop();
  for (const list of [COLORS, COLOR_NAMES, SYMBOLS, [...LETTERS], [...Position.DIGITS]]) assert.equal(new Set(list).size, 24);
  const L = COLORS.map(lab), d = (a, b) => Math.hypot(...L[a].map((x, i) => x - L[b][i]));
  let old = 99, neu = 99;
  for (let i = 0; i < 24; i++) for (let j = 0; j < i; j++) { if (i < 10) old = Math.min(old, d(i, j)); else neu = Math.min(neu, d(i, j)); }
  assert.ok(neu > old && neu > 15, 'alt ' + old + ', neu ' + neu);
  const light = L.slice(10).map(x => x[0]); assert.ok(Math.max(...light) > 95 && Math.min(...light) < 20);
  const pats = PALETTE.map(p => p[2]).filter(Boolean); assert.equal(pats.length, 12); assert.equal(new Set(pats).size, 12); assert.ok(PALETTE.every((p, i) => (i >= g.T.PLAIN) === !!p[2])); for (const p of pats) assert.ok(PATTERNS[p]);
});

test('Schrift auf bunten Knöpfen ist lesbar', () => {   // große, fette Schrift braucht mindestens 3
  const g = start(), { COLORS, VIVID, inkOn, luminance } = g.T; g.stop();
  for (const c of VIVID) { const a = luminance(COLORS[c]), b = luminance(inkOn(COLORS[c])); assert.ok((Math.max(a, b) + .05) / (Math.min(a, b) + .05) > 4.3, COLORS[c]); }
});

test('Fassung 2 der Level ist unverändert, angefangene Level bleiben darin', () => {
  const g = start(), { buildLevel, Position } = g.T; g.stop();
  const lines = []; for (let L = 1; L <= 120; L++) lines.push(Position.write(buildLevel(L, 2).tubes));
  assert.equal(crypto.createHash('sha256').update(lines.join('\n')).digest('hex'), require('./level-golden.json').formula2);
  const T = buildLevel(60, 2).tubes, m = g.T.solve(T, 12000).path[0];
  const h = start({ storage: { 'reagenz-sortierer-v2': JSON.stringify({ v: 2, settings: { symbols: true }, current: { level: 60, formula: 2, moves: [[m.a, m.b]] } }) } }); h.stop();
  assert.deepEqual(h.T.Game.start, T); assert.equal(h.T.Game.hist.length, 1); assert.equal(h.T.Store.data.settings.labels, 'symbols');
});

test('Fassung 4 ist ebenso unverändert, und Fassung 5 mischt den Anfang mehr durch', () => {
  const g = start(), { buildLevel, levelSpec, Position, Levels } = g.T; g.stop(); const lines = []; for (let L = 1; L <= 120; L++) { const b = buildLevel(L, 4); lines.push(Position.write(b.tubes) + ' ' + b.par); }
  assert.equal(crypto.createHash('sha256').update(lines.join('\n')).digest('hex'), require('./level-golden.json').formula4);
  const S = Array.from({ length: 12 }, (_, i) => levelSpec(i + 1)), form = S.map(s => s.colors + '+' + s.empty); assert.ok(new Set(form).size >= 7, form.join(' ')); for (let i = 2; i < 12; i++) assert.ok(!(form[i] === form[i - 1] && form[i] === form[i - 2]), form.join(' '));
  const T = buildLevel(20, 4).tubes, m = g.T.solve(T, 12000).path[0], h = start({ storage: { 'reagenz-sortierer-v2': JSON.stringify({ v: 2, current: { level: 20, formula: 4, moves: [[m.a, m.b]] } }) } }); h.stop(); assert.deepEqual(h.T.Game.start, T); assert.equal(h.T.Game.hist.length, 1);
});

test('Größtes Level: 24 Farben, Extra-Glas, alles auf dem Bildschirm, Engine löst es', async t => {
  const g = start({ width: 375, height: 760 }), { WS, T } = g; t.after(() => g.stop());
  let L = 800; while (T.levelSpec(L).colors < 24) L++;
  WS.load(L); assert.equal(T.Game.colors, 24); T.Game.addGlass(); assert.equal(T.glasses.length, 29);
  for (const x of T.glasses) assert.ok(x.hx > 22 && x.hx < T.view.w - 22 && x.hy > T.view.top && x.hy + 172 < T.view.h);
  assert.ok(T.view.s * 64 > 34, 'antippbar: ' + T.view.s * 64);
  WS.speed(10); const r = await WS.autoplay({ delay: 0 }); assert.equal(r.status, 'won');
});

test('Farbvorhang: Wechsel sofort in der Logik, Bild kurz danach, auch bei schnellem Hin und Her', async t => {
  const g = start(), { Screens, Curtain } = g.T; t.after(() => g.stop());
  Screens.go('settings'); assert.equal(Screens.now, 'settings'); assert.equal(Screens.seen, 'menu'); assert.ok(Curtain.on && !Curtain.up);
  Screens.back(); Screens.go('levels'); Screens.back(); Screens.go('settings');
  await wait(400); assert.equal(Screens.seen, 'settings'); assert.equal(g.el('sSettings').hidden, false); assert.equal(g.el('sMenu').hidden, true);
  Screens.back(); await wait(400); assert.equal(Screens.seen, 'menu');
  g.T.Settings.toggle('calm'); Screens.go('settings'); assert.equal(Screens.seen, 'settings', 'ruhige Einstellung ohne Vorhang');
});

test('Hilfen kommen spät und zuerst einzeln: normal, Muster, Symbole, beides', () => {
  const g = start(), { marksFor, PLAIN } = g.T; g.stop();
  const kind = (n, s = 'auto') => { const m = marksFor(n, s); return (m.pattern ? 'M' : '') + (m.labels !== 'off' ? 'S' : ''); };
  assert.deepEqual([3, 10, 12, 13, 16, 17, 20, 21, 24].map(n => kind(n)), ['', '', '', 'M', 'M', 'S', 'S', 'MS', 'MS']);
  assert.equal(marksFor(24, 'auto').from, PLAIN); assert.equal(marksFor(5, 'letters').from, 0); assert.equal(kind(5, 'symbols'), 'S');
  for (let n = 13; n <= 24; n++) assert.equal(kind(n, 'off'), 'M', 'ohne Zeichen bleiben Muster');
});

test('Strahlen außerhalb des Menüs versiegen und kommen in anderen Farben wieder', () => {
  const g = start(), { Flows, Pool, Screens } = g.T; g.stop();
  Screens.go('settings'); Screens.reveal();
  g.T.advance(.01);
  const tank = Flows.tanks[0], colors = new Set([tank.c]);
  let empty = 0, full = 0, was = !!tank.stream;
  for (let i = 0; i < 60 * 90; i++) {
    g.T.advance(1 / 60);
    if (!tank.stream && was) empty++;
    if (tank.stream && !was) full++;
    was = !!tank.stream; colors.add(tank.c);
    assert.ok(Flows.tanks.every(t => t.level >= 0 && t.level <= 1)); assert.ok(Pool.level >= 0 && Pool.level < 812 * .2);
  }
  assert.ok(empty >= 2 && full >= 2 && colors.size >= 3, [empty, full, colors.size].join());
});

test('Weniger Bewegung und Effekte aus halten den Farbkreislauf an', () => {
  const g = start(), { Pool, Settings } = g.T; g.stop();
  const pic = () => JSON.stringify([Pool.n, Array.from(Pool.x.subarray(0, 40)), Array.from(Pool.y.subarray(0, 40)), Pool.mean()]);
  for (let i = 0; i < 200; i++) g.T.advance(1 / 60);
  for (const name of ['calm', 'effects']) { Settings.toggle(name); const p = pic(); for (let i = 0; i < 600; i++) g.T.advance(1 / 60); assert.equal(pic(), p, name); Settings.toggle(name); }
});

test('Farben mischen sich wie beim Malen', () => {
  const g = start(), { toPaint, fromPaint, paintOf, blend, channels, COLORS, COLOR_NAMES } = g.T; g.stop();
  COLORS.forEach((c, i) => fromPaint(paintOf(i)).forEach((v, k) => assert.ok(Math.abs(v - channels(c)[k]) < 1, COLOR_NAMES[i])));
  const mix = (a, b) => fromPaint(blend(toPaint(a), toPaint(b), .5));
  const [r, gr, b] = mix([1, 1, 0], [0, 0, 1]); assert.ok(gr > r + 40 && gr > b + 40, 'Gelb und Blau: ' + [r, gr, b]);
  const o = mix([1, 0, 0], [1, 1, 0]); assert.ok(o[0] > 200 && o[1] > 80 && o[1] < 200 && o[2] < 60, 'Rot und Gelb: ' + o);
});

test('Dickere Strahlen wühlen das Becken stärker auf', () => {
  const stir = w => { const g = start({ width: 375, height: 760 }), { Pool, Acts, Jelly, advance } = g.T; g.stop(); Acts.drizzle = () => {}; g.el('bPlay').getBoundingClientRect = () => ({ left: 37, right: 337, top: 330, bottom: 422, width: 300, height: 92 }); g.T.Menu.layout(); Pool.depot = []; Jelly.leave(); Pool.fill(160);      // ohne den Knopf, der selbst Wellen macht
    for (let i = 0; i < 90; i++) advance(1 / 60); if (w) Acts.run(Acts.front, 20, 300, w, 1); let sum = 0; for (let i = 0; i < 120; i++) { advance(1 / 60); for (let k = 0; k < Pool.n; k++) sum += Pool.vx[k] ** 2 + Pool.vy[k] ** 2; } return sum / 120 / Pool.n; };
  const rest = stir(0), thin = stir(4) - rest, thick = stir(20) - rest; assert.ok(thin > 1 && thick > thin * 2, rest + ' ' + thin + ' ' + thick);      // rest: so viel Schwung gibt die Schwerkraft auch dem ruhenden Becken in jedem Schritt
});

test('Braun setzt sich im Becken langsam ab: der Farbton bleibt, reine Farben ändern sich nicht', () => {
  const g = require('./harness').start({ width: 375, height: 760 }); g.stop(); const t = new (g.T.Isle.tank.constructor)(); t.fit(0, 0, 200, 200, 6, 60, 2); t.part = .07;
  const put = [[.5, .4, .3], [.6, .6, 0], [0, 0, .8], [.4, .4, .4], [0, 0, 0]]; put.forEach((p, i) => t.add(20 + i * 30, 100, 0, 0, p)); const at = i => [t.r[i], t.ye[i], t.b[i]], near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-5);
  for (let i = 0; i < 60 * 60; i++) t.clear(1 / 60); const q = at(0); assert.ok(q[2] < .03 && Math.abs(q[0] - .5) < 1e-3 && q[1] > .1 && q[1] < q[0], 'aus Braun wird Orange: ' + q);
  for (const i of [1, 2, 3, 4]) assert.ok(near(at(i), put[i]), i + ': ' + at(i));
});
