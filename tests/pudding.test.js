// Wackelpudding im Labor: Körper aus Teilchen, die ihre Form behalten
const test = require('node:test'), assert = require('node:assert'), bench = require('./rig');
const lab = (w = 1100, h = 700) => { const g = bench(w, h); g.R = g.Rig; g.R.load('leer'); return g; }, sane = t => { for (let i = 0; i < t.n; i++) assert.ok(Number.isFinite(t.x[i] + t.y[i] + t.vx[i] + t.vy[i]), 'Teilchen ' + i); };
const off = (t, g) => { let e = 0, n = 0; for (let i = 0; i < t.n; i++) if (t.gel[i] === g.id) { const p = t.qx[i] - g.QX, q = t.qy[i] - g.QY, c = Math.cos(g.a), s = Math.sin(g.a); e += Math.hypot(t.x[i] - g.X - p * c + q * s, t.y[i] - g.Y - p * s - q * c); n++; } return e / n; };

test('Fällt, prallt auf und behält seine Form; kein Teilchen geht verloren', () => {
  const g = lab(), { R, t } = g, k = R.U * 1.75, q = t.jello('pudding', R.w / 2, R.h * .3, k); let worst = 0; for (let i = 0; i < 90; i++) { R.tick(R.TICK); worst = Math.max(worst, off(t, q)); } assert.ok(worst > 3, 'wabbelt beim Aufprall: ' + worst); g.run(4);
  assert.equal(q.m, q.n0); assert.equal(t.n, q.n0); assert.ok(off(t, q) < 6, 'wieder in Form: ' + off(t, q)); assert.ok(q.Y > R.h - k * .5 && q.Y < R.h - k * .15, 'steht am Boden: ' + (R.h - q.Y)); const x = q.X; g.run(3); assert.ok(Math.abs(q.X - x) < 3, 'rutscht nicht weg: ' + (q.X - x)); sane(t); g.stop();
});

test('Drei übereinander bleiben ein Stapel und sinken nicht ineinander', () => {
  const g = lab(), { R, t } = g, k = R.U * 1.75, l = [0, 1, 2].map(i => t.jello('pudding', R.w / 2, R.h - k * (.4 + i * .85), k * (1 - i * .1))); g.run(5); assert.ok(l[0].Y > l[1].Y + k * .3 && l[1].Y > l[2].Y + k * .3, 'Höhen: ' + l.map(q => Math.round(R.h - q.Y))); for (const q of l) assert.ok(Math.abs(q.X - R.w / 2) < k * .25, 'steht noch: ' + (q.X - R.w / 2)); sane(t); g.stop();
});

test('Schwimmt im Wasser, lässt sich packen, ziehen und werfen', () => {
  const g = lab(), { R, t } = g; R.fill(0, .5, 1, 1, 5); const k = R.U * 1.75, n = t.n, q = t.jello('stern', R.w / 2, R.h * .85, k); assert.equal(t.n, n + q.n0, 'Wasser weicht aus, statt zu verschwinden'); g.run(5); assert.ok(q.Y < R.h * .72, 'steigt auf: ' + q.Y / R.h); assert.equal(t.jellAt(5, 5), null);
  R.tool = 'stir'; const at = (x, y) => ({ clientX: x + R.x, clientY: y + R.y }); R.down(at(q.X, q.Y)); assert.ok(t.tug && t.tug.g === q, 'gepackt'); for (let i = 0; i < 40; i++) { R.move(at(q.X + 10, R.h * .2)); R.tick(R.TICK); } assert.ok(q.Y < R.h * .4, 'hochgehoben: ' + q.Y / R.h); R.up(); assert.equal(t.tug, null); g.run(1.5); assert.ok(q.Y > R.h * .4, 'fällt wieder'); assert.equal(q.m, q.n0); sane(t); g.stop();
});

