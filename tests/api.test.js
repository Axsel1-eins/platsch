'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));
const nextWin = WS => new Promise(r => { const off = WS.on('win', e => { off(); r(e); }); });

test('Auslesen liefert Kopien, ungültige Züge nennen den Grund', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  WS.loadPosition('4:0011/1100/2222//');
  const s = WS.state();
  s.tubes[0].length = 0; s.history.push(1);
  assert.equal(WS.exportPosition(), '4:0011/1100/2222//');
  assert.throws(() => { WS.move = 1; });
  for (const [a, b, code] of [[0, 9, 'bad-index'], ['0', 1, 'bad-index'], [NaN, 1, 'bad-index'], [0, 0, 'same-tube'], [3, 0, 'empty-source'], [2, 3, 'tube-done'], [0, 1, 'target-full']])
    await assert.rejects(WS.move(a, b), { code });
  const p = WS.move(0, 3);
  await assert.rejects(WS.move(0, 4), { code: 'busy' });
  const other = WS.move(1, 4);                             // unbeteiligte Gläser dürfen gleichzeitig
  assert.deepEqual(WS.state().busy, [0, 1, 3, 4]);
  assert.equal((await p).amount, 2); await other;
  await assert.rejects(WS.move(0, 3), { code: 'color-mismatch' });
  assert.deepEqual(WS.state().busy, []);
});

test('Alle legalMoves sind ausführbar', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  WS.speed(10); WS.load(6);
  for (let i = 0; i < 12; i++) {
    const m = WS.legalMoves(); if (!m.length) break;
    const x = m[i * 7 % m.length], r = await WS.move(x.from, x.to);
    assert.equal(r.amount, x.amount); assert.equal(WS.state().moves, i + 1);
  }
});

test('Falsche Eingaben werden sauber abgelehnt', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  const before = WS.exportPosition();
  for (const f of [() => WS.load(0), () => WS.load('3'), () => WS.load(1.5), () => WS.loadPosition('quatsch'), () => WS.loadPosition('4:0000/'), () => WS.next(), () => WS.attachEngine({}), () => WS.speed('x'), () => WS.on('gibtsnicht', () => 1), () => WS.on('win')])
    assert.throws(f, { name: 'WaterSortError' });
  await assert.rejects(WS.solve({ limit: 'viel' }), { code: 'bad-argument' });
  for (const u of ['x', 'http://127.0.0.1:1', 'ws://example.com', 'ws://127.0.0.1.example.com:80', 'ws://user:pw@127.0.0.1:9', 'wss://10.0.0.1'])
    await assert.rejects(WS.connectEngine(u), { code: 'bad-address' });
  assert.equal(WS.exportPosition(), before);
});

test('Freies Laden lässt den Fortschritt unberührt, Laden während des Gießens bricht sauber ab', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  const m = WS.legalMoves()[0]; await WS.move(m.from, m.to);
  const mine = WS.exportPosition();
  WS.load(30);
  const k = WS.legalMoves()[0], failed = assert.rejects(WS.move(k.from, k.to), { code: 'cancelled' });
  WS.load();
  await failed;
  assert.equal(WS.exportPosition(), mine); assert.equal(WS.state().level, 1); assert.equal(WS.state().mode, 'campaign');
});

test('Autoplay löst, schaltet weiter und merkt sich die Hilfe', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  const seen = [], count = n => seen.filter(x => x === n).length;
  for (const n of ['levelStart', 'move', 'pourEnd', 'tubeDone', 'win']) WS.on(n, () => seen.push(n));
  WS.on('move', () => { throw new Error('Absicht: Fehler im Empfänger'); });
  WS.speed(10);
  const r = await WS.autoplay({ delay: 0 });
  assert.equal(r.status, 'won'); assert.equal(count('win'), 1); assert.equal(count('tubeDone'), 3);
  assert.equal(count('move'), r.moves); assert.equal(count('pourEnd'), r.moves);
  assert.equal(g.T.Store.data.results[1].moves, r.moves); assert.equal(g.T.Store.data.results[1].engine, true);
  WS.next(); assert.equal(WS.state().level, 2);
  WS.loadPosition('4:0101/1010');
  assert.equal((await WS.solve()).status, 'unsolvable'); assert.ok(WS.state().stuck);
  WS.loadPosition('4:0101/1010/');
  const a = WS.autoplay({ delay: 5000 }); assert.ok(WS.stop()); assert.equal((await a).status, 'stopped');
});

test('Selbst gelöstes Level zählt nicht als Engine-Lösung', async t => {
  const g = start(), { Game } = g.T; t.after(() => g.stop());
  g.WS.speed(10);
  for (const m of g.T.solve(Game.tubes, 9999).path) { Game.tap(m.a); Game.tap(m.b); while (g.T.pours.length) await wait(1); }
  assert.equal(g.T.Store.data.results[1].engine, false);
});

