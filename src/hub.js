/* =====================================================================
   MENÜ JE SPIEL  –  jeder Modus hat seinen eigenen kleinen Startplatz
   Bild, eigene Zahlen, ein großer Knopf zum Weiterspielen, darunter
   Levelübersicht, Tutorial und was nur dieses Spiel hat.
   Series: gemeinsame Sicht auf alle Levelreihen, für Menü und Übersicht
   ===================================================================== */
const Series = {
  of(mode) {
    const G = mode === 'river' ? River : null;
    if (G) return { max: G.data.max, now: G.data.max, sum: Object.values(G.data.stars).reduce((a, b) => a + b, 0), done: Object.keys(G.data.stars).length, find: n => G.data.stars[n] ? { stars: G.data.stars[n], note: '' } : null, zone: n => G.world((n - 1) / 10 | 0), play: n => { G.level = n; Screens.go(mode); } };
    const box = mode === 'classic' ? Store.data : Store.track(mode), l = Object.values(box.results);
    return { max: box.max, now: box.current.level, sum: l.reduce((a, r) => a + (r.engine ? 0 : r.stars), 0), done: l.length, find: n => { const r = box.results[n]; return r ? { stars: r.stars, engine: r.engine, note: r.engine ? 'Engine' : r.moves + ' Züge' } : null; }, zone: null, play: n => mode === 'classic' ? Screens.playLevel(n) : this.track(mode, n) };
  },
  track(mode, n) { const box = Store.track(mode); if (n > box.max) return; if (box.current.level !== n) { box.current = Store.beginMix(n, mode); Store.flush(); Game.loadTrack(mode); } else if (Game.won || Game.free !== mode) Game.loadTrack(mode); Screens.go('game'); },
  has(mode) { return ['classic', 'river', ...TRACKS].includes(mode); }
};