test('Zu heiß: er schmilzt zu Saft in seiner Farbe; angeknabbert zerfällt er; löschen nimmt alles weg', () => {
  const g = lab(), { R, t } = g; const q = t.jello('baer', R.w / 2, R.h * .6, R.U * 1.75, 0), n = t.n; g.run(2); t.thaw(); for (let i = 0; i < t.n; i++) t.heat[i] = 90; g.run(.1); assert.equal(t.jells.length, 0); assert.equal(t.n, n, 'nichts verschwindet'); assert.ok(t.gel.subarray(0, t.n).every(v => !v)); g.run(2); let low = 0; for (let i = 0; i < t.n; i++) if (t.y[i] > R.h * .85) low++; assert.ok(low > n * .9, 'zerflossen: ' + low + ' von ' + n); assert.ok(t.r[0] > .5, 'rot');
  R.load('leer'); const a = t.jello('pudding', R.w / 2, R.h * .8, R.U * 1.75); g.run(1); for (let i = t.n - 1; i >= 0 && t.n > a.n0 * .45; i--) t.drop(i); g.run(.1); assert.equal(t.jells.length, 0, 'zu wenig übrig'); const b = t.jello('stern', R.w / 2, R.h * .5, R.U * 1.75), m = t.n - b.n0; g.run(.5); R.erase(b.X, b.Y); assert.equal(t.n, m); assert.equal(t.jells.length, 0); g.stop();
});

test('Szene und Leiste: läuft auf jedem Format, hat eine Obergrenze, übersteht Drehen und Leeren', () => {
  for (const [w, h] of [[375, 760], [1280, 800], [844, 390]]) { const g = bench(w, h), { Rig: R, t } = g; R.load('pudding'); const n = t.jells.length; assert.ok(n >= 4); g.run(3); assert.equal(t.jells.length, n); assert.ok(g.all((x, y) => x >= -.001 && x <= 1.001 && y >= -.001 && y <= 1.002) === t.n); sane(t); for (const v of ['farbe', 'tempo', 'druck', 'gitter', 'waerme']) { R.view = v; g.T.render(1); } R.view = 'farbe'; g.stop(); }
  const g = lab(), { R, t } = g; R.tool = 'body'; R.thing = 'pudding'; for (let i = 0; i < 12; i++) { R.down({ clientX: R.x + R.w * (.1 + .07 * i), clientY: R.y + R.h * .15 }); R.up(); } assert.ok(t.jells.length <= 8 && t.jells.length > 3, 'Obergrenze: ' + t.jells.length); g.run(.5); R.empty(); assert.equal(t.jells.length, 0); assert.equal(t.n, 0); g.stop();
});

test('Der Bär steht auf seinen Füßen; über der Kante, am Kopf gezogen oder hart getroffen fällt er um', () => {
  const g = bench(1100, 700), { Rig: R, t } = g, set = u => { R.load('leer'); R.wall([[.2, .6], [.5, .6]]); R.lay(); const k = R.U * 1.75; return t.jello('baer', R.w * u, R.h * .6 - R.R - k * .62, k, 1); };
  let b = set(.35); g.run(5); assert.ok(Math.abs(b.a) < .1, 'steht: ' + b.a); t.take(b.X, b.Y - b.k * .45); assert.ok(t.tug, 'gepackt'); t.tug.x = b.X + b.k * .9; t.tug.y = b.Y - b.k * .1; g.run(.6); t.tug = null; g.run(1.5); assert.ok(Math.abs(b.a) > .9, 'umgezogen: ' + b.a);
  b = set(.53); g.run(2); assert.ok(b.Y > R.h * .7, 'von der Kante gefallen: ' + b.Y / R.h); const hit = v => { const b = set(.35); g.run(1); const q = R.put('kugel', b.X - b.k * 1.6, b.Y - b.k * .4, R.U); q.vx = v; q.vy = -120; g.run(2); return Math.abs(b.a); };
  assert.ok(hit(150) < .2, 'ein Stups wirft ihn nicht um'); assert.ok(hit(900) > .9, 'eine Eisenkugel schon'); g.stop();
});
