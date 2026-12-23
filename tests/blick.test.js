'use strict';
/* Was ein Spieler sieht: scharf, nichts verdeckt, kein verlorener Tipp */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const { start } = require('./harness');
const css = fs.readFileSync('src/style.css', 'utf8');

test('Sortieren: Ein Tipp auf ein Glas, das noch gießt, geht nicht verloren', () => {
  const g = start({ width: 390, height: 780 }), { Game, Screens, Coach, solve } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('game'); Screens.reveal();
  const path = solve(Game.tubes, 40000).path, at = m => Array.isArray(m) ? m : [m.a, m.b]; assert.ok(path.length > 2);
  for (const m of path) { const [a, b] = at(m); Game.tap(a); Game.tap(b); for (let i = 0; i < 3; i++) g.T.advance(1 / 60); }      // viel schneller, als die Gläser gießen
  for (let i = 0; i < 60 * 40 && !Game.won; i++) g.T.advance(1 / 60);
  assert.ok(Game.hist.length >= Math.min(3, path.length), 'gemerkte Tipps wurden ausgeführt: ' + Game.hist.length); assert.equal(Game.late.length, 0, 'nichts bleibt hängen');
  Game.late = [1, 2]; Game.reset(); assert.equal(Game.late.length, 0, 'ein neues Level fängt sauber an');
});

test('Tutorial: Am Handy rücken die Gläser einmal unter die Karte und springen dann nicht mehr', () => {
  const g = start({ width: 390, height: 780 }), { Coach, Screens, Game, view } = g.T; g.stop(); Screens.go('game'); Screens.reveal(); Coach.tick(1); assert.ok(Coach.text, 'die Karte ist da');
  const ys = () => JSON.stringify(g.T.glasses ? g.T.glasses.map(q => [q.hx, q.hy]) : view.s), k = Coach.room(), y = ys(); assert.ok(k > 100); Coach.step(); Coach.tick(1); assert.equal(Coach.room(), k); assert.equal(ys(), y); Coach.skip(); assert.equal(Coach.room(), k); assert.equal(ys(), y, 'auch nach dem Überspringen');
  Game.session++; assert.equal(Coach.room(), 0, 'im nächsten Level ist der Platz wieder frei');
  const h = start({ width: 1280, height: 800 }); h.stop(); h.T.Screens.go('game'); h.T.Screens.reveal(); h.T.Coach.tick(1); assert.equal(h.T.Coach.room(), 0, 'am Computer ist genug Platz');
});

test('Becken: so fein gerechnet, wie es auf dem Schirm steht, aber nie mehr, als das Gerät schafft', () => {
  const g = start({ width: 1280, height: 800 }), { Gpu, Pace, view } = g.T; g.stop(); Pace.level = 0; view.dpr = 1;
  assert.equal(Gpu.zoom(1.55, 360, 560), 1.55, 'vergrößertes Spielfeld: jeder Bildpunkt wird gerechnet'); assert.ok(Gpu.zoom(2.5, 1920, 1080) < 1.2, 'riesige Fläche bleibt bezahlbar');
  view.dpr = 3; assert.ok(Gpu.zoom(3, 390, 780) >= 2, 'am Handy nie gröber als früher'); Pace.level = 2; assert.ok(Gpu.zoom(3, 390, 780) >= 2 && Gpu.zoom(3, 390, 780) < 3);
});

test('Knöpfe behalten unter der Maus ihre Farbe, Preise tragen eine Münze', () => {
  assert.match(css, /:where\(button\):hover/); assert.doesNotMatch(css, /\n\s*button:hover \{/); assert.match(css, /\.pay::after/); assert.match(css, /#coach \{[^}]*background: #fbfaff/, 'die Karte ist deckend');
  for (const f of ['wallet', 'skins', 'river']) assert.doesNotMatch(fs.readFileSync('src/' + f + '.js', 'utf8'), /' ●'/, f);
});

test('Farbinsel: runder Umriss, die Oberseite ist überall eindeutig', () => {
  const g = start(), { Isle, LAND } = g.T; g.stop(); let last = null;
  for (let x = 64; x < 321; x++) { const y = Isle.top(x); assert.ok(Number.isFinite(y), 'bei ' + x); if (last !== null) assert.ok(Math.abs(y - last) < 3.2, 'kein Knick bei ' + x); last = y; }
  for (let i = 0; i < LAND.length; i++) { const a = LAND[i], b = LAND[(i + 1) % LAND.length], c = LAND[(i + 2) % LAND.length]; let t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); t = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); assert.ok(t < .75, 'glatt an Stelle ' + i + ': ' + t.toFixed(2)); }
});
