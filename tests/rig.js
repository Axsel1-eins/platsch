'use strict';
// Das Labor ohne Browser: bench(Breite, Höhe) öffnet es, run(Sekunden) lässt die Zeit laufen
const { start } = require('./harness');
module.exports = (width = 375, height = 760, o = {}) => {
  const g = start({ width, height, ...o }), { Rig, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('rig'); Screens.reveal();
  const e = (u, v) => ({ clientX: Rig.x + u * Rig.w, clientY: Rig.y + v * Rig.h });
  return Object.assign(g, { Rig, t: Rig.tank, e, run(s, each) { for (let i = 0; i < s * 120; i++) { Rig.step(); if (each) each(i); } }, line(...p) { Rig.down(e(...p[0])); for (let i = 1; i < p.length; i++) for (let k = 1; k <= 20; k++) Rig.move(e(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 20, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 20)); Rig.up(); }, all(f) { let n = 0; for (let i = 0; i < Rig.tank.n; i++) if (f(Rig.tank.x[i] / Rig.w, Rig.tank.y[i] / Rig.h, i)) n++; return n; } });
};
