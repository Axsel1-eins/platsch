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

for (const [width, height] of [[375, 760], [1280, 800], [812, 375]]) test('Startmenü bei ' + width + '×' + height + ': keine Gläser, Becken beginnt klar, mischt sich, Pegel steigt', () => {
  const g = start({ width, height }), { Menu, Acts, Pool, Screens } = g.T; g.stop();
  for (const id of ['tCoinBox', 'bSettings', 'bGift']) g.el(id).getBoundingClientRect = () => ({ left: 0, right: 40, top: 5, bottom: 50, width: 40, height: 45 });
  Menu.layout(); assert.equal(Screens.now, 'menu'); assert.equal(Menu.glasses, undefined, 'keine Gläser im Menü');
  assert.equal(Pool.level, 0); assert.equal(Pool.ink, 0, 'am Anfang klar');
  let wet = 0, rain = 0, back = 0, sum = 0, last = 0, rise = 0;
  for (let i = 0; i < 60 * 150; i++) {
    g.T.advance(1 / 60);
    if (Acts.rain.some(q => q.films)) wet++;
    assert.ok(Pool.drops.length <= 90 && Pool.bubbles.length <= 70 && Acts.rain.length <= Acts.most && Acts.back.length <= Acts.mostBack);
    rain = Math.max(rain, Acts.rain.length); back = Math.max(back, Acts.back.length); sum += Acts.rain.length;
    assert.ok(Acts.back.every(q => q.far && (q.films || []).every(m => !m.kid || m.kid.far)));
    assert.equal(Acts.front.length, 0);
    assert.ok(Pool.level >= 0 && Pool.level <= height * .19 + 1 && Pool.h.every(Number.isFinite));
    if (i % 60 === 0) { for (const f of [Pool.a, ...Pool.dye]) for (const v of f) assert.ok(v > -1e-4 && v < 1.0001, 'Farbmenge ' + v); for (const f of [Pool.ux, Pool.uy]) for (const v of f) assert.ok(Math.abs(v) < 2000, 'Strömung ' + v); }
    if (i % 600 === 599) { if (Pool.level > last + .5) rise++; last = Pool.level; }
  }
  assert.ok(rain === Acts.most && back === Acts.mostBack && sum / (60 * 150) > 2, 'mehrere Strahlen zugleich: ' + [rain, back, sum / 9000]);
  assert.ok(wet > 300, 'Farbe läuft über die Taste: ' + wet);
  assert.ok(rise >= 3 && Pool.level > height * .19 * .8, 'Pegel steigt: ' + [rise, Pool.level]);
  const ink = Pool.ink, hues = new Set(Array.from(Pool.a, (_, k) => Pool.color(k, [0, 0, 0, 0]).slice(0, 3).map(v => Math.round(v / 60)).join()));
  assert.ok(ink > .3 && hues.size >= 3, 'gefärbt und gemischt: ' + [ink, hues.size]);
  g.window.innerWidth = 700; g.window.innerHeight = 500; g.T.layout(true); Menu.layout(); for (let i = 0; i < 300; i++) g.T.advance(1 / 60);
  assert.ok(Pool.level <= 500 * .19 + 1, 'kleineres Fenster, Becken passt');
});

test('Weniger Bewegung und Effekte aus halten den Farbkreislauf an', () => {
  const g = start(), { Pool, Settings } = g.T; g.stop();
  const pic = () => JSON.stringify([Pool.level, Pool.h, Pool.ink]);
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
  const height = w => { const g = start(), { Pool, Acts, advance } = g.T; g.stop(); Pool.fit(); Pool.level = Pool.want = Pool.high * .7; Acts.drizzle = () => {}; Pool.h.fill(0); Pool.v.fill(0); Acts.run(Acts.front, 180, 300, w, 1); let top = 0; for (let i = 0; i < 180; i++) { advance(1 / 60); top = Math.max(top, ...Pool.h.map(Math.abs)); } return top; };
  const thin = height(5), thick = height(24); assert.ok(thin > 1 && thick > thin * 1.5 && thick > 10, thin + ' ' + thick);
});

test('Farbe läuft nur über eine Taste, seitlich herunter, nie davor oder dahinter', () => {
  const g = start(), { Acts, Ledges, Fall, Pool, advance } = g.T; g.stop(); Pool.fit(); Acts.drizzle = () => {};
  const row = (top, n) => n === 1 ? [{ left: 24, right: 351, top, bottom: top + 54 }] : [{ left: 24, right: 182, top, bottom: top + 54 }, { left: 193, right: 351, top, bottom: top + 54 }];
  Ledges.rects = [...row(400, 1), ...row(465, 2).map(b => ({ ...b, left: b.left - .4, right: b.right + .4 })), ...row(530, 2), ...row(595, 2)]; Ledges.tops = [{ left: 300, right: 351, top: 10, bottom: 56 }];
  const parts = q => [q, ...(q.films || []).flatMap(m => m.kid ? parts(m.kid) : [])];
  for (const [x, w, sides] of [[60, 9, [-1]], [300, 14, [1]], [188, 40, [-1, 1]], [26, 9, [-1]], [10, 8, null]]) {
    const q = Acts.run(Acts.front, x, -14, w, 2); let kids = 0;
    for (let i = 0; i < 900; i++) {
      if (i === 300) q.on = false;
      advance(1 / 60);
      for (const p of parts(q)) for (const b of Ledges.rects) assert.ok(p.x + p.w / 2 <= b.left + 1 || p.x - p.w / 2 >= b.right - 1 || p.head <= b.top + .1 || p.tail >= b.bottom, 'Strahl bei ' + p.x + ' kreuzt eine Taste');
      kids = Math.max(kids, parts(q).length - 1);
    }
    assert.deepEqual(q.films && q.films.map(m => m.dir), sides); assert.equal(kids, sides ? sides.length : 0); assert.equal(Acts.front.length, 0, 'versiegt vollständig');
  }
  assert.equal(Ledges.source(320, 9), 56); assert.ok(Ledges.clear(200, 9)); assert.ok(Fall);
});
