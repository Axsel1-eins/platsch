// Die Seiten rennen/ und waffen/: Strecken und Burgen aus Nummern, alles schaffbar, Dateien passen zusammen
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const Platsch = require('../engine/platsch-engine.js'), zufall = read('src/seiten/buehne.js').match(/const Zufall[^\n]*/)[0], lade = (file, names) => new Function('Platsch', 'Math', zufall + '\n' + read('src/seiten/' + file) + '\nreturn { Zufall, ' + names + ' };')(Platsch, Object.create(Math, Object.fromEntries(Object.getOwnPropertyNames(Math).map(k => [k, { value: Math[k], writable: true }]))));
const { Burg, Gefecht, WAFFEN, ORDNUNG } = lade('burg.js', 'Burg, Gefecht, WAFFEN, ORDNUNG'), { Strecke, Rennen } = lade('strecke.js', 'Strecke, Rennen');

test('Burgen: gleiche Nummer, gleiche Burg; sie stehen von allein, haben Dosen und genug Munition', () => {
  assert.deepEqual(Burg.bau(17), Burg.bau(17)); assert.notDeepEqual(Burg.bau(17).dinge, Burg.bau(18).dinge); for (let n = 1; n <= 60; n++) for (const hoch of [false, true]) {
    const G = new Gefecht(n, { hoch }), wo = G.dosen.map(d => [d.x, d.y]); assert.ok(G.dosen.length > 0 && G.rest >= 3, 'Level ' + n); for (let i = 0; i < 100; i++) G.step(1 / 60); assert.equal(G.offen, G.dosen.length, 'Level ' + n + ' fällt von selbst'); G.dosen.forEach((d, i) => assert.ok(Math.hypot(d.x - wo[i][0], d.y - wo[i][1]) < 8, 'Level ' + n + ' rutscht')); for (const q of G.L.dinge) assert.ok(q.x > 60 && q.x < G.L.W && q.y > 0, 'im Bild: Level ' + n);
  }
});
test('Neue Waffen kommen der Reihe nach und liegen dann auch bereit', () => {
  for (const k of ORDNUNG) if (WAFFEN[k].ab < Infinity) { const L = Burg.bau(WAFFEN[k].ab); assert.equal(L.neu, k); assert.ok(L.vorrat[k] >= 2); for (let n = 1; n < WAFFEN[k].ab; n++) assert.ok(!Burg.bau(n).vorrat[k], k + ' schon in Level ' + n); }
});
test('Die ersten Level gehen mit einfachen Schüssen auf die Dosen, danach gibt es Sterne oder „keine Munition“', () => {
  for (const hoch of [false, true]) for (const n of [1, 2, 4, 5]) { let best = -1, aus = ''; for (let v = 0; v < 6 && best < 1; v++) { const G = new Gefecht(n, { hoch, extra: v > 2 ? 2 : 0, melde: (k, q) => { if (k === 'sieg') best = q; if (k === 'sieg' || k === 'leer') aus = k; } }); for (let r = 0; !G.fertig && r < 12; r++) { const d = G.dosen.filter(q => !q.hit), k = ORDNUNG.filter(k => G.vorrat[k] > 0)[(r + v) % Object.keys(G.vorrat).filter(k => G.vorrat[k] > 0).length || 0]; if (d.length && k) G.schuss(k, d[(v + r) % d.length].x, d[(v + r) % d.length].y); for (let i = 0; i < 200 && !G.fertig; i++) G.step(1 / 60); } assert.ok(aus, 'es gibt immer ein Ende'); } assert.ok(best >= 1 && best <= 3, 'Level ' + n + (hoch ? ' hochkant' : '')); }
  const G = new Gefecht(3); let aus = ''; G.melde = k => { if (k === 'leer') aus = k; }; for (const k in G.vorrat) while (G.vorrat[k] > 0) G.schuss(k, 300, -4000); for (let i = 0; i < 900 && !aus; i++) G.step(1 / 60); assert.equal(aus, 'leer'); assert.equal(G.schuss('kanone', 500, 300), false);
});
test('Schüsse gehen dorthin, wo man zielt', () => {
  const G = new Gefecht(1), oben = Math.min(...G.dosen.map(q => q.y)), d = G.dosen.filter(q => q.y < oben + 2).sort((a, b) => a.x - b.x)[0]; for (const k of ['kanone', 'rakete', 'streu']) { const p = G.bahn(k, G.ziel(k, d.x, d.y), 200), nah = Math.min(...p.map(([x, y]) => Math.hypot(x - d.x, y - d.y))); assert.ok(nah < 34, k + ' verfehlt um ' + nah); } const f = new Gefecht(9, { frei: true }); assert.ok(f.schuss('wasser', 900, 500)); for (let i = 0; i < 60; i++) f.step(1 / 60); assert.ok(f.welt.count > 60, 'Wasser fliegt'); assert.equal(f.vorrat.wasser, Infinity);
});
test('Rennstrecken: gleiche Nummer, gleiche Strecke, und jeder Wagen kommt ins Ziel', () => {
  assert.deepEqual(Strecke.bau(12).lines, Strecke.bau(12).lines); for (const [n, wagen] of [[1, 0], [3, 1], [6, 2], [10, 3]]) { const R = new Rennen(n, { wagen }); R.selbst = true; let i = 0; for (; i < 60 * 80 && !R.alle.every(q => q.fertig); i++) R.step(1 / 60); assert.ok(R.alle.every(q => q.fertig), 'Level ' + n + ': ' + R.alle.map(q => q.car.x | 0)); }
  for (let n = 1; n <= 200; n += 7) { const S = Strecke.bau(n); assert.ok(S.ende > S.start + 3000 && S.ende < 6e4, 'Länge ' + S.ende); for (const l of S.lines) for (const [x, y] of l) assert.ok(Number.isFinite(x) && Number.isFinite(y)); }
});
test('Wer nicht fährt, bleibt stehen, und die anderen gewinnen', () => {
  const R = new Rennen(1, {}); for (let i = 0; i < 60 * 12; i++) R.step(1 / 60); assert.equal(R.platz, 4); assert.ok(R.ich.car.x < R.S.start + 60);
});
test('Gebaute Seiten: keine Platzhalter, Engine mit Kennung, Verweise führen irgendwohin, auch ohne Netz da', () => {
  const sw = read('sw.js'), haupt = read('index.html'), flow = read('.github/workflows/' + fs.readdirSync(path.join(root, '.github/workflows'))[0]); for (const s of ['rennen', 'waffen']) { const t = read(s + '/index.html'); assert.ok(!/\{\{|\}\}[A-Z]/.test(t.replace(/\$\{[^}]*\}/g, '').replace(/<script>[\s\S]*<\/script>/, '')), s); assert.match(t, /platsch-engine\.js\?v=[0-9a-f]{10}"/); for (const [, h] of t.matchAll(/<a href="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, s, h, 'index.html')), h); assert.ok(sw.includes(`'${s}/'`)); assert.ok(haupt.includes(`href="${s}/"`)); assert.ok(flow.includes(s)); assert.ok(t.length < 9e4, 'bleibt klein'); assert.ok(!/http:|fonts\.|cdn/.test(t.replace(/http:\/\/www\.w3\.org/g, '')), 'lädt nichts von anderswo'); }
  for (const [, h] of read('engine/index.html').matchAll(/<a href="(\.\.[^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, 'engine', h, 'index.html')), h); assert.ok(sw.includes("'engine/platsch-engine.js'"));
});
test('Spielstand: Kaputtes fällt weg, das offene Level folgt aus den Sternen, ein zweiter Tab verliert nichts', () => {
  const box = {}, { Buehne } = new Function('localStorage', read('src/seiten/buehne.js') + '\nreturn { Buehne };')({ getItem: k => box[k] === undefined ? null : box[k], setItem: (k, v) => { box[k] = v; } }); Buehne.o = { key: 'k', akte: { wagen: 0 }, pruef: (a, summe) => { if (a.wagen > 4 || a.wagen * 2 > summe) a.wagen = 0; } }; const lies = s => { box.k = s; return Buehne.lies(); }, leer = { level: 1, sterne: {}, ton: true, wagen: 0 };
  for (const s of ['kein json', '[]', 'null', '7', '"x"', '{"sterne":null}', '{"level":"x","sterne":[]}', '{"level":-5,"sterne":{"1":"drei"},"wagen":99}', '{"level":1e9}', '{"sterne":{"-1":3,"1.5":2,"a":1,"2":7}}']) assert.deepEqual(lies(s), leer, s);
  assert.deepEqual(lies('{"level":9,"sterne":{"1":3,"8":2},"wagen":2,"ton":false}'), { level: 9, sterne: { 1: 3, 8: 2 }, ton: false, wagen: 2 }); box.k = '{"sterne":{"1":1,"5":3}}'; Buehne.akte = { level: 3, sterne: { 1: 3, 2: 2 }, ton: true, wagen: 0 }; Buehne.merk(); assert.deepEqual(JSON.parse(box.k), { level: 6, sterne: { 1: 3, 2: 2, 5: 3 }, ton: true, wagen: 0 });
});
test('Wer mit Gas feststeckt, wird zurückgesetzt, wer steht oder bremst, nicht', () => {
  for (const [ein, soll] of [[{ gas: 1 }, true], [{}, false], [{ gas: 1, bremse: 1 }, false]]) { let neu = 0; const R = new Rennen(2, { melde: k => { if (k === 'neu') neu++; } }); R.vor = .01; Object.assign(R.eingabe, ein); for (let i = 0; i < 60 * 5; i++) { for (const b of R.ich.car.list) { b.vx = 0; b.vy = 0; } R.step(1 / 60); } assert.equal(neu > 0, soll, JSON.stringify(ein)); }
});
test('Die Zeit läuft auf jedem Bildschirm gleich schnell, von 30 bis 360 Bildern je Sekunde', () => {
  const { Buehne } = new Function(read('src/seiten/buehne.js') + '\nreturn { Buehne };')(); Buehne.c = { setTransform() {} }; Buehne.wo = 'spiel'; Buehne.zeit = 1; for (const hz of [30, 60, 90, 144, 240, 360]) { let summe = 0, lang = 0; Buehne.offen = 0; Buehne.o = { step(h) { summe += h; lang = Math.max(lang, h); }, paint() {} }; for (let i = 0; i < hz * 2; i++) Buehne.bildlauf(1 / hz); assert.ok(Math.abs(summe - 2) < .02, hz + ' Hz: ' + summe); assert.ok(lang < 1 / 50, 'Schritt ' + lang); }
});

