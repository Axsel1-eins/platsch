// Führt das gebaute Spiel ohne Browser aus: Zeichnen läuft ins Leere, die Bildschleife wird von Hand gedreht.
'use strict';
const fs = require('fs'), path = require('path');

const blank = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : blank(), set: () => true, apply: () => blank(), construct: () => blank() });

function element() {
  const cls = new Set();
  return {
    textContent: '', innerHTML: '', style: {}, hidden: false, disabled: false, offsetHeight: 70, width: 0, height: 0,
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle: (c, on) => on ? cls.add(c) : cls.delete(c) },
    addEventListener() {}, setAttribute() {}, focus() {}, getContext: () => blank()
  };
}

function start({ width = 375, height = 812, storage = {}, blocked = false } = {}) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  let src = html.match(/<script>\n([\s\S]*)<\/script>/)[1];
  const end = src.lastIndexOf('})();');
  src = src.slice(0, end) + `window.T = { Logic, Position, solve, makeLevel, Game, Api, Bus, Runner, Solver, Store, view, volume, bottomY, advance, layout, physicsStep,
    get glasses() { return glasses; }, get pours() { return pours; }, get transfers() { return transfers; } };` + src.slice(end);
  const els = {}, el = id => els[id] || (els[id] = element()), frames = [];
  const no = () => { throw new Error('gesperrt'); };
  const win = { innerWidth: width, innerHeight: height, devicePixelRatio: 2, addEventListener() {} };
  const doc = { hidden: false, getElementById: el, createElement: element, querySelector: element, addEventListener() {} };
  const store = blocked ? { getItem: no, setItem: no } : { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = String(v); } };
  const env = {
    window: win, document: doc, localStorage: store, requestAnimationFrame: f => frames.push(f), Path2D: class { moveTo() {} lineTo() {} arc() {} closePath() {} },
    Worker: undefined, setInterval: () => 0, console: Object.assign({}, console, { warn() {}, error() {} })
  };
  new Function(...Object.keys(env), src)(...Object.values(env));
  let now = 0, live = true;
  (function pump() {                                      // so schnell wie möglich, aber mit echten Zeitschritten
    if (!live) return;
    now += 16.7;
    for (const f of frames.splice(0)) f(now);
    setImmediate(pump);
  })();
  return { T: win.T, WS: win.WaterSort, window: win, el, storage, stop() { win.WaterSort.stop(); live = false; } };
}
module.exports = { start };
