'use strict';
// Tutorial im ersten Level jedes Spiels
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness'), KEY = 'reagenz-sortierer-v2';
const open = (screen, o = {}) => { const g = start({ width: 375, height: 760, ...o }); g.stop(); const T = g.T, run = (s, each) => { for (let i = 0; i < s * 60; i++) { T.Pace.level = 0; T.advance(1 / 60); if (each) each(i); } }; T.Klecks.poster = () => {}; const go = n => { T.Screens.go(n); T.Screens.reveal(); }; if (screen) go(screen); return Object.assign(g, { run, go, say: () => g.el('coach').hidden ? '' : g.el('coText').textContent }); };
const plain = q => JSON.parse(JSON.stringify(q));

test('Sortieren, Level 1: Die Hand zeigt Zug für Zug bis zum Sieg, danach und in Level 2 ist Ruhe', () => {
  const g = open('game'), { Coach, Game, pours } = g.T; if (Game.level !== 1) Game.open({ level: 1 }); g.run(1.5);
  assert.equal(Coach.id, 'sort'); assert.match(g.say(), /oberste Farbe/); const m = Coach.move(); assert.ok(m && Game.sel < 0);
  const at = i => plain(Coach.at(i)); assert.deepEqual(plain(Coach.show().tap), at(m.a)); Game.tap(m.a); g.run(.2); assert.match(g.say(), /Jetzt tippe hierhin/); assert.deepEqual(plain(Coach.show().tap), at(m.b));
  Game.tap(m.b); g.run(4); assert.match(g.say(), /Genau so/);
  for (let i = 0; i < 40 && !Game.won; i++) { const q = Coach.move(); assert.ok(q, 'es gibt immer einen nächsten Zug'); Game.tap(q.a); Game.tap(q.b); g.run(3); }
  assert.ok(Game.won, 'die Hand führt zum Sieg'); g.run(.5); assert.equal(g.say(), ''); Game.open({ level: 2 }); g.run(1); assert.equal(g.say(), ''); assert.equal(Coach.id, '');
  Game.open({ level: 1, free: 'replay' }); g.run(1); assert.match(g.say(), /oberste Farbe/, 'im ersten Level immer');
});

test('Falsches Glas gewählt: Die Hand zeigt, wie man es zurückstellt; Überspringen und offene Fenster verstecken alles', () => {
  const g = open('game'), { Coach, Game, Screens } = g.T; if (Game.level !== 1) Game.open({ level: 1 }); g.run(1.5); const m = Coach.move(), wrong = Game.tubes.findIndex((t, i) => t.length && i !== m.a);
  Game.tap(wrong); g.run(.2); assert.deepEqual(plain(Coach.show().tap), plain(Coach.at(wrong)));
  g.el('vPause').classList.add('on'); g.run(.1); assert.equal(g.say(), ''); g.el('vPause').classList.remove('on'); g.run(.1); assert.notEqual(g.say(), '');
  g.el('coSkip').onclick(); g.run(1); assert.equal(g.say(), ''); assert.equal(g.el('coHand').style.opacity, '0');
});

test('Farbfluss und Klecks: Tutorial nur in Level 1, der nächste Schritt kommt durchs Mitspielen', () => {
  const g = open('river'), { Coach, River } = g.T; River.start(1); g.run(.5); assert.match(g.say(), /Rampe/); const h = plain(Coach.lessons.river.steps[0].hand().drag); assert.ok(h.every(p => p[0] > 0 && p[0] < 375 && p[1] > 60 && p[1] < 700), 'Hand im Bild: ' + h);
  River.strokes.push(plain(River.map.way[0])); River.lay(); g.run(.2); assert.match(g.say(), /Je weniger/); g.run(30, () => {}); assert.ok(River.won); assert.equal(g.say(), ''); River.start(2); g.run(.5); assert.equal(g.say(), '');
  const k = open('klecks'), { Klecks } = k.T; Klecks.start(1); k.run(.3); assert.match(k.say(), /Kleckse/); assert.equal(Klecks.pipes.length, 2, 'zwei Rohre mit derselben Farbe, sonst gibt es nichts zu ziehen'); k.run(4);
  const l = Klecks.list.filter(b => b.loose); assert.ok(l.length >= 2 && Math.abs(l[0].x - l[1].x) > 60); assert.ok(k.T.Coach.lessons.klecks.steps[0].hand().drag.length === 3);
  l[1].x = l[0].x; l[1].y = l[0].y - 24; k.run(.6); assert.match(k.say(), /Noch mehr/); const b = Klecks.list.reduce((a, q) => q.area > a.area ? q : a); b.area = 2700; k.run(.4); assert.match(k.say(), /zittert/); Klecks.pop(b); k.run(.3); assert.equal(k.say(), ''); assert.ok(Klecks.won);
});

test('Jedes Spiel hat ein Tutorial; Zeitrennen, Duell und Labor zeigen es einmal, die Einstellungen holen es zurück', () => {
  const g = open(null), { Coach, Screens, Store, Modes, Game } = g.T; assert.deepEqual(Object.keys(Coach.lessons), ['sort', 'mix', 'blind', 'few', 'race', 'river', 'klecks', 'isle', 'duel', 'mixer', 'build', 'edit']);
  for (const l of Object.values(Coach.lessons)) for (const s of l.steps) assert.ok(s.say.length > 10 && s.say.length < 135);
  g.go('duel'); g.run(.5); assert.match(g.say(), /gegen andere/); g.el('coNext').onclick(); g.run(.1); assert.equal(g.el('coNext').textContent, 'Los!'); g.el('coNext').onclick(); g.run(.2); assert.equal(g.say(), ''); assert.deepEqual(plain(Store.data.taught), ['duel']);
  g.go('modes'); g.run(.3); g.go('duel'); g.run(.5); assert.equal(g.say(), '', 'nur einmal'); g.el('bTeach').onclick(); g.run(.3); assert.match(g.say(), /gegen andere/);
  for (const id of ['blind', 'few']) { const q = open(null); q.T.Game.loadTrack(id); q.go('game'); q.run(1); assert.equal(q.T.Coach.id, id); const said = q.say(); q.el('coNext').onclick(); q.run(.1); assert.notEqual(q.say(), said); assert.ok(q.T.Coach.show().tap); }
  const old = start({ storage: { [KEY]: JSON.stringify({ v: 2, taught: ['duel', 'quatsch', 7], current: { level: 1 } }) } }); old.stop(); assert.deepEqual(plain(old.T.Store.data.taught), ['duel']);
});

test('Mischlabor: vom Rohr bis zur zweiten Farbe', () => {
  const g = open('mixer'), { Mixer } = g.T; g.run(.3); assert.equal(g.say(), '', 'erst wird das Glas ausgesucht'); g.el('gzYes').onclick(); g.run(.3); assert.match(g.say(), /Farbe für das Rohr/); Mixer.choose(Mixer.base === 1 ? 2 : 1); g.run(.2); assert.match(g.say(), /Halt diesen Knopf/);
});