const veil = (rgb, a) => rgb.replace('rgb(', 'rgba(').replace(')', ', ' + a + ')');       // Farbe durchscheinend machen
const num = n => n.toLocaleString('de-DE');
const HUB_ICONS = {
  levels: '<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"/>', teach: '<path d="M12 21a9 9 0 1 0-9-9c0 1.600.4 3 1.100 4.300L3 21l4.700-1.100A9 9 0 0 0 12 21z"/><path d="M9.700 9.500a2.400 2.400 0 1 1 3.500 2.200c-.8.4-1.200.9-1.200 1.700M12 16.300v.1"/>',
  luck: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1"/>', calm: '<path d="M7 9c-3.500 0-5 1.300-5 3s1.500 3 4 3c5 0 7-6 12-6 2.500 0 4 1.300 4 3s-1.500 3-4 3c-5 0-7-6-11-6z"/>',
  book: '<path d="M12 6c-2-1.700-5-2-8-1.500v13c3-.5 6-.2 8 1.500 2-1.700 5-2 8-1.500v-13C17 4 14 4.300 12 6zM12 6v13"/>', jobs: '<path d="M6 4h12v16H6zM9 9h6M9 13h6M9 17h3"/>', shop: '<path d="M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1"/>', wipe: '<path d="M4 12a8 8 0 1 0 2.600-5.900M4 3v5h5"/>'
};
const HUBS = {
  classic: { name: 'Sortieren', tone: ['#3a2c9c', '#6a45d6'], text: 'Gieß um, bis in jedem Glas nur noch eine Farbe ist.', lesson: 'sort', start: () => Screens.play(), at: () => { const c = Store.data.current; return 'Level ' + num(c.level) + (c.moves.length ? ', angefangen' : ''); }, more: [['shop', 'Shop', 'Boni und Looks', () => Screens.go('shop')]] },
  river: { name: 'Farbfluss', tone: ['#6a2f9c', '#c2457f'], text: 'Mal Rampen und lenk die Farben zu den durstigen Klecksen.', lesson: 'river', start: () => Series.of('river').play(River.data.max), at: () => 'Level ' + num(River.data.max) + ', ' + Worlds.realm(Worlds.of(River.data.max)).name, more: [] },
  klecks: { name: 'Klecks', tone: ['#0d5f6e', '#4c9a3f'], text: 'Ein Raster voller Kleckse: gleiche zusammenführen, Oktopusse füttern.', lesson: 'klecks', start: () => Screens.go('klecks'), at: () => { const d = Klecks.data, l = Klecks.need(d.n) - d.hearts; return d.fed || d.merged ? (l === 1 ? 'Noch ein Gast' : 'Noch ' + l + ' Gäste') + (d.n < OPENS.length ? ' bis zum nächsten Strahl' : ' bis zum nächsten Raum') : 'Ein Feld ohne Ende'; }, stats: () => { const d = Klecks.data, l = Object.values(d.best); return [[num(d.fed), d.fed === 1 ? 'Gast satt' : 'Gäste satt'], [l.length ? num(Math.max(...l)) : '–', 'größte Zahl'], [num(Klecks.energy()), 'Energie']]; }, more: [['book', 'Sammlung', () => { const d = Klecks.data, c = Object.keys(d.cups).length; return Object.keys(d.best).length + ' von ' + KINDS.length + ' Farben' + (c ? ', ' + c + (c === 1 ? ' Pokal' : ' Pokale') : ''); }, () => { Sound.pick(); Klecks.shelf(); }], ['wipe', 'Neu anfangen', 'Leeres Feld', () => Klecks.wipe()]] },
  isle: { name: 'Farbinsel', tone: ['#15347f', '#a35ccf'], text: 'Deine eigene Insel. Hier gibt es kein Ziel, nur Farbe.', lesson: 'isle', start: () => Screens.go('isle'), at: () => 'Zur Insel', stats: () => { const d = Isle.data; return [[d.book.length + ' / ' + PAGES.length, 'Farben'], [String(d.plants.length), d.plants.length === 1 ? 'Pflanze' : 'Pflanzen'], [String(d.blobs.length), d.blobs.length === 1 ? 'Klecks' : 'Kleckse']]; }, more: [['book', 'Farbbuch', 'Was du entdeckt hast', () => { Sound.pick(); Isle.book(); }]] },
  race: { name: 'Zeitrennen', tone: ['#8a2348', '#d8583f'], text: 'Löse Rätsel um die Wette mit der Uhr. Jedes bringt neue Sekunden.', lesson: 'race', start: () => Race.start(), at: () => Race.START + ' Sekunden, und los', stats: () => { const r = Store.data.modes.race; return [[r.best ? num(r.best) : '–', 'Rekord'], [(r.day === Wallet.today() ? r.coins : 0) + ' / ' + Race.DAY, 'Münzen heute']]; }, more: [['calm', 'Ohne Uhr', 'Endlos und in Ruhe', () => Race.start(true)]] },
  blind: { name: 'Blindmodus', tone: ['#23264f', '#5a4f9e'], text: 'Du siehst nur die oberste Farbe. Was liegt wohl darunter?', lesson: 'blind', more: [] },
  few: { name: 'Wenige Züge', tone: ['#7a3a12', '#d98a2b'], text: 'Jeder Zug zählt. Schaffst du es, bevor sie ausgehen?', lesson: 'few', more: [] },
  mix: { name: 'Mischlabor', tone: ['#1c5a8a', '#3fae8f'], text: 'Misch frei drauflos oder erledige Aufträge mit Grundfarben.', lesson: 'mix', start: () => Screens.go('mixer'), at: () => 'Frei mischen', more: [['jobs', 'Aufträge', '', () => Series.track('mix', Hub.due('mix'))]] }
};

