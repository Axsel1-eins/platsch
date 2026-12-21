// Führt das gebaute Spiel ohne Browser aus: Zeichnen läuft ins Leere, die Bildschleife wird von Hand gedreht.
'use strict';
const fs = require('fs'), path = require('path');

const blank = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : blank(), set: () => true, apply: () => blank(), construct: () => blank() });

function element() {
  const cls = new Set();
  return {
    textContent: '', innerHTML: '', style: { setProperty() {} }, hidden: false, disabled: false, offsetHeight: 70, clientWidth: 375, clientHeight: 600, scrollTop: 0, dataset: {}, value: '', width: 0, height: 0,
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle: (c, on) => on ? cls.add(c) : cls.delete(c) },
    addEventListener() {}, setAttribute() {}, focus() {}, select() {}, appendChild() {}, remove() {}, getBoundingClientRect: () => ({ left: 0, right: 375, top: 100, bottom: 400, width: 375, height: 300 }), getContext: () => blank()
  };
}

function start({ width = 375, height = 812, storage = {}, blocked = false, noHistory = false } = {}) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  let src = html.match(/<script>\n([\s\S]*)<\/script>/)[1];
  const end = src.lastIndexOf('})();');
  src = src.slice(0, end) + `window.T = { Logic, Position, solve, makeLevel, buildLevel, packLevel, levelSpec, levelSpecials, RECIPES, mixOf, partsOf, mixSpec, mixLevel, Lab, Levels, Special, Ask, Screens, Overview, Settings, COLORS, COLOR_NAMES, SYMBOLS, PATTERNS, PALETTE, LETTERS, VIVID, inkOn, luminance, Paint, Flows, Pool, Acts, Drips, toPaint, fromPaint, paintOf, blend, channels, BRIM, Prefs, Curtain, marksFor, PLAIN, Menu, Game, Api, Bus, Runner, Solver, Store, view, volume, bottomY, advance, layout, physicsStep,
    get glasses() { return glasses; }, get pours() { return pours; }, get transfers() { return transfers; } };` + src.slice(end);
  const els = {}, el = id => els[id] || (els[id] = element()), frames = [];
  const no = () => { throw new Error('gesperrt'); };
  const win = { innerWidth: width, innerHeight: height, devicePixelRatio: 2, performance, addEventListener(n, fn) { if (n === 'popstate') pop = fn; } };
  let pop = null, at = 0;
  const entries = [null];                                 // Browserverlauf, hier ohne Verzögerung
  const history = {
    replaceState(s) { entries[at] = s; }, pushState(s) { entries.length = ++at; entries[at] = s; },
    go(n) { at = Math.max(0, at + n); pop({ state: entries[at] }); }, back() { this.go(-1); }
  };
  if (!noHistory) win.history = history;
  const doc = { hidden: false, execCommand: () => false, body: element(), getElementById: el, createElement: element, querySelector: element, addEventListener() {} };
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
  return { T: win.T, WS: win.WaterSort, window: win, el, storage, history, stop() { win.WaterSort.stop(); live = false; } };
}
module.exports = { start };
