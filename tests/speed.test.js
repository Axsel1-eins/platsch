// Stresstest im Labor und geordneter Speicher
const test = require('node:test'), assert = require('node:assert'), bench = require('./rig');

test('Der Speicher wird umgeordnet, ohne dass ein Teilchen etwas verliert', () => {
  const g = bench(1100, 700), { Rig: R, t } = g; R.load('oel'); g.run(1); const key = () => { const l = []; for (let i = 0; i < t.n; i++) l.push([t.x[i], t.y[i], t.vx[i], t.oil[i], t.wat[i], t.heat[i]].map(v => v.toFixed(3)).join()); return l.sort().join('|'); };
  const a = key(), n = t.n; t.tidy(); assert.equal(key(), a, 'dieselben Teilchen, nur in anderer Reihenfolge'); assert.equal(t.n, n); let far = 0; for (let i = 1; i < n; i++) if (Math.abs(t.y[i] - t.y[i - 1]) > t.C * 2) far++; assert.ok(far < n * .1, 'Nachbarn stehen nebeneinander: ' + far); g.stop();
});

test('Stresstest: der Regler ändert die Zahl der Teilchen, die Menge bleibt gleich; danach ist alles wie vorher', () => {
  const g = bench(1100, 700), { Rig: R, t } = g; R.load('oel'); const s0 = t.s; R.load('stress'); assert.equal(R.panel, 'stress'); g.run(.5); const full = t.n * t.area; assert.ok(R.many >= 6000);
  for (const n of [3000, 15000]) { R.crowd(n); assert.ok(Math.abs(t.n - n) < n * .12, n + ' gewünscht, ' + t.n + ' da'); assert.ok(Math.abs(t.n * t.area - full) < full * .08, 'gleich viel Wasser'); g.run(.4); assert.ok(g.all((x, y) => x >= 0 && x <= 1 && y >= 0 && y <= 1.002) === t.n); }
  R.crowd(1e9); assert.equal(R.many, 60000); R.crowd(0); R.load('stress'); R.load('oel'); assert.equal(R.many, 0); assert.ok(Math.abs(t.s - s0) < .01, 'wieder die passende Größe'); assert.equal(R.panel, 'scene'); g.stop();
});

test('Stresstest von selbst: es wird mehr, bis es ruckelt, dann gilt der letzte gute Wert', () => {
  const g = bench(1100, 700), { Rig: R } = g; R.load('stress'); R.crowd(4000); const step = (fps, ms) => { R.fps = fps; R.ms = ms; R.rush(R.auto.at + 1800); }; R.auto = { at: 0, best: 0 }; step(60, 3); assert.equal(R.many, 5000); step(60, 6); assert.ok(R.many > 6000); const best = R.many; step(60, 9); assert.ok(R.many > best); const good = R.auto.best; step(31, 25); assert.equal(R.auto, null); assert.equal(R.many, good); assert.equal(good, best); g.T.render(1); g.stop();
});