const Hub = {
  mode: 'classic',
  open(mode) { this.mode = mode; Screens.go('hub'); },
  get cur() { return HUBS[this.mode]; },
  show() {
    const m = this.mode, q = this.cur, levels = Series.has(m), s = levels && Series.of(m), pic = $('huPic'), c = pic.getContext('2d'), stats = q.stats ? q.stats() : [[num(s.done), 'geschafft'], [num(s.sum), 'Sterne'], [num(s.max), m === 'mix' ? 'Auftrag offen' : 'höchstes Level']];
    $('sHub').style.background = 'linear-gradient(172deg, ' + veil(mix(q.tone[0], '#12082f', .1), .93) + ', ' + veil(mix(q.tone[1], '#1a0b40', .38), .9) + ')'; $('huTitle').textContent = q.name; $('huText').textContent = q.text;
    if (['river', 'klecks', 'isle'].includes(m)) { const from = $('gaPic-' + m); (m === 'river' ? Modes : m === 'klecks' ? Klecks : Isle).poster(from); pic.width = from.width; pic.height = from.height; pic.style.width = ''; pic.style.height = ''; c.drawImage(from, 0, 0); } else { const k = Pad.on ? 1.7 : view.cw >= 1100 && view.ch >= 700 ? 1.6 : 1; Pics.draw(pic, 'mode.' + m, 168 * k, 190 * k); }
    for (let i = 0; i < 3; i++) { $('huN' + i).textContent = stats[i] ? stats[i][0] : ''; $('huL' + i).textContent = stats[i] ? stats[i][1] : ''; $('huStat' + i).hidden = !stats[i]; }
    $('huAt').textContent = q.at ? q.at() : this.at(m); $('huGo').textContent = (levels && m !== 'mix' && (s.done || s.max > 1)) || m === 'isle' || m === 'klecks' && Klecks.data.merged ? 'Weiter' : 'Start';
    this.tile('huLevels', levels && ['levels', m === 'mix' ? 'Alle Aufträge' : 'Levelübersicht', 'Bis ' + num(s.max) + ' offen']); this.tile('huTeach', ['teach', 'So geht’s', 'Kurzes Tutorial']); this.tile('huLuck', levels && s.max > 2 && ['luck', 'Zufallslevel', 'Irgendeins von dir']);
    let shown = 0;
    for (const i of [0, 1]) { const x = q.more[i]; this.tile('huMore' + i, x && [x[0], x[1], m === 'mix' && x[0] === 'jobs' ? this.at('mix').replace('Level', 'Auftrag') : typeof x[2] === 'function' ? x[2]() : x[2]]); }
    for (const id of ['huLevels', 'huMore0', 'huLuck', 'huMore1']) if (!$(id).hidden) shown++;
    $('huTeach').classList.toggle('flat', shown % 2 === 0);      // bleibt eins allein, wird es ein breiter Streifen
  },
  due(m) { const box = Store.track(m); return box.current.moves.length ? box.current.level : box.max; },      // Angefangenes zuerst, sonst das neueste
  at(m) { return 'Level ' + num(this.due(m)) + (Store.track(m).current.moves.length ? ', angefangen' : ''); },
  tile(id, q) { const b = $(id); b.hidden = !q; if (q) b.innerHTML = '<svg viewBox="0 0 24 24">' + HUB_ICONS[q[0]] + '</svg><b>' + q[1] + '</b><small>' + q[2] + '</small>'; },
  start() { const q = this.cur; if (q.start) q.start(); else Series.track(this.mode, this.due(this.mode)); },
  levels() { Overview.open(this.mode); },
  luck() { const s = Series.of(this.mode); s.play(1 + Math.floor(Math.random() * s.max)); },
  teach() {                                               // Tutorial noch einmal, immer im ersten Level
    const m = this.mode, id = this.cur.lesson; Store.data.taught = Store.data.taught.filter(q => q !== id && !(m === 'mix' && q === 'mixer') && !(m === 'klecks' && ['kette', 'hunger', 'stern'].includes(q))); Store.flush(); Coach.off = ''; Coach.id = '';
    if (m === 'klecks') { if (Klecks.n > 1) Klecks.practice(); Screens.go('klecks'); } else if (m === 'mix') Screens.go('mixer'); else if (Series.has(m)) { Series.of(m).play(1); if (Game.hist.length && m !== 'river') Game.restart(); } else this.start();
  }
};

