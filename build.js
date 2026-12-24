// Setzt aus src/ eine einzige index.html zusammen: node build.js
'use strict';
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8').replace(/\r/g, '').trimEnd();

// Logik und Solver stecken in einer Funktion, damit derselbe Code auch im Web Worker läuft.
const core = [
  'function coreModule() {', "'use strict';", read('logic.js'), read('solver.js'), read('mix.js'),
  'return { CAP, Logic, Position, solve, solveSteps, shortest, bestWay, rng, makeLevel, buildLevel, packLevel, levelSpec, levelSpecials, RECIPES, mixOf, partsOf, mixSpec, mixLevel, mixUp, decorate, difficulty, LEVEL_FORMULA, LEVEL_MAX };', '}',
  'const { CAP, Logic, Position, solve, solveSteps, shortest, bestWay, rng, makeLevel, buildLevel, packLevel, levelSpec, levelSpecials, RECIPES, mixOf, partsOf, mixSpec, mixLevel, mixUp, decorate, difficulty, LEVEL_FORMULA, LEVEL_MAX } = coreModule();'
].join('\n');
const parts = ['worker.js', 'store.js', 'physics.js', 'sound.js', 'colors.js', 'pad.js', 'render.js', 'wallet.js', 'skins.js', 'pics.js', 'special.js', 'lab.js', 'mixer.js', 'craft.js', 'editor.js', 'duel.js', 'modes.js', 'touch.js', 'paint.js', 'fluid.js', 'tank.js', 'grain.js', 'bodies.js', 'stoffe.js', 'heat.js', 'pudding.js', 'dye.js', 'wet.js', 'pool.js', 'jelly.js', 'gift.js', 'gel.js', 'blobs.js', 'octo.js', 'scene.js', 'stars.js', 'flows.js', 'worlds.js', 'river.js', 'klecks.js', 'raum.js', 'isle.js', 'rig.js', 'crew3.js', 'sea.js', 'world3.js', 'look3.js', 'yard.js', 'coach.js', 'screens.js', 'hub.js', 'api.js', 'main.js'].map(read);
const js = ["(function () {", "'use strict';", core, ...parts, '})();'].join('\n\n');
if (/<\/script/i.test(js)) throw new Error('Der Code darf kein schließendes script-Tag enthalten.');
const html = read('page.html').replace('{{CSS}}', () => read('style.css') + '\n' + read('klecks.css') + '\n' + read('pad.css')).replace('{{JS}}', () => js) + '\n';
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html: ' + (Buffer.byteLength(html) / 1024).toFixed(0) + ' KB');

// Die Physik zum Mitnehmen: dieselben Quellen wie im Spiel, dazu die wenigen Helfer, die sie brauchen, und eine Hülle (src/engine.js)
const pick = (file, ...names) => names.map(name => {      // eine einzelne Erklärung aus einer Datei holen, bis alle Klammern wieder zu sind
  const l = read(file).split('\n'), a = l.findIndex(q => new RegExp('^(const|function|class) ' + name + '\\b').test(q)); if (a < 0) throw new Error(name + ' fehlt in ' + file); let b = a, deep = 0;
  for (; b < l.length; b++) { for (const c of l[b].replace(/\/\/.*$/, '')) if ('([{'.includes(c)) deep++; else if (')]}'.includes(c)) deep--; if (deep <= 0) break; } return l.slice(a, b + 1).join('\n');
}).join('\n');
const gap = read('fluid.js').match(/^  gap\(o[\s\S]*?^  \}/m)[0];
const engine = ['/* Platsch-Engine: Wasser, Öl, Farbe, Honig, Sand, Lava, Eis, Pudding und feste Körper in einer Datei. Anleitung: engine/README.md. Gebaut von build.js, nicht von Hand ändern.\n\n   PolyForm Noncommercial License 1.0.0, https://polyformproject.org/licenses/noncommercial/1.0.0\n   ' + read('../engine/LICENSE.md').split('\n')[0] + '\n   Frei für alles, womit kein Geld verdient wird. Alles andere nur mit Erlaubnis. */', '(function (root) {', "'use strict';",
  "const view = { get dpr() { return Math.min(3, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1); } }, ink = c => c;", pick('physics.js', 'clamp', 'lerp', 'rand'), pick('colors.js', 'channels', 'toPaint', 'fromPaint', 'blend', 'paintOf'), pick('render.js', 'mix'), pick('fluid.js', 'paintRgb', 'vividRgb'), 'const Fluid = {\n' + gap + '\n};',
  ...['tank.js', 'grain.js', 'bodies.js', 'stoffe.js', 'heat.js', 'pudding.js', 'dye.js', 'action.js', 'engine.js'].map(read), "const Platsch = { World, Shape, paint: Wood.kinds, materials: Object.keys(STUFFS), bodies: Object.keys({ ...SOLIDS, ...SOFTS }) };", "if (typeof module === 'object' && module.exports) module.exports = Platsch; else root.Platsch = Platsch;", "})(typeof globalThis === 'object' ? globalThis : this);"].join('\n\n') + '\n';
fs.mkdirSync(path.join(__dirname, 'engine'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'engine', 'platsch-engine.js'), engine);
console.log('platsch-engine.js: ' + (Buffer.byteLength(engine) / 1024).toFixed(0) + ' KB');

// Die Seiten neben dem Spiel: src/seiten/ ergibt rennen/index.html und so weiter. Alle holen sich die Engine von nebenan
const short = text => require('crypto').createHash('sha256').update(text).digest('hex').slice(0, 10), pages = require('./src/seiten/seiten.js').map(q => {
  const code = ['buehne.js', ...q.js].map(f => read('seiten/' + f)).join('\n\n'), css = ['buehne.css', ...q.css].map(f => read('seiten/' + f)).join('\n'), fill = { CSS: css, JS: "(function () {\n'use strict';\n" + code + '\n})();', ENGINE: q.drei ? '' : '<script src="../engine/platsch-engine.js?v=' + short(engine) + '"></script>\n', HUD: q.drei ? '\n<canvas id="hud" aria-hidden="true"></canvas>' : '', ...q.text }; if (/<\/script/i.test(code)) throw new Error('Kein schließendes script-Tag im Code von ' + q.name);
  const out = read('seiten/seite.html').replace(/\{\{([A-Z]+)\}\}/g, (_, k) => fill[k] === undefined ? '' : fill[k]) + '\n'; fs.mkdirSync(path.join(__dirname, q.name), { recursive: true }); fs.writeFileSync(path.join(__dirname, q.name, 'index.html'), out); console.log(q.name + '/index.html: ' + (Buffer.byteLength(out) / 1024).toFixed(0) + ' KB'); return out;
});

// Für die Veröffentlichung: Symbole und Offline-Betrieb. Die Kennung ändert sich mit jedem neuen Inhalt.
const out = (name, data) => fs.writeFileSync(path.join(__dirname, name), data), icon = require('./icons.js');
out('icon-192.png', icon(192)); out('icon-512.png', icon(512));
out('sw.js', read('sw.js').replace('{{HASH}}', require('crypto').createHash('sha256').update(html + engine + pages.join('')).digest('hex').slice(0, 12)) + '\n');
