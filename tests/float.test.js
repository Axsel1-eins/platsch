'use strict';
// Der Knopf „Spielen“ als schwimmender Körper
const test = require('node:test'), assert = require('node:assert');
const { menu } = require('./fluid');
const { start } = require('./harness');
const quiet = (w, h, level = .3) => { const g = menu(w, h); g.T.Tinto.leave(); g.T.Tinto.left = 1e9; g.T.Pool.fill(h * level); g.run(7); return g; };

test('Am Anfang steht ruhiges, klares Wasser da, der Knopf plumpst hinein und schwimmt', () => {
  for (const [w, h] of [[375, 760], [812, 375], [1280, 800]]) {
    const g = menu(w, h, true), { Jelly: J, Pool } = g.T, home = J.cy; assert.ok(Pool.n > 100 && Pool.wat.subarray(0, Pool.n).every(v => v === 1) && Pool.vy.subarray(0, Pool.n).every(v => v === 0), 'zuerst ist alles klar und ruhig'); g.run(6);
    assert.ok(Pool.level > h * .12 && Pool.level < h * .3, 'Pegel ' + Pool.level); assert.ok(J.cy > home + 20, 'er liegt jetzt unten auf der Farbe: ' + [home, J.cy]);
    const line = Pool.surface(J.cx < w / 2 ? J.cx + J.w / 2 + 14 : J.cx - J.w / 2 - 14); assert.ok(J.cy - J.h / 2 < line && J.cy + J.h / 2 > line - 12 && J.cy + J.h / 2 < h, 'an der Wasserlinie: ' + [J.cy, line]);
    assert.match(g.el('bPlay').style.transform, /translate\(.+\) rotate\(/, 'die echte Taste schwimmt mit');
  }
});

test('Ruhiges Wasser: er liegt still und gerade; Strömung nimmt ihn mit, ein Klecks drückt seine Seite hinunter', () => {
  const g = quiet(1280, 800), { Jelly: J, Pool, Blob, Blobs } = g.T; let lo = 1e9, hi = -1e9, a = 0; g.run(3, () => { lo = Math.min(lo, J.cy); hi = Math.max(hi, J.cy); a = Math.max(a, Math.abs(J.a)); });
  assert.ok(hi - lo < 14 && a < .09, 'ruhig: ' + [hi - lo, a]);
  const x = J.cx; g.run(1.5, () => { for (let i = 0; i < Pool.n; i++) Pool.vx[i] += (230 - Pool.vx[i]) * .1; }); assert.ok(J.cx > x + 25, 'treibt mit: ' + (J.cx - x));
  let side = 0; const own = J.solid.load; J.solid.load = (m, at) => { side += m * (at - J.cx); own(m, at); }; const b = Blobs.add(new Blob(J.cx + J.w * .3, J.top(J.cx + J.w * .3) - 24, 26, [1, 0, 0])); b.think = 1e9; g.run(1); assert.ok(side > 0, 'der Klecks drückt rechts: ' + side);
  const h = quiet(1280, 800), q = h.T.Jelly; let low = 0; h.run(.6, () => { q.load(2400, q.cx + q.w * .4); q.load(2400, q.cx + q.w * .4); low = Math.max(low, q.a); }); assert.ok(low > .02, 'und die schwere Seite sinkt: ' + low);
});

test('Er schiebt Wasser: Wer ihn hineindrückt, macht Wellen', () => {
  const g = quiet(1280, 800), { Jelly: J, Pool } = g.T, at = () => Pool.surface(J.cx + J.w / 2 + 40), calm = at(); let up = 0; J.put(J.cx, J.cy - 170); g.run(1.6, () => { up = Math.max(up, Math.abs(at() - calm)); }); assert.ok(up > 9, 'Welle daneben: ' + up);
});

test('Er bleibt im Bild und richtet sich immer wieder auf, auch beim Schütteln, Neigen und auf dem Kopf', () => {
  for (const [w, h] of [[375, 760], [812, 375]]) {
    const g = quiet(w, h, .4), { Jelly: J, Tilt, Store } = g.T; Store.data.settings.tilt = true; const ok = () => { assert.ok([J.cx, J.cy, J.a, J.fx, J.fy, J.va].every(Number.isFinite)); assert.ok(J.cx > J.h * .4 && J.cx < w - J.h * .4 && J.cy > -J.w && J.cy < h - J.h * .4, 'im Bild: ' + [J.cx, J.cy, J.a]); };
    g.run(3, i => { if (i % 14 === 0) Tilt.push(i % 28 ? 6000 : -6000, i % 42 ? -4000 : 5000); ok(); }); assert.ok(!J.gone);
    Tilt.raw = [.95, .3]; g.run(3, ok); if (w > 500) { let edge = w; for (let x = w - 6; x > 0 && g.T.Pool.surface(x) < h * .6; x -= 6) edge = x; assert.ok(J.cx + J.w / 2 > Math.min(edge, w * .6) - 90 && J.cx > w * .3, 'schwimmt an der Kante des Wassers, das jetzt rechts steht: ' + [J.cx, edge]); }
    Tilt.raw = [0, -1]; g.run(5, ok); assert.ok(J.cy < h * .62, 'auf dem Kopf schwimmt er oben: ' + J.cy); assert.ok(!J.gone); Tilt.raw = [0, 1]; g.run(6, ok); assert.ok(J.cy > h * .35 && !J.gone, 'und wieder zurück: ' + J.cy); assert.ok(Math.cos(J.a) > .97, 'die Schrift ist wieder lesbar: ' + J.a);
    J.put(w / 2, h * .3); J.body.a = 3; g.run(6, ok); assert.ok(Math.cos(J.a) > .97, 'auch verkehrt herum hineingefallen dreht er sich um: ' + J.a);
  }
});

test('Ein Strahl trifft auch die gekippte Taste, „Weniger Bewegung“ lässt sie liegen', () => {
  const g = menu(), { Ledges, Fluid } = g.T, o = { x: 100, y: 200, w: 80, h: 6, r: 30, a: .25 }, out = [0, 0];
  for (const x of [15, 40, 100, 150, 190]) { const y = Ledges.height(o, x); assert.ok(y !== null && Math.abs(Fluid.gap(o, x, y, out)) < .6, 'Oberkante bei ' + x + ': ' + [y, Fluid.gap(o, x, y, out)]); } assert.equal(Ledges.height(o, 300), null); assert.ok(Ledges.height(o, 160) > Ledges.height(o, 40) + 20);
  const q = start({ width: 375, height: 760 }); q.stop(); q.T.Store.data.settings.calm = true; q.T.Menu.layout(); const y = q.T.Jelly.cy; for (let i = 0; i < 120; i++) q.T.advance(1 / 60); assert.equal(q.T.Jelly.cy, y); assert.equal(q.T.Jelly.a, 0);
});

test('Die Schrift klebt am Knopf: Kein weicher Übergang lässt sie beim Fallen hinterherhängen', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8'), own = css.match(/#bPlay \{[^}]*\}/g).join(' '); assert.match(own, /transition: none/);      // für alle anderen Tasten gilt „transform .1s“
  const g = menu(375, 760), { Jelly: J, Pool } = g.T; Pool.fill(200); g.run(5); J.put(J.cx, 90); let fast = 0, far = 0;
  g.run(1.2, () => { J.words(); fast = Math.max(fast, J.fy); const [x, y] = g.el('bPlay').style.transform.match(/-?[\d.]+(?=px)/g).map(Number), [u, v] = g.el('plText').style.transform.match(/-?[\d.]+(?=px)/g).map(Number); far = Math.max(far, Math.abs(J.home + y + v - J.cy), Math.abs(J.homeX + x + u - J.cx)); });
  assert.ok(fast > 300, 'er fällt: ' + fast); assert.ok(far < 16, 'und die Schrift bleibt im Glas: ' + far);
});
