// Freies Mischlabor: Rohr, Kippen, Überlaufen, Glas tauschen, Größe
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { start } = require('./harness');

function lab(ml = 500, shape = 'klar') {
  const g = start(), { Mixer, Screens } = g.T; g.stop();
  Screens.go('mixer'); Screens.reveal(); if (!Mixer.glass) { Mixer.draft = { ml, shape }; Mixer.take(); }
  const run = sec => { for (let i = 0; i < sec * 60; i++) g.T.advance(1 / 60); };
  return { g, Mixer, run, all: () => Mixer.sum(Mixer.glass.parts), fill(k, sec) { Mixer.choose(k); Mixer.flow(true); run(sec); Mixer.flow(false); run(1); } };
}

test('Farbe läuft nur bei gedrücktem Knopf und wird sofort eine einzige Mischung', () => {
  const { Mixer, run, all, fill } = lab(); run(1); assert.equal(all(), 0);
  fill(0, 1.5); const a = all(); assert.ok(a > 100 && a < 300, String(a)); run(1); assert.equal(all(), a, 'Hahn zu');
  assert.equal(Mixer.name(Mixer.glass.parts), 'Rot'); fill(1, 1.5); assert.equal(Mixer.g.layers.length, 1, 'keine Schichten'); assert.ok(Math.abs(Mixer.g.layers[0].v - Mixer.units) < 1e-9);
  assert.equal(Mixer.name(Mixer.glass.parts), 'Orange'); assert.match(Mixer.words(), /ml Orange: \d+ % (Rot|Gelb), \d+ % (Rot|Gelb)/);
  assert.equal(Mixer.name([0, 1, 1, 0, 0]), 'Grün'); assert.equal(Mixer.name([1, 0, 0, 9, 0]).length > 0, true);
});

test('Kippen: ein bisschen oder alles, Verhältnis bleibt gleich', () => {
  const { Mixer, run, all, fill } = lab(400); fill(0, 1.6); fill(2, .8);
  const v = all(), part = Mixer.glass.parts[0] / v;
  Mixer.tilt(.2); run(1); assert.equal(all(), v, 'wenig geneigt bleibt alles drin');
  Mixer.tilt(.72); run(1.2); Mixer.tilt(0); run(2); const rest = all(); assert.ok(rest > 5 && rest < v - 5, rest + ' von ' + v); assert.ok(Math.abs(Mixer.glass.parts[0] / rest - part) < 1e-9); assert.equal(Mixer.g.th, Mixer.g.th); assert.equal(Mixer.ang, 0);
  Mixer.tilt(-.72); run(.3); Mixer.tilt(0); run(2); assert.equal(Mixer.ang, 0);
  Mixer.pour(); run(8); assert.equal(all(), 0, 'alles weg'); assert.equal(Mixer.empty, false); assert.equal(Mixer.ang, 0, 'steht wieder');
  Mixer.undo(); assert.ok(all() > 0);
});

test('Jede Form lässt sich in beide Richtungen ganz leeren und läuft oben über', () => {
  const g0 = start(); g0.stop();
  for (const shape of Object.keys(g0.T.SHAPES)) {
    const { Mixer, run, all, fill } = lab(100, shape); fill(2, 1.6); const cap = 100 * g0.T.SHAPES[shape].brim / 4;
    assert.ok(all() <= cap + .5 && all() > 95, shape + ' ' + all()); assert.ok(Mixer.g.layers.length === 1);
    Mixer.pour(); if (shape.length % 2) Mixer.want = -1; run(8); assert.equal(all(), 0, shape);
  }
});

test('Glas austauschen, Regal, Größe, Speichern', () => {
  const { g, Mixer, run, all, fill } = lab(200); const small = Mixer.s; fill(3, .6); const v = all();
  Mixer.ask(); Mixer.draft.ml = 1000; Mixer.draft.shape = 'erlen'; Mixer.take(); run(1); assert.equal(all(), 0); assert.ok(Mixer.s > small, 'großes Glas ist größer zu sehen'); assert.equal(Mixer.g.shape, 'erlen'); assert.equal(Mixer.data.shelf.length, 1);
  Mixer.fetch(0); assert.equal(all(), v); assert.equal(Mixer.glass.ml, 200); assert.equal(Mixer.data.shelf.length, 0, 'leeres Glas wird nicht aufgehoben');
  const { Store, Screens } = g.T, copy = Store.readCode(Store.write()); assert.deepEqual(copy.lab, Store.data.lab);
  Mixer.flow(true); run(.2); Screens.go('shop'); Screens.reveal(); assert.equal(Mixer.open, false, 'beim Verlassen geht der Hahn zu');
  assert.deepEqual(Mixer.clean({ glass: { ml: 1e9, shape: '__proto__' }, shelf: [1, null, { ml: 5, shape: 'klar', parts: [9e9] }] }), { glass: null, shelf: [{ ml: 100, shape: 'klar', parts: [0, 0, 0, 0, 0] }] });
  assert.deepEqual(Mixer.clean([1, 2]), { glass: null, shelf: [] });
});
