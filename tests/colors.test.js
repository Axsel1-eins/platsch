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
  const pats = PALETTE.map(p => p[2]).filter(Boolean); assert.equal(pats.length, 14); assert.equal(new Set(pats).size, 14); for (const p of pats) assert.ok(PATTERNS[p]);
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

test('Größtes Level: 24 Farben, Extra-Glas, alles auf dem Bildschirm, Engine löst es', async t => {
  const g = start({ width: 375, height: 760 }), { WS, T } = g; t.after(() => g.stop());
  let L = 800; while (T.levelSpec(L).colors < 24) L++;
  WS.load(L); assert.ok(T.Game.many); T.Game.addGlass(); assert.equal(T.glasses.length, 29);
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
