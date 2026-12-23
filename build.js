// Setzt aus src/ eine einzige index.html zusammen: node build.js
'use strict';
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8').replace(/\r/g, '').trimEnd();

// Logik und Solver stecken in einer Funktion, damit derselbe Code auch im Web Worker läuft.
const core = [
  'function coreModule() {', "'use strict';", read('logic.js'), read('solver.js'), read('mix.js'),
  'return { CAP, Logic, Position, solve, solveSteps, rng, makeLevel, buildLevel, packLevel, levelSpec, levelSpecials, RECIPES, mixOf, partsOf, mixSpec, mixLevel, mixUp, decorate, difficulty, LEVEL_FORMULA, LEVEL_MAX };', '}',
  'const { CAP, Logic, Position, solve, solveSteps, rng, makeLevel, buildLevel, packLevel, levelSpec, levelSpecials, RECIPES, mixOf, partsOf, mixSpec, mixLevel, mixUp, decorate, difficulty, LEVEL_FORMULA, LEVEL_MAX } = coreModule();'
].join('\n');
const parts = ['worker.js', 'store.js', 'physics.js', 'sound.js', 'colors.js', 'render.js', 'wallet.js', 'skins.js', 'pics.js', 'special.js', 'lab.js', 'mixer.js', 'craft.js', 'editor.js', 'duel.js', 'modes.js', 'touch.js', 'paint.js', 'fluid.js', 'tank.js', 'grain.js', 'bodies.js', 'heat.js', 'pudding.js', 'dye.js', 'wet.js', 'pool.js', 'jelly.js', 'gift.js', 'gel.js', 'blobs.js', 'octo.js', 'scene.js', 'stars.js', 'flows.js', 'worlds.js', 'river.js', 'klecks.js', 'isle.js', 'rig.js', 'crew3.js', 'sea.js', 'world3.js', 'look3.js', 'yard.js', 'coach.js', 'screens.js', 'hub.js', 'api.js', 'main.js'].map(read);
const js = ["(function () {", "'use strict';", core, ...parts, '})();'].join('\n\n');
if (/<\/script/i.test(js)) throw new Error('Der Code darf kein schließendes script-Tag enthalten.');
const html = read('page.html').replace('{{CSS}}', () => read('style.css')).replace('{{JS}}', () => js) + '\n';
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html: ' + (Buffer.byteLength(html) / 1024).toFixed(0) + ' KB');

// Für die Veröffentlichung: Symbole und Offline-Betrieb. Die Kennung ändert sich mit jedem neuen Inhalt.
const out = (name, data) => fs.writeFileSync(path.join(__dirname, name), data), icon = require('./icons.js');
out('icon-192.png', icon(192)); out('icon-512.png', icon(512));
out('sw.js', read('sw.js').replace('{{HASH}}', require('crypto').createHash('sha256').update(html).digest('hex').slice(0, 12)) + '\n');
