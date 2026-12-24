'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'reagenz-sortierer-v2', save = d => ({ [KEY]: JSON.stringify({ v: 2, current: { level: 1 }, ...d }) });
const play = async g => { const { Game } = g.T; for (const m of (r => r.ok ? r : g.T.solve(Game.tubes, 60000))(g.T.shortest(Game.tubes, 40000)).path) { if (m.a === m.b) Game.spin(m.a); else { Game.tap(m.a); Game.tap(m.b); } while (g.T.pours.length || g.T.transfers.length) await wait(1); } assert.ok(Game.won); };

test('Münzen: erster Sieg, Serie, Wiederholung mit Tagesgrenze, Engine, Nachzahlung', async t => {
  const g = start(), { Wallet, Game, Store, Screens } = g.T; t.after(() => g.stop()); g.WS.speed(10);
  await play(g); assert.equal(Wallet.data.coins, 50); assert.equal(Game.prize.coins, 50);
  Game.next(); await play(g); assert.equal(Wallet.data.coins, 102, '50 und 2 für die Serie');
  Wallet.today = () => '2030-01-01';
  for (let i = 0; i < 12; i++) { Screens.playLevel(1); Game.restart(); if (Game.won) Game.open({ level: 1, free: 'replay' }); await play(g); }
  assert.equal(Wallet.data.coins, 152, '10 mal 5, danach nichts');
  Wallet.today = () => '2030-01-02'; Game.open({ level: 1, free: 'replay' }); await play(g); assert.equal(Wallet.data.coins, 157);
  Game.load(); await g.WS.autoplay({ delay: 0 }); assert.equal(Wallet.data.coins, 157, 'Engine verdient nichts');
  g.WS.load(5); await play(g); assert.equal(Wallet.data.coins, 157, 'frei geladene Level auch nicht'); assert.equal(Store.data.results[5], undefined);
  const old = start({ storage: save({ current: { level: 3 }, max: 3, results: { 1: { moves: 5, stars: 3 }, 2: { moves: 9, stars: 1, engine: true } } }) }); old.stop();
  assert.equal(old.T.Wallet.data.coins, 50, 'früher Gelöstes wird einmal nachbezahlt');
});

test('Boni kosten nur, wenn sie wirken; leer wird angeboten; frei geladen kostenlos', async t => {
  const g = start(), { Wallet, Game } = g.T, bag = () => ({ ...Wallet.data.bag }); t.after(() => g.stop()); g.WS.speed(10);
  g.el('bUndo').onclick(); g.el('bRestart').onclick(); assert.deepEqual(bag(), { undo: 5, hint: 3, restart: 3, extra: 1 }, 'ohne Zug kostet nichts etwas');
  const m = g.WS.legalMoves()[0], step = async () => { Game.tap(m.from); Game.tap(m.to); while (g.T.pours.length) await wait(1); };
  await step(); g.el('bUndo').onclick(); assert.equal(bag().undo, 4); while (g.T.transfers.length) await wait(1);
  await step(); g.el('bRestart').onclick(); assert.equal(bag().restart, 2); assert.equal(Game.hist.length, 0);
  g.el('bHint').onclick(); while (!Game.hint) await wait(1); assert.equal(bag().hint, 2); g.el('bHint').onclick(); await wait(5); assert.equal(bag().hint, 2, 'derselbe sichtbare Tipp kostet nur einmal');
  g.el('bExtra').onclick(); assert.equal(bag().extra, 0); assert.ok(Game.extra); g.el('bExtra').onclick(); assert.equal(bag().extra, 0);
  await step(); Wallet.data.bag.undo = 0;
  g.el('bUndo').onclick(); assert.ok(g.el('vAsk').classList.contains('on')); assert.equal(g.el('bAskNo').hidden, true); g.el('bAskYes').onclick(); await wait(2); assert.equal(Game.hist.length, 1, 'ohne Münzen kein Zug zurück');
  Wallet.earn(20); g.el('bUndo').onclick(); g.el('bAskNo').onclick(); await wait(2); assert.equal(Wallet.data.coins, 20);
  g.el('bUndo').onclick(); g.el('bAskYes').onclick(); await wait(2); assert.equal(Wallet.data.coins, 5); assert.equal(bag().undo, 0); assert.equal(Game.hist.length, 0);
  g.WS.loadPosition('4:0011/1100//'); const n = g.WS.legalMoves()[0]; await g.WS.move(n.from, n.to); g.WS.stop(); g.el('bUndo').onclick(); assert.equal(Game.hist.length, 0); assert.equal(bag().undo, 0);
  g.T.Screens.go('shop'); g.T.Screens.reveal(); assert.equal(Wallet.rows.undo.buy.disabled, true); assert.equal(Wallet.buy('undo'), false); assert.equal(Wallet.data.coins, 5);
});

