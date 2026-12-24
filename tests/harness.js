// Führt das gebaute Spiel ohne Browser aus: Zeichnen läuft ins Leere, die Bildschleife wird von Hand gedreht.
'use strict';
const fs = require('fs'), path = require('path');

// Zufall mit festem Anfang: Derselbe Stand läuft überall gleich ab. Mit SAAT=7 node --test … würfelt er anders.
let seed = Math.imul(Number(process.env.SAAT) || 1, 2654435761);
Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const blank = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : blank(), set: () => true, apply: () => blank(), construct: () => blank() });

// Zeichenfläche: prüft wie ein Browser, dass alle Zahlen gültig und Radien nicht negativ sind
const paper = () => {
  const kept = {};
  return new Proxy({}, {
    set(t, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('Zeichnen: ' + String(k) + ' = ' + v); if (typeof v === 'string' && /NaN|undefined|Infinity/.test(v)) throw new Error('Zeichnen: ' + String(k) + ' = ' + v); kept[k] = v; return true; },
    get(t, k) {
      if (k in kept) return kept[k];
      if (k === 'globalAlpha') return 1;
      if (k === 'createImageData') return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
      return (...a) => {
        if (a.some(v => typeof v === 'number' && !Number.isFinite(v) || v === undefined)) throw new Error('Zeichnen: ' + String(k) + '(' + a + ')');
        if (k === 'arc' && a[2] < 0 || k === 'ellipse' && (a[2] < 0 || a[3] < 0) || k === 'createRadialGradient' && (a[2] < 0 || a[5] < 0)) throw new Error('Negativer Radius: ' + String(k) + '(' + a + ')');
        if (/Gradient$/.test(String(k))) return { addColorStop(p, c) { if (!(p >= 0 && p <= 1) || /NaN|undefined/.test(c)) throw new Error('Verlauf: ' + p + ' ' + c); } };
        return blank();
      };
    }
  });
};

function element() {
  const ctx = paper();
  const cls = new Set();
  let text = '';
  return {
    children: [], append(...q) { this.children.push(...q); }, get textContent() { return text; }, set textContent(v) { text = v; this.children.length = 0; }, innerHTML: '', style: { setProperty() {} }, hidden: false, disabled: false, offsetHeight: 70, clientWidth: 375, clientHeight: 600, scrollTop: 0, dataset: {}, value: '', width: 0, height: 0,
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle: (c, on) => on ? cls.add(c) : cls.delete(c) },
    addEventListener() {}, setAttribute() {}, focus() {}, select() {}, appendChild() {}, remove() {}, getBoundingClientRect: () => ({ left: 0, right: 375, top: 100, bottom: 400, width: 375, height: 300 }), getContext: kind => kind === 'webgl2' ? null : ctx
  };
}

