'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'reagenz-sortierer-v2';

test('Generator: hält Farben und Gläser ein, ist bewiesen lösbar und wiederholbar', async t => {
  const g = start(), { Craft, Position, Logic, solve } = g.T; t.after(() => g.stop());
  for (const [colors, glasses, extras, hard] of [[2, 3, false, 0], [2, 29, true, 2], [5, 7, false, 1], [5, 8, true, 1], [12, 14, true, 2], [24, 28, false, 0], [24, 29, true, 1]]) {
    Craft.set({ colors, glasses, extras, hard, seed: 77 });
    const a = await Craft.create(), T = Position.read(a.text), used = new Set(T.flat()).size;
    assert.deepEqual([used, T.length], [colors, glasses]); assert.ok(!T.some(Logic.done)); assert.equal(solve(T, 60000).path.length, a.par); assert.equal(!!T.kinds, extras);
    if (colors < 6) assert.deepEqual(await Craft.create(), a, 'gleiche Startzahl, gleiches Level');
  }
  const list = []; for (const hard of [0, 2]) { Craft.set({ colors: 7, glasses: 9, extras: false, hard, seed: 5 }); list.push((await Craft.create()).score); } assert.ok(list[0] < list[1], 'schwer ist schwerer als leicht');
});

test('Generator: Regler bleiben gültig, Abbrechen, ehrliches Scheitern', async t => {
  const g = start(), { Craft } = g.T; t.after(() => g.stop());
  Craft.set({ colors: 24 }); assert.deepEqual([Craft.colors, Craft.glasses], [24, 26]); Craft.set({ glasses: 3 }); assert.equal(Craft.glasses, 25); Craft.set({ colors: 99, glasses: 99, seed: -4 }); assert.deepEqual([Craft.colors, Craft.glasses, Craft.seed], [24, 29, 1]); Craft.set({ seed: '' }); Craft.set({ colors: 'x' }); assert.deepEqual([Craft.colors, Craft.seed], [24, 1]);
  Craft.set({ colors: 24, glasses: 25 }); const run = Craft.create(); await wait(5); Craft.press(); assert.equal(await run, null); assert.equal(Craft.busy, false); assert.equal(Craft.result, null);
  Craft.TIME = 150; assert.equal(await Craft.create(), null); assert.match(Craft.note, /Glas mehr/); assert.equal(g.el('gDone').hidden, true);
});

test('Editor: Hinweise, drei Ergebnisse, Spezialgläser, Rückgängig, Selbstsicherung', async t => {
  const g = start(), { Editor, Mine, Store, Position } = g.T; t.after(() => g.stop());
  const done = async () => { for (let i = 0; i < 400 && Editor.state === 'wait'; i++) await wait(10); return Editor.state; };
  Editor.open(null); assert.equal(Store.data.mine.length, 0, 'leeres Level wird nicht gespeichert'); assert.equal(Editor.state, 'empty');
  const put = (c, i) => { Editor.color = c; Editor.tool = 0; Editor.tap(i); };
  put(0, 0); put(0, 0); assert.match(Editor.status(), /Cyan: noch 2$/); assert.equal(Store.data.mine.length, 1); assert.equal(Editor.state, 'open');
  put(1, 0); put(1, 0); put(1, 1); put(1, 1); assert.match(Editor.status(), /noch 2/); put(0, 0); assert.equal(Editor.tubes[0].length, 4, 'volles Glas nimmt nichts'); put(0, 1); put(0, 1);
  assert.equal(await done(), 'yes'); assert.ok(Editor.par > 0); assert.equal(Store.data.mine[0].par, Editor.par);
  Editor.removeGlass(3); Editor.removeGlass(2); assert.equal(Editor.tubes.length, 2); assert.equal(await done(), 'no'); assert.equal(Store.data.mine[0].par, 0); Editor.removeGlass(0); assert.equal(Editor.tubes.length, 2);
  Editor.undo(); Editor.undo(); assert.equal(Editor.tubes.length, 4); assert.equal(await done(), 'yes');
  Editor.tool = 'L'; Editor.tap(2); assert.equal(Editor.tubes.kinds[2], 'L1'); Editor.tap(2); assert.equal(Editor.tubes.kinds[2], 'L2'); Editor.tool = 'Z'; Editor.tap(0); assert.equal(Editor.tubes.kinds[0], 'Z');
  Editor.tool = 'F'; Editor.color = 3; Editor.tap(0); assert.equal(Editor.tubes.kinds[0], 'Z', 'Filter nur, wenn der Inhalt passt'); Editor.tap(3); assert.equal(Editor.tubes.kinds[3], 'F3'); put(0, 3); assert.equal(Editor.tubes[3].length, 0);
  assert.equal(Mine.clean(Store.data.mine)[0].text, Editor.text);
  Editor.clear(); assert.equal(Editor.state, 'empty'); put(0, 0); put(5, 1); assert.equal(await Editor.repair(), true); assert.equal(Editor.missing().length, 0); assert.equal(Editor.state, 'yes');
  Editor.LIMIT = 1; Editor.open({ id: 0, name: 'x', text: '4:0123/0123/0123/0123//' }); assert.equal(await done(), 'unknown'); assert.match(Editor.status(), /Nicht entschieden/); assert.equal(g.el('bEShare').disabled, true);
  Editor.rename('  \u202eNeu\u0000 '); assert.equal(Editor.name, 'Neu');
});