test('Tägliche Belohnung: Reihe, ausgelassene Tage, zurückgestellte Uhr', () => {
  const g = start(), { Wallet, Store } = g.T; g.stop();
  let day = '2030-03-01'; Wallet.today = () => day;
  assert.ok(Wallet.gift()); Wallet.take(); assert.equal(Wallet.data.coins, 30); assert.equal(Wallet.take(), ''); assert.equal(Wallet.data.coins, 30);
  day = '2030-02-10'; assert.equal(Wallet.gift(), false); assert.equal(Wallet.take(), '');
  day = '2030-03-02'; Wallet.take(); assert.deepEqual([Wallet.data.coins, Wallet.data.bag.hint, Wallet.data.step], [60, 4, 2]);
  day = '2030-03-20'; assert.equal(Wallet.step(), 1); Wallet.take(); assert.equal(Wallet.data.step, 2);
  for (const d of ['21', '22', '23', '24']) { day = '2030-03-' + d; Wallet.take(); } assert.equal(Wallet.data.step, 6);
  day = '2030-03-25'; assert.match(Wallet.take(), /Skin/); assert.equal(Store.data.own.length, 1); assert.equal(Wallet.data.step, 0);
  g.T.Screens.go('menu'); Wallet.openDaily(); assert.equal(g.T.Gift.phase, 'rest');
  for (const p of Object.values(g.T.PARTS)) if (p.price && !g.T.Look.owns(p.id)) Store.data.own.push(p.id);
  Wallet.data.step = 6; day = '2030-03-26'; const was = Wallet.data.coins; Wallet.take(); assert.equal(Wallet.data.coins, was + 300);
});

test('Skins: anprobieren, kaufen, Looks, Würfeln, kaputter Spielstand', () => {
  const g = start({ storage: save({ wallet: { coins: 1000, bag: { undo: -3, hint: 'x', restart: 2 } }, own: ['glass.kelch', 'rim.gibtsnicht', 7, 'glass.kelch', '__proto__'], look: { glass: 'kelch', rim: 'gold', cap: 'constructor', back: null }, looks: [{ name: 'Ä'.repeat(40), look: { glass: 'kristall' } }, 5] }) });
  const { Look, Store, Wallet, Screens, Flows } = g.T; g.stop();
  assert.deepEqual(Store.data.own, ['glass.kelch']); assert.deepEqual([Store.data.look.glass, Store.data.look.rim, Store.data.look.cap], ['kelch', 'rund', 'korken']); assert.equal(Store.data.looks[0].look.glass, 'klar'); assert.equal(Store.data.looks[1], null); assert.deepEqual(Wallet.data.bag, { undo: 0, hint: 0, restart: 2, extra: 0 });
  Screens.go('look'); Screens.reveal();
  Look.wear('rim', 'gold'); assert.equal(Look.of('rim'), 'gold'); assert.equal(Store.data.look.rim, 'rund'); Look.wear('cap', 'stein'); assert.equal(g.el('bLkBuy').disabled, true, '350 und 700 sind zu viel'); Look.buy(); assert.equal(Wallet.data.coins, 1000);
  Look.wear('cap', 'korken'); Look.buy(); assert.equal(Wallet.data.coins, 650); assert.equal(Store.data.look.rim, 'gold'); assert.ok(Look.owns('rim.gold'));
  Look.wear('back', 'all'); Screens.back(); Screens.reveal(); assert.equal(Look.of('back'), 'nacht', 'Anprobiertes bleibt in der Umkleide'); 
  Look.edit(1); g.el('kName').value = 'Größe 1'; g.el('bKSave').onclick(); assert.deepEqual(g.T.Store.readCode(Store.write()), Store.data, 'Umlaute überstehen das Sichern');
  for (let i = 0; i < 20; i++) { Look.dice(); for (const s of Object.keys(Store.data.look)) assert.ok(Look.owns(s + '.' + Store.data.look[s])); }
});

test('Alle Paare von Teilen zeichnen fehlerfrei, auch bunt gemischt', () => {
  const g = start(), { SLOTS, PARTS, Store, Look, Screens, Game } = g.T; g.stop();
  Store.data.own = Object.values(PARTS).filter(p => p.price).map(p => p.id);
  g.WS.loadPosition('4:000/0111/L11222/2/V/F0/'); Game.sel = -1;
  const slots = Object.keys(SLOTS); let n = 0;
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) for (const a of SLOTS[slots[i]].parts) for (const b of SLOTS[slots[j]].parts) {
    Object.assign(Store.data.look, Look.fresh(), { [slots[i]]: a[0], [slots[j]]: b[0] }); Look.apply();
    Screens.stack = [n % 3 ? 'game' : 'menu']; Screens.seen = Screens.now; if (n % 20 === 0) g.T.burstConfetti(); if (!g.T.pours.length && n % 3) { const m = g.WS.legalMoves()[0]; if (m && m.from !== m.to) Game.pour(m.from, m.to, m.amount); else Game.reset(), Game.build(); }
    g.T.advance(.04); n++;
  }
  assert.ok(n > 500); Store.data.wild = true; const kinds = new Set(g.T.glasses.map(x => Look.of('glass', x))); assert.ok(kinds.size >= 4); g.T.advance(.02);
});