test('Zurück-Taste: vom Spiel in die Pause, dann zum Startbild, erst danach von der Seite', () => {
  const box = {}, knoten = id => box[id] || (box[id] = { id, hidden: false, textContent: '', innerHTML: '', append() {}, setAttribute() {}, children: [] }), liste = [null]; let an = 0, hoert = null; const history = { get state() { return liste[an]; }, pushState(s) { liste.length = ++an; liste[an] = s; }, go(n) { an = Math.max(0, an + n); hoert({ state: liste[an] }); } };
  const code = read('src/seiten/buehne.js'), { Buehne: B } = new Function('history', 'document', code + '\nreturn { Buehne };')(history, { getElementById: knoten, querySelectorAll: () => [], createElement: () => knoten('x' + Math.random()) }); hoert = new Function('B', 'return ' + code.match(/addEventListener\('popstate', (e => \{.*\})\);\n/)[1].replace(/this\./g, 'B.').replace(/\bthis\b/g, 'B'))(B);
  B.o = { start() {} }; B.akte = { level: 3, sterne: {}, ton: true }; B.menu(); assert.deepEqual([an, liste.length], [0, 1]); B.spiel(3); assert.equal(an, 2); history.go(-1); assert.equal(B.wo, 'pause'); B.weiter(); assert.equal(an, 2); history.go(-1); history.go(-1); assert.deepEqual([B.wo, an], ['menu', 0]); B.zeig('garage'); assert.equal(knoten('sGarage').hidden, false); history.go(-1); assert.deepEqual([B.wo, knoten('sGarage').hidden], ['menu', true]);
  B.spiel(1); B.zeig('ende'); assert.equal(an, 1); B.spiel(2); B.pause(); B.menu(); assert.deepEqual([an, B.wo], [0, 'menu']); for (let i = 0; i < 9; i++) { B.spiel(i + 1); B.pause(); B.menu(); } assert.ok(liste.length <= 3, 'der Verlauf wächst nicht');
});
