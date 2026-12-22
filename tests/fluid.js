'use strict';
// Startmenü mit echten Maßen; benutzt von fluid-1 und fluid-2, die gleichzeitig laufen
const { start } = require('./harness');

const box = (left, top, width, height) => () => ({ left, top, width, height, right: left + width, bottom: top + height });
function menu(width = 375, height = 760, flood = false) {                 // Startmenü mit echten Maßen, ohne eigene Strahlen und Kleckse; flood: mit der Farbe, die am Anfang hereinquillt
  const g = start({ width, height }), { Menu, Acts, Jelly } = g.T; g.stop();
  g.el('tCoinBox').getBoundingClientRect = box(14, 10, 80, 38); g.el('bSettings').getBoundingClientRect = box(width - 110, 10, 46, 46); g.el('bGift').getBoundingClientRect = box(width - 60, 10, 46, 46); g.el('title').getBoundingClientRect = box(width / 2 - 125, 150, 250, 70);
  g.el('bPlay').getBoundingClientRect = box((width - 300) / 2, Math.min(330, height * .5), 300, 92); Menu.layout();
  const drizzle = Acts.drizzle; Acts.drizzle = () => {}; g.T.Blobs.next = 1e9; if (!flood) g.T.Pool.depot = [];      // auch keine Kleckse von selbst
  return Object.assign(g, { drizzle, button: Jelly.solid, run(s, each) { for (let i = 0; i < s * 60; i++) { g.T.Pace.level = 0; g.T.advance(1 / 60); if (each) each(i); } } });
}
module.exports = { menu, middle: a => a.sort((p, q) => p - q)[a.length >> 1] };
