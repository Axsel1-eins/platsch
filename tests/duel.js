'use strict';
// Hilfen für duel-1 und duel-2, die gleichzeitig laufen
const assert = require('node:assert');
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async f => { for (let i = 0; i < 3000 && !f(); i++) await wait(2); assert.ok(f()); };
const web = hash => ({ protocol: 'https:', origin: 'https://spiel.test', pathname: '/', search: '', hash: hash || '' });
// Spielt das laufende Duell mit eigener Uhr: jeder Zug dauert `pace` Millisekunden
async function race(g, pace, detour) {
  const { Duel, Game, solve } = g.T; let clock = 0; Duel.now = () => clock;
  await until(() => Duel.on && !Duel.waiting); if (detour) await detour(() => { clock += pace; });
  const path = solve(Game.tubes, 60000).path;
  for (const m of path) { clock += pace; if (m.a === m.b) Game.spin(m.a); else { Game.tap(m.a); Game.tap(m.b); } await until(() => !g.T.pours.length && !g.T.transfers.length); }
  await until(() => g.el('vDuel').classList.contains('on')); return path.length;
}
module.exports = { wait, until, web, race };
