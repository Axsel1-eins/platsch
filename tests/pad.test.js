'use strict';
// iPad und andere Tablets: erkennen, aufteilen, ein Zeiger führt; Handy und Computer bleiben, wie sie sind
const test = require('node:test'), assert = require('node:assert'), { start } = require('./harness');
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const IPAD = { userAgent: MAC, maxTouchPoints: 5 }, IPHONE = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)', maxTouchPoints: 5 }, ANDROID = { userAgent: 'Mozilla/5.0 (Linux; Android 15; Tab) Chrome/131', maxTouchPoints: 5 };
const open = (navigator, width, height, screen) => { const g = start({ navigator, screen, width, height }); g.stop(); return g; };
const bars = g => { for (const id of ['rvSay', 'klInfo', 'isBook', 'rgBack']) g.el(id).getBoundingClientRect = () => ({ top: 14, bottom: 110, height: 96, width: 500, left: 0, right: 500 }); for (const id of ['rvTools', 'klTools', 'isTools', 'rgTools']) g.el(id).getBoundingClientRect = () => ({ top: g.window.innerHeight - 150, bottom: g.window.innerHeight - 12, height: 138, width: 500, left: 0, right: 500 }); };      // Leiste oben, Knöpfe unten

test('das iPad wird erkannt, obwohl es sich als Mac ausgibt; Mac, PC und Handys nicht', () => {
  const kind = (n, w, h, s) => { const { Pad } = open(n, w, h, s).T; return [Pad.kind, Pad.on]; };
  assert.deepEqual(kind(IPAD, 1180, 820), ['iPad', true]); assert.deepEqual(kind({ ...IPAD, maxTouchPoints: 0 }, 1440, 900), ['', false]);
  assert.deepEqual(kind(IPHONE, 390, 844), ['', false]); assert.deepEqual(kind(IPHONE, 932, 430), ['', false]);
  assert.deepEqual(kind(ANDROID, 800, 1280, { width: 800, height: 1280 }), ['Tablet', true]); assert.deepEqual(kind(ANDROID, 915, 412, { width: 412, height: 915 }), ['', false]);
  assert.deepEqual(kind({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', maxTouchPoints: 10 }, 1920, 1080), ['', false], 'ein Windows-Laptop zum Anfassen bleibt ein Computer');
});

test('hochkant, quer und geteilter Bildschirm: jede Größe bekommt die passende Aufteilung', () => {
  const g = open(IPAD, 820, 1180), { Pad } = g.T, is = (w, h) => { Pad.fit(w, h); return [Pad.on, Pad.side]; };
  for (const [w, h] of [[744, 1133], [820, 1180], [834, 1194], [1024, 1366], [678, 1024]]) assert.deepEqual(is(w, h), [true, false], w + '×' + h);
  for (const [w, h] of [[1133, 744], [1180, 820], [1194, 834], [1366, 1024]]) assert.deepEqual(is(w, h), [true, true], w + '×' + h);
  for (const [w, h] of [[320, 1180], [375, 1024], [507, 820], [590, 820]]) assert.deepEqual(is(w, h), [false, false], w + '×' + h);
  Pad.fit(744, 1133); const mini = Pad.u; Pad.fit(1366, 1024); assert.equal(mini, 1); assert.equal(Pad.u, 1.3); assert.ok(Pad.z > Pad.u);
  Pad.fit(375, 1024); assert.equal(Pad.u, 1); assert.equal(Pad.z, 1);
});

test('die Klassen am Rahmen kommen und gehen mit der Größe', () => {
  const g = open(IPAD, 1180, 820), { Pad } = g.T, list = g.body.classList; assert.ok(list.contains('pad') && list.contains('side'));
  Pad.fit(820, 1180); assert.ok(list.contains('pad') && !list.contains('side')); Pad.fit(507, 1180); assert.ok(!list.contains('pad') && !list.contains('side'));
});

test('Handy und Computer bekommen genau den Platz von vorher', () => {
  for (const n of [undefined, IPHONE]) { const { Pad } = open(n, 390, 844).T; assert.deepEqual([...Pad.room('rvSay', 'rvTools', 122, 84, 30, 34)], [122, 84]); assert.deepEqual([...Pad.room('rgBack', 'rgTools', 58, 10, 10, 8, true)], [58, 10]); }
});

test('auf dem iPad liegt das Feld zwischen Leiste und Knöpfen, quer nutzt es die ganze Höhe', () => {
  const g = open(IPAD, 820, 1180), { Pad } = g.T; g.el('rvSay').getBoundingClientRect = () => ({ top: 98, bottom: 118, height: 20, width: 500 }); g.el('rvTools').getBoundingClientRect = () => ({ top: 1093, bottom: 1164, height: 71, width: 500 });
  assert.deepEqual([...Pad.room('rvSay', 'rvTools', 122, 84, 30, 34)], [148, 121]); g.el('rvSay').getBoundingClientRect = () => ({ top: 0, bottom: 0, height: 0, width: 0 }); assert.ok(Pad.room('rvSay', 'rvTools', 122, 84, 30, 34)[0] >= 122, 'noch nicht zu sehen: geschätzter Platz');
  Pad.fit(1180, 820); assert.deepEqual([...Pad.room('rvSay', 'rvTools', 122, 84, 30, 34)], [30, 18]);
});

test('jedes Spiel lässt sich drehen und teilen, ohne dass etwas verloren geht', () => {
  for (const s of ['game', 'river', 'klecks', 'mixer', 'isle', 'rig']) {
    const g = start({ navigator: IPAD, width: 1180, height: 820 }), { Screens, view } = g.T; g.stop(); bars(g); Screens.go(s); if (Screens.reveal) Screens.reveal();
    for (const [w, h] of [[820, 1180], [507, 820], [1180, 820]]) { g.resize(w, h); assert.equal(view.cw, w, s); assert.equal(Screens.now, s); }
  }
});

test('die Szene im Labor läuft beim Drehen weiter und wird nur kleiner gezeigt', () => {
  const g = open(IPAD, 1180, 820), { Rig, Screens } = g.T; bars(g); Screens.go('rig'); Screens.reveal(); Rig.load('damm'); const n = Rig.tank.n, w = Rig.w, own = Rig.crew.list.slice(); assert.ok(n > 300 && own.length); own[0].fixed = true;
  g.resize(820, 1180); assert.equal(Rig.tank.n, n); assert.equal(Rig.w, w); assert.ok(Rig.z < 1 && Rig.x >= 0 && Rig.x + Rig.w * Rig.z <= 820); assert.equal(Rig.crew.list[0], own[0]); g.resize(1180, 820); assert.equal(Rig.z, 1); assert.equal(Rig.tank.n, n);
});

test('ein Zeiger führt: Handballen und zweiter Finger stören nicht, der Pencil geht vor', () => {
  const { Lead } = open(IPAD, 1180, 820).T; let t = 1e6, cut = 0; Lead.now = () => t; Lead.drop = () => cut++; const e = (pointerId, pointerType, isPrimary = true) => ({ pointerId, pointerType, isPrimary });
  assert.ok(Lead.take(e(1, 'touch'))); assert.ok(!Lead.take(e(2, 'touch', false))); assert.ok(!Lead.follow(e(2, 'touch', false))); assert.ok(!Lead.free(e(2, 'touch', false))); assert.ok(Lead.follow(e(1, 'touch')));
  assert.ok(Lead.take(e(3, 'pen'))); assert.equal(cut, 1, 'was die Hand begonnen hat, endet'); assert.ok(!Lead.take(e(4, 'touch'))); assert.ok(Lead.palm(e(4, 'touch'))); assert.ok(Lead.free(e(3, 'pen')));
  t += 200; assert.ok(!Lead.take(e(5, 'touch')), 'kurz nach dem Pencil zählt keine Hand'); t += 600; assert.ok(Lead.take(e(6, 'touch'))); assert.ok(Lead.free(e(6, 'touch')));
  assert.ok(Lead.take(e(7, 'touch'))); assert.ok(Lead.take(e(8, 'touch')), 'fehlt die Meldung vom Loslassen, führt der nächste erste Finger trotzdem');
});
