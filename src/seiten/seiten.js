// Was auf welcher Seite steht. build.js setzt daraus rennen/index.html und waffen/index.html zusammen
const pedal = (id, name, bild, mehr = '') => `<button class="pedal imSpiel" id="p_${id}" type="button" aria-label="${name}" hidden>${mehr}<svg viewBox="0 0 24 24" aria-hidden="true">${bild}</svg></button>`;
module.exports = [
  { name: 'rennen', js: ['land.js', 'strecke.js', 'rennen.js'], css: ['rennen.css'], text: {
    TITEL: 'Flitz – Rennen mit echter Physik', TEXT: 'Endlose Rennstrecken mit Loopings, Schanzen und Hängebrücken. Federung, Räder und Reifen rechnet die eigene Physik-Engine.', NAME: 'Flitz', SPRUCH: 'Rennen mit echten Federn, Loopings und Saltos',
    MENU: '<button id="mGarage" type="button">Garage</button>', LINKS: '<a href="../">Platsch</a><a href="../waffen/">Rumms, die Waffen</a><a href="../engine/">Die Physik-Engine</a>',
    IMSPIEL: pedal('bremse', 'Bremse, in der Luft Salto', '<path d="M19 12H5m6-6-6 6 6 6"/>') + pedal('gas', 'Gas', '<path d="M5 12h14m-6-6 6 6-6 6"/>') + pedal('turbo', 'Turbo', '<path d="M13 3 5 13.5h5.5L9.5 21 18 10.500h-5.500L13 3Z"/>', '<span id="hNitro"></span>'),
    SCHIRME: '\n<section class="schirm dicht" id="sGarage" style="justify-content: flex-start" hidden>\n  <div class="kopf"><button class="runde" id="gZurueck" type="button" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><h2>Garage</h2><span class="sterne" id="gSumme"></span></div>\n  <div class="karten" id="gKarten"></div>\n</section>\n' } },
  { name: 'waffen', js: ['land.js', 'burg.js', 'waffen.js'], css: ['waffen.css'], text: {
    TITEL: 'Rumms – Burgen einreißen mit echter Physik', TEXT: 'Kanone, Rakete, Laser, Bombe und schwarzes Loch gegen gestapelte Burgen. Alles zerbricht, kippt und explodiert mit der eigenen Physik-Engine.', NAME: 'Rumms', SPRUCH: 'Wirf alle Dosen um, egal womit',
    MENU: '<button id="mFrei" type="button">Spielplatz</button>', LINKS: '<a href="../">Platsch</a><a href="../rennen/">Flitz, das Rennen</a><a href="../engine/">Die Physik-Engine</a>',
    IMSPIEL: '<div class="imSpiel" hidden><div id="stand"></div><div class="werk"><button id="mehrDinge" type="button" hidden>Mehr Dinge</button><button id="neueBurg" type="button" hidden>Neue Burg</button></div><div id="vorrat" role="group" aria-label="Waffen"></div></div>' } }
];