function start({ width = 375, height = 812, storage = {}, blocked = false, noHistory = false, location, worker, navigator, screen } = {}) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  let src = html.match(/<script>\n([\s\S]*)<\/script>/)[1];
  const end = src.lastIndexOf('})();');
  src = src.slice(0, end) + `window.T = { Dims, Stoff, Wood, Gel, Dye, Logic, Position, solve, makeLevel, buildLevel, packLevel, levelSpec, levelSpecials, RECIPES, mixOf, partsOf, mixSpec, mixLevel, Lab, Wallet, Look, Mine, Craft, Editor, Spots, Mixer, BASES, Pics, Modes, MODES, TRACKS, Race, shortest, shownLayers, SHAPES, pickShape, halfAt, spillAngle, RETIRED, Share, Duel, Runs, mixUp, SLOTS, PARTS, BONUS, DAILY, Levels, Special, Ask, Screens, Overview, Settings, COLORS, COLOR_NAMES, SYMBOLS, PATTERNS, PALETTE, LETTERS, VIVID, inkOn, luminance, Paint, Flows, Pool, Acts, Stream, Ledges, Jet, Fluid, Tilt, Pace, Touch, Pad, Lead, Jelly, Blobs, Blob, Tinto, Ledges, Klecks, Isle, Rig, Bench, RIG_SCENES, RIG_VIEWS, RIG_THINGS, Yard, Look3, World3, Wet, Gpu, Book, PAGES, PLANTS, LAND, Coach, render, Finish, Atlas, Hub, HUBS, Series, Stars, Piece, Guest, HUES, OPENS, GRID, POWER, Raum, RULES, ROOMS, PERLS, GIFTS, KINDS, PAIRS, Octo, mixture, TINTS, Ramps, River, Worlds, FLOWS, Gift, Pics, Tank, WATER, OIL, GRAVITY, Body, Bodies, MATTER, Reach, toPaint, fromPaint, paintOf, blend, channels, BRIM, Prefs, Curtain, marksFor, PLAIN, Menu, Game, Api, Bus, Runner, Solver, Store, view, volume, bottomY, advance, layout, physicsStep, burstConfetti,
    get glasses() { return glasses; }, get pours() { return pours; }, get transfers() { return transfers; } };` + src.slice(end);
  const els = {}, el = id => els[id] || (els[id] = element()), frames = [];
  const no = () => { throw new Error('gesperrt'); };
  const win = { location, navigator, screen, innerWidth: width, innerHeight: height, devicePixelRatio: 2, performance, Blob, addEventListener(n, fn) { if (n === 'popstate') pop = fn; else (heard[n] = heard[n] || []).push(fn); } };
  const heard = {};
  let pop = null, at = 0;
  const entries = [null];                                 // Browserverlauf, hier ohne Verzögerung
  const history = {
    replaceState(s) { entries[at] = s; }, pushState(s) { entries.length = ++at; entries[at] = s; },
    go(n) { at = Math.max(0, at + n); pop({ state: entries[at] }); }, back() { this.go(-1); }
  };
  if (!noHistory) win.history = history;
  const doc = { hidden: false, execCommand: () => false, body: element(), getElementById: el, createElement: element, querySelector: element, addEventListener() {}, documentElement: navigator && element() };
  const store = blocked ? { getItem: no, setItem: no } : { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = String(v); } };
  const env = {
    window: win, document: doc, localStorage: store, requestAnimationFrame: f => frames.push(f), Path2D: class { moveTo() {} lineTo() {} arc() {} closePath() {} },
    Worker: worker, setInterval: () => 0, console: Object.assign({}, console, { warn() {}, error() {} })
  };
  new Function(...Object.keys(env), src)(...Object.values(env));
  let now = 0, live = true;
  (function pump() {                                      // so schnell wie möglich, aber mit echten Zeitschritten
    if (!live) return;
    now += 16.7;
    for (const f of frames.splice(0)) f(now);
    setImmediate(pump);
  })();
  const { Pace } = win.T, note = Pace.note; Pace.note = () => {}; Pace.feel = (ms, dt) => note.call(Pace, ms, dt);      // volle Güte, auch wenn dieser Rechner langsam ist; feel spielt ein langsames Gerät
  return { T: win.T, WS: win.WaterSort, window: win, el, storage, history, body: doc.body, fire(n, e) { for (const fn of heard[n] || []) fn(e || {}); }, resize(w, h) { win.innerWidth = w; win.innerHeight = h; this.fire('resize'); }, stop() { win.WaterSort.stop(); live = false; } };
}
/* Wie lange rechnet das? War der Rechner gerade beschäftigt (GitHub teilt sich einen mit anderen), zählt der schnellste von bis zu vier Versuchen; die Grenze selbst bleibt streng */
const timed = (work, limit) => { let out, best = Infinity; for (let i = 0; i < 4 && best >= limit; i++) { const t = performance.now(); out = work(); best = Math.min(best, performance.now() - t); } return [out, best]; };
module.exports = { start, timed };