test('In jeder Palette bleiben alle Farben unterscheidbar', () => {
  const g = start(), { Look, COLORS, COLOR_NAMES, channels } = g.T; g.stop();
  const lab = hex => { const [r, gg, b] = channels(hex).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), l = Math.cbrt(.4122 * r + .5363 * gg + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * gg + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * gg + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
  const min = n => { let d = 9, who = ''; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const a = lab(COLORS[i]), b = lab(COLORS[j]), x = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (x < d) { d = x; who = COLOR_NAMES[i] + '/' + COLOR_NAMES[j]; } } return [d, who]; };
  const base = [min(12)[0], min(24)[0]];
  for (const key of ['pastell', 'kontrast']) { Look.shade(key); for (const c of COLORS) assert.match(c, /^#[0-9a-f]{6}$/); assert.ok(min(12)[0] > base[0] * .7, key + ' ' + min(12)); assert.ok(min(24)[0] > base[1] * .7, key + ' ' + min(24)); }
  Look.shade('standard'); assert.equal(min(24)[0], base[1]);
});

test('Gespeicherter Look übersteht das Neuladen, jeder Hintergrund auch', () => {
  const first = start(); first.stop();
  for (const [key] of first.T.SLOTS.back.parts) { const g = start({ storage: save({ own: ['back.' + key], look: { back: key } }) }); g.stop(); g.T.advance(.02); assert.equal(g.T.Look.of('back'), key); }
});

test('Fläschchen: jeder Tag öffnet sich mit Bildern, gutgeschrieben wird genau einmal, auch bei schnellem Tippen oder Abbruch', () => {
  const g = start(), { Wallet, Gift, Store, Settings, DAILY } = g.T; g.stop(); let day = 1; Wallet.today = () => '2030-05-' + String(day).padStart(2, '0');
  const run = s => { for (let i = 0; i < s * 60; i++) g.T.advance(1 / 60); };
  for (; day <= 7; day++) {
    const coins = Wallet.data.coins, own = Store.data.own.length, d = DAILY[day - 1]; g.el('bGift').onclick(); assert.equal(Gift.phase, 'wait'); assert.equal(Gift.day, day - 1); run(1);
    g.el('dStage').onclick(); g.el('bDaily').onclick(); assert.equal(Gift.phase, 'shake', 'doppelt getippt schließt nicht'); assert.equal(Wallet.data.coins, coins + (d.coins || 0), 'sofort gutgeschrieben'); assert.equal(Store.data.own.length, own + (d.skin ? 1 : 0));
    run(1); assert.equal(Gift.phase, 'open'); assert.ok(Gift.drops.length > 20, 'Farbe spritzt'); assert.equal(Gift.cards.length, Gift.loot.length); run(3); assert.equal(Gift.phase, 'done'); assert.equal(Gift.drops.length, 0); assert.match(g.el('dText').textContent, /Gehört dir! .+ gibt es in .*\d+ Min\./);
    g.el('bDaily').onclick(); assert.ok(!g.el('vDaily').classList.contains('on')); assert.equal(Wallet.data.coins, coins + (d.coins || 0));
  }
  day = 7; Wallet.openDaily(); assert.equal(Gift.phase, 'rest'); assert.equal(Gift.now, 7, 'am siebten Tag ist die Reihe voll'); g.el('vDaily').classList.remove('on'); run(.1); assert.equal(Gift.on, false);
  day = 9; const was = Wallet.data.coins; Wallet.openDaily(); Gift.press(); g.el('vDaily').classList.remove('on'); run(2); assert.equal(Wallet.data.coins, was + 30, 'geschlossen während es rüttelt: nichts verloren'); assert.equal(Wallet.gift(), false);
  Settings.toggle('calm'); day = 10; Wallet.openDaily(); Gift.press(); assert.equal(Gift.phase, 'done', 'ohne Bewegung sofort offen'); assert.equal(Gift.drops.length, 0);
});

test('Die Uhr ging einmal vor: morgen gibt es wieder ein Geschenk, nicht erst in Jahren', () => {
  const morgen = new Date(Date.now() + 864e5 * 1.5), g = start({ storage: save({ wallet: { coins: 5, day: '2099-01-01', step: 3, repeatDay: '2099-01-01', repeats: 10 } }) }), { Wallet } = g.T; g.stop(); const p = v => String(v).padStart(2, '0');
  assert.equal(Wallet.data.day, Wallet.today()); assert.equal(Wallet.data.repeatDay, Wallet.today()); assert.equal(Wallet.gift(), false, 'heute nicht noch eins'); Wallet.today = () => morgen.getFullYear() + '-' + p(morgen.getMonth() + 1) + '-' + p(morgen.getDate()); assert.ok(Wallet.gift()); Wallet.take(); assert.ok(Wallet.data.coins > 5);
});
test('Bleibt das Fenster mit dem Geschenk über Mitternacht offen, steht das nächste Fläschchen da', () => {
  const g = start(), { Wallet, Gift } = g.T; g.stop(); let day = '2030-05-01'; Wallet.today = () => day; Wallet.take(); Wallet.openDaily(); assert.equal(Gift.phase, 'rest'); day = '2030-05-02'; Gift.minute = 'alt'; g.T.advance(1 / 60); assert.equal(Gift.phase, 'wait'); assert.equal(Gift.day, 1);
});
