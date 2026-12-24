'use strict';
// Hilfen für die Tests des Spiels „Klecks“
const { start } = require('./harness');
const game = (n = 1, o = {}, more = {}) => { const g = start({ width: 375, height: 760, ...o }), T = g.T, K = T.Klecks; g.stop(); K.poster = () => {}; T.Coach.tick = () => {}; g.now = 1.7e12; K.clock = () => g.now; T.Store.data.klecks = Object.assign(K.fresh(), { n, drips: 1 }, more); T.Screens.go('klecks'); T.Screens.reveal(); return Object.assign(g, { K, run(s, each) { for (let i = 0; i < s * 120; i++) { K.step(); g.now += 1000 / 120; if (each) each(i); } } }); };
const plain = q => JSON.parse(JSON.stringify(q));
const put = (g, cell, hue, stage) => { const b = g.K.put(hue, stage, cell); b.think = 1e9; return b; };
const px = (K, x, y) => ({ clientX: x * K.k + K.ox, clientY: y * K.k + K.oy }), hand = (g, x, y, down) => { const p = px(g.K, x, y); Object.assign(g.T.Touch, { on: true, down, x: p.clientX, y: p.clientY, vx: 0, vy: 0, still: 0 }); };
const mid = (K, i) => [K.homes[i][0], K.homes[i][1] - 23], at = (K, to) => typeof to === 'number' ? mid(K, to) : Array.isArray(to) ? to : to.cell >= 0 ? mid(K, to.cell) : [to.x, to.y - 10];
const pull = (g, a, to, frames = 26) => {                  // greifen, hinziehen, loslassen; to: Feld, Klecks, Oktopus oder Punkt
  const { K } = g, [x, y] = at(K, to); let [u, v] = mid(K, a.cell); hand(g, u, v, true); K.down(px(K, u, v)); if (K.grip !== a) { K.up(px(K, u, v)); return false; } for (let i = 0; i < frames; i++) { u += (x - u) * .2; v += (y - v) * .2; hand(g, u, v, true); K.step(); } hand(g, x, y, false); K.up(px(K, x, y)); g.T.Touch.on = false; return true;
};
const tap = (g, p) => { const { K } = g; hand(g, p.x, 30, true); K.down(px(K, p.x, 30)); hand(g, p.x, 30, false); K.up(px(K, p.x, 30)); g.T.Touch.on = false; };
const pearl = (g, i = 0) => { if (!g.el('vPerl').classList.contains('on')) return false; g.el('pe' + i).onclick(); return true; };      // nimmt eine der beiden Perlen, wenn das Fenster offen ist
const play = (g, done, turns = 1500) => {                  // jemand, der immer den vorgeschlagenen Zug macht, sonst auf das richtige Rohr tippt und eine Perle nimmt, wenn es eine gibt
  const { K } = g; let idle = 0, most = 0; for (let t = 0; t < turns && !done(); t++) { if (pearl(g)) continue; const q = K.useful(); if (q) { idle = 0; pull(g, q.a, q.b || q.g || [K.gap(q.a.x), K.SEA + 20], 12); g.run(.3); continue; } const p = K.pipe(); if (p && K.spare > 0) { idle = 0; tap(g, p); g.run(.45); continue; } g.run(.4); most = Math.max(most, ++idle); } return { ok: done(), idle: most };
};

module.exports = { game, plain, put, px, hand, pull, tap, play, pearl, mid };