test('JavaScript-Beispiel-Engine löst 20 Level nur über die API', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  WS.speed(10);
  const code = fs.readFileSync(path.join(__dirname, '..', 'engines', 'beispiel-engine.js'), 'utf8');
  // gleiche Engine, nur ohne die Pause zwischen den Zügen
  new Function('window', code)({ WaterSort: { attachEngine: e => WS.attachEngine(e, { delay: 0 }) } });
  for (let l = 2; l <= 40; l += 2) { const won = nextWin(WS); WS.load(l); assert.equal((await won).level, l); }
});

test('Hängende, fehlerhafte und schummelnde Engines schaden nicht', async t => {
  const g = start(), { WS } = g; t.after(() => g.stop());
  const before = WS.exportPosition(), o = { timeout: 80, delay: 0 };
  assert.equal((await WS.attachEngine({ nextMove: () => new Promise(() => {}) }, o).finished).reason, 'error');
  assert.equal((await WS.attachEngine({ nextMove() { throw new Error('kaputt'); } }, o).finished).reason, 'error');
  const errors = [];
  assert.equal((await WS.attachEngine({ nextMove(s, e) { if (e) errors.push(e.code); s.tubes.length = 0; return { from: 0, to: 0 }; } }, o).finished).reason, 'invalid-moves');
  assert.deepEqual(errors, ['same-tube', 'same-tube']);
  assert.equal((await WS.attachEngine({ nextMove: () => 'unsinn' }, o).finished).reason, 'invalid-moves');
  let asked = 0;
  WS.attachEngine({ nextMove() { asked++; return null; } }, o); await wait(60);
  assert.equal(asked, 1, 'nach „kein Zug“ wird für dieselbe Stellung nicht erneut gefragt'); WS.stop();
  assert.equal(WS.exportPosition(), before);
  let first = true;                                        // Antwort auf eine veraltete Stellung wird verworfen
  WS.attachEngine({ async nextMove() { if (first) { first = false; await wait(40); return { from: 0, to: 3 }; } return null; } }, { timeout: 500, delay: 0 });
  await wait(10); WS.load(3); const p = WS.exportPosition(); await wait(100); assert.equal(WS.exportPosition(), p);
});

test('Python-Engine: Rückfrage, Verbindung, 7 Level, Abbruch', async t => {
  const g = start(), { WS } = g, port = 18000 + process.pid % 2000, url = 'ws://127.0.0.1:' + port;
  t.after(() => g.stop());
  const no = assert.rejects(WS.connectEngine(url), { code: 'denied' });
  g.el('bAskNo').onclick(); await no;
  const py = spawn('python', ['-I', path.join(__dirname, '..', 'engines', 'beispiel_engine.py'), String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => py.kill());
  await new Promise((r, f) => { py.stdout.once('data', r); py.once('error', f); });
  WS.speed(10);
  const c = WS.connectEngine(url, { delay: 0 });
  assert.ok(g.el('vAsk').classList.contains('on')); g.el('bAskYes').onclick(); await c;
  for (const l of [1, 9, 15, 22, 29, 36, 50]) { const won = nextWin(WS); WS.load(l); assert.equal((await won).level, l); }
  assert.equal(g.el('tEngine').textContent, 'Python-Engine');
  py.kill(); await wait(400);
  assert.equal(g.T.Runner.cur, null);
  const c2 = assert.rejects(WS.connectEngine(url), { code: 'no-connection' }); g.el('bAskYes').onclick(); await c2;
});

test('Alter Spielstand wird übernommen, kaputter oder gesperrter Speicher stört nicht', () => {
  const old = JSON.stringify({ level: 7, sound: false, extra: true, moves: [[0, 99]] });
  let g = start({ storage: { 'reagenz-sortierer-v1': old } });
  assert.equal(g.WS.state().level, 7); assert.equal(g.T.Game.extra, true); assert.equal(g.WS.state().moves, 0); assert.equal(g.T.Store.data.sound, false);
  assert.equal(JSON.parse(g.storage['reagenz-sortierer-v2']).current.level, 7); g.stop();
  for (const bad of ['{', 'null', '5', '{"current":{"level":"x","moves":[["length","at"],null]},"results":{"__proto__":{"moves":1},"3":null}}']) {
    g = start({ storage: { 'reagenz-sortierer-v2': bad } }); assert.equal(g.WS.state().level, 1); g.stop();
  }
  g = start({ blocked: true }); g.WS.load(5); g.WS.load(); assert.equal(g.WS.state().level, 1); g.stop();
});