/* Levelübersicht: nur sichtbare Reihen stehen im Dokument, so bleibt sie auch bei Tausenden Leveln schnell. */
const Overview = {
  get CELL() { return Pad.on ? Math.round(84 * Pad.u * 1.08) : 84; }, mode: 'classic', cols: 4, count: 0, cells: new Map(), from: -1, to: -1,
  open(mode) { this.mode = Series.has(mode) ? mode : 'classic'; this.count = 0; Screens.go('levels'); },
  show(keep) {                                            // keep: nur neu aufgeteilt, zum Beispiel gedreht; dieselben Level bleiben im Bild
    const list = $('lvList'), mid = keep && this.mid, s = this.set = Series.of(this.mode);
    $('lvStars').textContent = num(s.sum); $('lvMode').textContent = HUBS[this.mode].name;
    for (const c of this.cells.values()) c.remove();
    this.cells.clear(); this.from = this.to = -1;
    this.cols = Math.max(3, Math.min(10, Math.floor((list.clientWidth - 24) / this.CELL)));
    this.count = Math.min(LEVEL_MAX, Math.max(this.count, Math.min(s.max, 300000) + 60));
    this.size();
    list.scrollTop = Math.max(0, (Math.floor(((mid || s.now) - 1) / this.cols) + .5) * this.CELL - list.clientHeight / 2);
    this.draw();
  },
  size() { $('lvGrid').style.height = Math.ceil(this.count / this.cols) * this.CELL + 'px'; $('lvGrid').style.width = this.cols * this.CELL + 'px'; $('lvGrid').style.setProperty('--cell', this.CELL + 'px'); },
  draw() {
    if (Screens.seen !== 'levels' || !this.set) return;
    const list = $('lvList'), end = Math.ceil(this.count / this.cols); this.mid = clamp(Math.floor((list.scrollTop + list.clientHeight / 2) / this.CELL) * this.cols + 1, 1, this.count);
    if (list.scrollTop + list.clientHeight * 2 > end * this.CELL && this.count < 400000) { this.count += 60; this.size(); }
    const from = Math.max(0, Math.floor(list.scrollTop / this.CELL) - 2), to = Math.min(Math.ceil(this.count / this.cols), from + Math.ceil(list.clientHeight / this.CELL) + 5);
    if (from === this.from && to === this.to) return;
    this.from = from; this.to = to;
    for (const [n, c] of this.cells) { const row = Math.floor((n - 1) / this.cols); if (row < from || row >= to) { c.remove(); this.cells.delete(n); } }
    for (let n = from * this.cols + 1; n <= Math.min(this.count, to * this.cols); n++) if (!this.cells.has(n)) this.cells.set(n, this.cell(n));
  },
  cell(n) {
    const s = this.set, r = s.find(n), open = n <= s.max, world = s.zone && s.zone(n), boss = n % 10 === 0, b = document.createElement('button');
    b.type = 'button'; b.disabled = !open;
    b.className = 'lv' + (boss && !world ? ' boss' : '') + (r ? ' done' : '') + (n === s.now ? ' now' : '');
    b.style.left = (n - 1) % this.cols * this.CELL + 'px'; b.style.top = Math.floor((n - 1) / this.cols) * this.CELL + 'px';
    const zone = world ? '' : COLORS[VIVID[Math.floor((n - 1) / 10) % VIVID.length]];           // alle zehn Level eine neue Farbe
    b.style.setProperty('--zone', world ? 'hsl(' + world.hue + ' 45% 30%)' : mix(zone, '#1b0f45', .62)); b.style.setProperty('--zone-line', world ? 'hsl(' + world.hue + ' 80% 66%)' : zone);
    const add = (cls, text) => { const e = document.createElement('span'); e.className = cls; e.textContent = text; b.appendChild(e); return e; };
    add('n', num(n));
    if (r) { add(r.engine ? 'st tri eng' : 'st tri', '').dataset.n = String(r.stars); add('mv', r.note); }
    else add('mv', open ? 'offen' : boss ? world ? '' : 'Boss' : '');
    b.setAttribute('aria-label', (boss && !world ? 'Boss-Level ' : 'Level ') + n + (r ? ', geschafft' + (r.note && !r.engine ? ' in ' + r.note.replace('Züge', 'Zügen') : '') + ', ' + r.stars + ' von 3 Sternen' + (r.engine ? ', mit Engine' : '') : open ? ', offen' : ', gesperrt'));
    b.onclick = () => { if (open) s.play(n); };
    $('lvGrid').appendChild(b);
    return b;
  }
};
