/* Schießstand: die 3D-Physik von Rumms ohne Browser */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const { Stand, Aufbau, WAFFEN, ORDNUNG, Nass, V, Form, Lage, STOFF } = new Function(read('crew3.js') + '\n' + read('seiten/buehne.js').match(/const Zufall[^\n]*/)[0] + '\n' + read('seiten/form.js') + '\n' + read('seiten/stand.js') + '\nreturn { Stand, Aufbau, WAFFEN, ORDNUNG, Nass, V, Form, Lage, STOFF };')();
const AUGE = [0, 16.2, 0], zu = (b, o = AUGE) => V.eins(V.minus([b.x, b.y, b.z], o));

test('Gleiche Nummer, gleicher Aufbau, und alles bleibt von allein stehen', () => {
  assert.deepEqual(Aufbau.bau(17), Aufbau.bau(17)); assert.notDeepEqual(Aufbau.bau(17).dinge, Aufbau.bau(18).dinge);
  for (let n = 1; n <= 40; n++) { const G = new Stand(n, {}); assert.ok(G.offen >= 3 && G.L.zeit >= 12, 'Level ' + n); const wo = new Map(G.crew.list.filter(b => b.kind === 'kiste').map(b => [b, [b.x, b.y, b.z]])); for (const b of G.crew.list) if (b.schlaf) G.wach(b); for (let i = 0; i < 80; i++) G.step(1 / 60); assert.equal(G.offen, G.L.viele, 'Level ' + n + ' löst sich nicht selbst'); for (const [b, p] of wo) assert.ok(Math.hypot(b.x - p[0], b.y - p[1], b.z - p[2]) < .6, 'Level ' + n + ' rutscht'); }
});
test('Neue Waffen kommen der Reihe nach und liegen dann auch bereit', () => {
  for (const k of ORDNUNG) { const L = Aufbau.bau(WAFFEN[k].ab); assert.equal(L.neu, k); assert.ok(L.waffen.includes(k) && WAFFEN[k].text); for (let n = 1; n < WAFFEN[k].ab; n++) assert.ok(!Aufbau.bau(n).waffen.includes(k), k + ' schon in Level ' + n); }
});
test('Jedes Level ist mit gezielten Schüssen in der Zeit zu schaffen, auch weit hinten', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 15, 20, 28, 44, 64, 101, 206, 507]) {
    let sieg = -1; const G = new Stand(n, { melde: (k, q) => { if (k === 'sieg') sieg = q; } }), lade = {}, da = k => G.L.waffen.includes(k); G.los = true; let warte = .8; while (!G.fertig && G.t < G.L.zeit + 30) { warte -= 1 / 60; for (const k in lade) if ((lade[k] -= 1 / 60) <= 0) { G.magazin[k] = WAFFEN[k].magazin; delete lade[k]; }
      if (warte <= 0) { const b = G.crew.list.filter(q => q.ziel && !q.erledigt && !q.weg).sort((a, c) => Math.hypot(a.x, a.z) - Math.hypot(c.x, c.z))[0]; if (b) { const k = b.kind === 'taube' ? 'flinte' : b.z < -220 && da('fern') ? 'fern' : da('gewehr') ? 'gewehr' : 'pistole'; if (!lade[k]) { G.schuss(k, AUGE, zu(b)); if (G.magazin[k] <= 0) lade[k] = WAFFEN[k].laden; warte = k === 'fern' ? 1.2 : .6; } } } G.step(1 / 60); }
    assert.ok(sieg >= 1, 'Level ' + n + ' (' + G.L.art + '): noch ' + G.offen + ' offen');
  }
});
test('Wer nicht trifft, verliert gegen die Uhr, und ohne ersten Schuss läuft sie nicht', () => {
  let aus = 0; const G = new Stand(2, { melde: k => { if (k === 'aus') aus++; } }); for (let i = 0; i < 300; i++) G.step(1 / 60); assert.equal(G.rest, G.L.zeit); G.los = true; for (let i = 0; i < (G.L.zeit + 2) * 60; i++) G.step(1 / 60); assert.equal(aus, 1); assert.equal(G.fertig, true); const F = new Stand(2, {}); while (F.magazin.pistole > 0) assert.equal(F.schuss('pistole', AUGE, [0, 0, -1]), true); assert.equal(F.schuss('pistole', AUGE, [0, 0, -1]), false, 'leer ist leer');
});
test('Aus Ballons kommt Wasser, durchlöcherte Fässer laufen bis zum Loch aus, das rote Fass reißt alles mit', () => {
  const G = new Stand(2, {}), b = G.crew.list.find(q => q.kind === 'ballon'); G.schuss('pistole', AUGE, zu(b)); G.step(1 / 60); assert.ok(b.weg && G.nass.n > 60, 'Wasser: ' + G.nass.n); for (let i = 0; i < 420; i++) G.step(1 / 60); assert.equal(G.nass.n, 0, 'versickert');
  const F = new Stand(6, {}), f = F.crew.list.find(q => q.kind === 'fass'), voll = f.voll; F.schuss('pistole', AUGE, zu({ x: f.x, y: f.y - 1, z: f.z })); let floss = 0; for (let i = 0; i < 240; i++) { F.step(1 / 60); floss = Math.max(floss, F.nass.n); } assert.ok(f.voll < voll && f.voll > 0, 'Rest bleibt drin: ' + f.voll); assert.ok(floss > 10);
  const offen = F.offen, k = F.crew.list.find(q => q.kind === 'knall'); F.brich(k, [k.x, k.y, k.z], [0, 1, 0]); for (let i = 0; i < 90; i++) F.step(1 / 60); assert.ok(offen - F.offen >= 3, 'mitgerissen: ' + (offen - F.offen));
});
test('Formen sind dicht und zeigen nach außen, sonst sieht man in der Waffe Löcher', () => {
  const raum = f => { let v = 0; for (let i = 0; i < f.P.length; i += 9) { const [a, b, c] = [0, 3, 6].map(k => f.P.slice(i + k, i + k + 3)); v += V.punkt(a, V.kreuz(b, c)) / 6; } return v; }; for (const [n, f, soll] of [['Quader', new Form().quader(0, 0, 0, 1, 2, 3, 0), 48], ['Kugel', new Form().kugel(0, 0, 0, 1, 1, 1, 40), 4.15], ['Rohr', new Form().rohr([[0, 0, 0], [0, 0, 2]], 1, 40), 6.25]]) assert.ok(Math.abs(raum(f) - soll) < soll * .04, n + ': ' + raum(f));
});