test('Eigene Level spielen: kostenlos, ohne Münzen, mit Rekord, Fortschritt bleibt', async t => {
  const g = start(), { Mine, Game, Store, Wallet, Screens } = g.T; t.after(() => g.stop()); g.WS.speed(10);
  const q = Mine.add('4:0011/1100//', 3, 'Test'), before = JSON.stringify(Store.data.current);
  Screens.go('build'); Mine.play(q.text, 3, q.name, q.id); assert.equal(Game.title(), 'Test'); assert.equal(g.WS.state().level, null);
  const coins = Wallet.data.coins, path = g.T.solve(Game.tubes, 9999).path;
  for (const m of path) { Game.tap(m.a); Game.tap(m.b); while (g.T.pours.length || g.T.transfers.length) await wait(1); }
  assert.ok(Game.won); assert.equal(q.best, path.length); assert.equal(Wallet.data.coins, coins); assert.equal(JSON.stringify(Store.data.current), before);
  Game.next(); assert.equal(Screens.now, 'build'); assert.equal(Game.free, '');
  Mine.play(q.text, 3, q.name, q.id); await g.WS.autoplay({ delay: 0 }); assert.equal(q.best, path.length);
  const copy = Store.readCode(Store.write()); assert.deepEqual(copy.mine, Store.data.mine);
});

test('Teilen: Link öffnet dasselbe Level; Kaputtes, Unlösbares und Ordnerpfade bleiben draußen', async t => {
  const web = { protocol: 'https:', origin: 'https://spiel.test', pathname: '/s/', search: '', hash: '' }, g = start({ location: web }), { Share, Mine, Game, Ask } = g.T; t.after(() => g.stop());
  const text = '4:0011/1100/L1/F0/V/', link = Share.link(text, 'Größe & <b>1</b>'); assert.ok(link.startsWith('https://spiel.test/s/#level='));
  const back = Share.read(link); assert.equal(back.text, text); assert.equal(back.name, 'Größe & <b>1</b>'); assert.equal(Share.read('  4:0011/1100//  ').name, 'Geteiltes Level');
  for (const bad of ['', 'hallo', '#level=%E0%A4%A', '#level=4:0011/110//', '#level=4:0000/1111//', '#level=4:0/', '#level=4://', '#level=4M3:0011/2200//', '#level=4:Y0011/1100//', '#level=5:0011/1100//', 'x'.repeat(5000), '#level=4:' + '0011/1100/'.repeat(20)]) assert.equal(await Share.open(bad), false, bad.slice(0, 30));
  assert.equal(await Share.open('#level=4:0011/1100'), false, 'unlösbar'); assert.equal(Mine.list.length, 0);
  const o = Share.open(link); while (!Ask.cancel) await wait(1); g.el('bAskYes').onclick(); assert.equal(await o, true); assert.equal(Game.free, 'own'); assert.equal(Mine.list.length, 1);
  const again = Share.open(link); while (!Ask.cancel) await wait(1); g.el('bAskYes').onclick(); await again; assert.equal(Mine.list.length, 1, 'kein doppelter Eintrag');
  const file = start({ location: { protocol: 'file:', origin: 'null', pathname: '/C:/Users/geheim/index.html', search: '', hash: '' } }); file.stop(); assert.ok(file.T.Share.link(text, 'x').startsWith('level='));
  const visit = start({ location: { ...web, hash: '#' + Share.code(text, 'Gast') } }); t.after(() => visit.stop()); while (!visit.T.Ask.cancel) await wait(1); assert.match(visit.el('aTitle').textContent, /Gast/); visit.el('bAskNo').onclick(); await wait(3); assert.equal(visit.T.Game.free, '');
});

test('Kaputte Sammlung wird bereinigt', () => {
  const g = start({ storage: { [KEY]: JSON.stringify({ v: 2, current: { level: 1 }, mine: [{ id: 1, name: 5, text: '4:00/' }, { id: 1, text: '4:/' }, { id: 2, text: 'x' }, null, { id: 3, name: 'A'.repeat(99), text: '4:0011/1100//', par: 'x', best: -1 }, { id: 0, text: '4:/' }] }) } }); g.stop();
  assert.deepEqual(g.T.Store.data.mine, [{ id: 1, name: 'Level 1', text: '4:00/', par: 0, best: 0 }, { id: 3, name: 'A'.repeat(24), text: '4:0011/1100//', par: 0, best: 0 }]);
});
