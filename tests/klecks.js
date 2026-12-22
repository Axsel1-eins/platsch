'use strict';
// Hilfen für die Tests des Spiels „Klecks“
const { start } = require('./harness');
const game = (n = 1, o = {}, more = {}) => { const g = start({ width: 375, height: 760, ...o }), T = g.T, K = T.Klecks; g.stop(); K.poster = () => {}; T.Coach.tick = () => {}; T.Store.data.klecks = Object.assign(K.fresh(), { n }, more); T.Screens.go('klecks'); T.Screens.reveal(); return Object.assign(g, { K, run(s, each) { for (let i = 0; i < s * 120; i++) { K.step(); if (each) each(i); } } }); };
const plain = q => JSON.parse(JSON.stringify(q)), dry = g => { g.K.rain = () => {}; g.K.list = []; };
const put = (g, x, y, hue, stage) => { const { K } = g, b = K.add(new g.T.Piece(K, x, y, hue, stage)); b.think = 1e9; return b; };
const px = (K, x, y) => ({ clientX: x * K.k + K.ox, clientY: y * K.k + K.oy }), hand = (g, x, y, down) => { const p = px(g.K, x, y); Object.assign(g.T.Touch, { on: true, down, x: p.clientX, y: p.clientY, vx: 0, vy: 0, still: 0 }); };
const pull = (g, a, x, y, frames = 50) => {               // greifen, hinziehen, loslassen
  const { K } = g, s = a.stage; let u = a.x, v = a.y; hand(g, u, v, true); K.down(px(K, u, v)); if (K.grip !== a) { K.up(px(K, u, v)); return false; } for (let i = 0; i < frames && K.grip === a && a.stage === s; i++) { u += (x - u) * .14; v += (y - v) * .14; hand(g, u, v, true); K.step(); } hand(g, u, v, false); if (K.grip) K.up(px(K, x, y)); g.T.Touch.on = false; return true;
};
const play = (g, done, turns = 900) => {                  // ein Spieler, der immer den vorgeschlagenen Zug macht
  const { K } = g; let idle = 0, most = 0; for (let t = 0; t < turns && !done(); t++) { const q = K.useful(); if (!q) { g.run(.4); most = Math.max(most, ++idle); continue; } idle = 0; const to = q.b || q.g || { x: K.gap(q.a.x), y: K.SEA + 20 }; pull(g, q.a, to.x, to.y, 34); g.run(.45); } return { ok: done(), idle: most };
};

module.exports = { game, plain, dry, put, px, hand, pull, play };
