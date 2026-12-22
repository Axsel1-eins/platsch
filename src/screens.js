/* =====================================================================
   BILDSCHIRME  –  Startmenü, Levelübersicht, Einstellungen, Pause
   Jeder Wechsel ist ein Schritt im Browserverlauf, damit die Zurück-Taste
   von Browser und Handy zum vorherigen Bildschirm führt.
   ===================================================================== */
const Screens = {
  names: ['menu', 'game', 'levels', 'settings', 'shop', 'look', 'build', 'edit', 'duel', 'mixer', 'modes'], stack: ['menu'],
  seen: 'menu', timer: 0,                                 // seen: was gerade zu sehen ist, hinkt beim Wechsel kurz hinterher
  get now() { return this.stack[this.stack.length - 1]; },

  init() {
    this.record('replaceState');
    window.addEventListener('popstate', e => {
      const s = e.state && e.state.screens;
      const depth = this.stack.length;
      this.stack = Array.isArray(s) && s.length && s.every(n => this.names.includes(n)) ? s.slice() : ['menu'];
      this.up = this.stack.length < depth;
      this.show();
    });
    this.show(true);
  },
  record(how, url) { try { window.history[how]({ screens: this.stack.slice() }, '', url); this.native = true; } catch (e) { this.native = false; } },
  go(name) {
    if (this.now === name) return;
    if (this.stack[this.stack.length - 2] === name) { this.back(); return; }
    this.stack.push(name);
    this.record('pushState'); this.up = false;
    this.show();
  },
  back(steps) {
    const n = Math.min(steps || 1, this.stack.length - 1);
    if (n < 1) return;
    if (this.native) { window.history.go(-n); return; }   // popstate zeigt dann den Bildschirm
    this.stack.length -= n; this.up = true; this.show();
  },
  home() { this.back(this.stack.length - 1); },

  show(first) {                                           // Spielzustand sofort, das Bild wechselt hinter dem Farbvorhang
    const s = this.now;
    for (const id of ['vPause', 'vWin', 'vStuck', 'vCode', 'vRecipes', 'vDaily', 'vLook', 'vDuel', 'vGlass', 'vRace']) $(id).classList.remove('on');
    if (Ask.cancel) Ask.cancel();
    if (s !== 'mixer' && Mixer.data) { Mixer.stop(); Mixer.held = false; }
    if (s !== 'build' && Craft.busy) { Craft.stop(); Craft.note = ''; }
    if (s !== 'game' && Game.free === 'duel') { Duel.stop(); Game.load(); }
    if (s !== 'game' && Game.free === 'race') { Race.leave(); Game.load(); }
    if (s !== 'game') { clearTimeout(Game.timer); confetti = []; Game.drop(); Runner.stop('left-game'); }
    if (s === 'game') { if (!Game.won) Game.checkStuck(); else if (TRACKS.includes(Game.free)) Game.loadTrack(Game.free); else if (Game.free !== 'race') Game.load(); }
    if (first || Prefs.calm || !Prefs.effects || document.hidden) { this.reveal(); return; }
    Curtain.start(this.up);
    document.body.classList.add('turning');
    if (!this.timer) this.timer = setTimeout(() => this.reveal(), Curtain.COVER * 1000);
  },
  reveal() {
    if (this.seen === 'look' && this.now !== 'look') { this.seen = this.now; Look.leave(); }
    const s = this.seen = this.now;
    clearTimeout(this.timer); this.timer = 0;
    document.body.classList.remove('turning');
    document.body.dataset.screen = s;
    for (const [id, name] of [['sMenu', 'menu'], ['sLevels', 'levels'], ['sSettings', 'settings'], ['sShop', 'shop'], ['sLook', 'look'], ['sBuild', 'build'], ['sEdit', 'edit'], ['sDuel', 'duel'], ['sMixer', 'mixer'], ['sModes', 'modes']]) $(id).hidden = s !== name;
    Paint.buttons();
    if (s === 'menu') { Paint.title(); Menu.show(); }
    if (s === 'levels') Overview.show();
    if (s === 'settings') Settings.show();
    if (s === 'look') Look.show();
    if (s === 'build') { Craft.show(); Mine.show(); }
    if (s === 'edit') Editor.show();
    if (s === 'duel') Duel.show();
    if (s === 'mixer') Mixer.show();
    if (s === 'modes') Modes.show();
    if (s === 'shop') Wallet.skins = '';
    Wallet.show();
    Curtain.open();
    if (s === 'game' && !Lab.introduce()) Special.introduce();
  },

  play1() { if (this.now !== 'game') this.go('game'); },      // für die API: Spielfeld zeigen, ohne die Stellung zu ändern
  play() { if (Game.won || Game.free) Game.load(); this.go('game'); },
  playTrack(mode) { if (Game.won || Game.free !== mode) Game.loadTrack(mode); this.go('game'); },
  playLevel(level) {
    if (level > Store.data.max) return;
    if (level === Store.data.current.level) Game.load(); else Game.open({ level, free: 'replay' });
    this.go('game');
  },
  pause(on) { if (this.now === 'game') { Game.drop(); $('vPause').classList.toggle('on', on); if (on) { $('bPauseLevels').hidden = $('bPauseSettings').hidden = $('bHome').hidden = Game.free === 'duel' || Game.free === 'race'; $('tPause').textContent = Game.title(); $('bResume').focus({ preventScroll: true }); } } }
};

/* Rückfrage mit zwei Knöpfen; eine neue ersetzt die alte. */
const Ask = {
  cancel: null,
  open(title, text, yes, no, pic) {
    if (this.cancel) this.cancel();
    return new Promise(done => {
      const end = ok => { this.cancel = null; $('vAsk').classList.remove('on'); $('bAskYes').onclick = $('bAskNo').onclick = null; done(ok); };
      this.cancel = () => end(false);
      $('aIcon').hidden = !pic && !title.startsWith('Neu: '); $('aIcon').classList.toggle('wide', !!pic); if (pic) Pics.draw($('aIcon'), pic, 132, 111); $('aTitle').textContent = title; $('aText').textContent = text;
      $('bAskYes').textContent = yes; $('bAskNo').textContent = no || 'Abbrechen'; $('bAskNo').hidden = no === null;
      $('bAskYes').onclick = () => end(true); $('bAskNo').onclick = () => end(false);
      $('vAsk').classList.add('on'); $(no === null ? 'bAskYes' : 'bAskNo').focus({ preventScroll: true });
    });
  }
};

/* Startmenü: Strahlen von oben über die Knöpfe ins Becken. Was mit ihnen passiert, steht in scene.js. */
const Menu = {
  rects: [],
  show() {
    const d = Store.data, run = d.current.moves.length > 0;
    $('tPlay').textContent = d.current.level === 1 && !run ? 'Spielen' : 'Weiterspielen';
    $('tPlaySub').textContent = 'Level ' + d.current.level.toLocaleString('de-DE');
    $('tMixSub').textContent = 'Frei mischen';
    this.layout();
  },
  layout() { $('sMenu').classList.toggle('wide', view.cw >= 700); this.rects = Ledges.layout(); Pool.fit(); Acts.reset(); },
  step() { if (!Prefs.calm && Prefs.effects) Acts.step(); },
  draw(c) {
    if (!Prefs.effects) return;
    c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    for (const list of [Acts.back, Acts.rain, Acts.front]) for (const q of list) q.draw(c, Flows.time);
    Pool.draw(c, .96);
  },
  tap(px, py) {
    if (Prefs.calm || !Prefs.effects || py < Pool.y(px) - 6) return;
    const c = Paint.next(); Pool.splash(px, 330, 16); Pool.crown(px, c, 16); Pool.tint(px, c, 14, .7); Sound.glug(.4);
  }
};

/* Levelübersicht: nur sichtbare Reihen stehen im Dokument, so bleibt sie auch bei Tausenden Leveln schnell. */
const Overview = {
  CELL: 84, cols: 4, count: 0, cells: new Map(), from: -1, to: -1,
  show() {
    const list = $('lvList'), d = Store.data;
    let stars = 0;
    for (const k of Object.keys(d.results)) if (!d.results[k].engine) stars += d.results[k].stars;
    $('lvStars').textContent = stars.toLocaleString('de-DE');
    for (const c of this.cells.values()) c.remove();
    this.cells.clear(); this.from = this.to = -1;
    this.cols = Math.max(3, Math.min(10, Math.floor((list.clientWidth - 24) / this.CELL)));
    this.count = Math.min(LEVEL_MAX, Math.max(this.count, Math.min(d.max, 300000) + 60));
    this.size();
    list.scrollTop = Math.max(0, (Math.floor((d.current.level - 1) / this.cols) + .5) * this.CELL - list.clientHeight / 2);
    this.draw();
  },
  size() { $('lvGrid').style.height = Math.ceil(this.count / this.cols) * this.CELL + 'px'; $('lvGrid').style.width = this.cols * this.CELL + 'px'; },
  draw() {
    if (Screens.seen !== 'levels') return;
    const list = $('lvList'), end = Math.ceil(this.count / this.cols);
    if (list.scrollTop + list.clientHeight * 2 > end * this.CELL && this.count < 400000) { this.count += 60; this.size(); }
    const from = Math.max(0, Math.floor(list.scrollTop / this.CELL) - 2), to = Math.min(Math.ceil(this.count / this.cols), from + Math.ceil(list.clientHeight / this.CELL) + 5);
    if (from === this.from && to === this.to) return;
    this.from = from; this.to = to;
    for (const [n, c] of this.cells) { const row = Math.floor((n - 1) / this.cols); if (row < from || row >= to) { c.remove(); this.cells.delete(n); } }
    for (let n = from * this.cols + 1; n <= Math.min(this.count, to * this.cols); n++) if (!this.cells.has(n)) this.cells.set(n, this.cell(n));
  },
  cell(n) {
    const d = Store.data, r = d.results[n], open = n <= d.max, boss = n % 10 === 0, b = document.createElement('button');
    b.type = 'button'; b.disabled = !open;
    b.className = 'lv' + (boss ? ' boss' : '') + (r ? ' done' : '') + (n === d.current.level ? ' now' : '');
    b.style.left = (n - 1) % this.cols * this.CELL + 'px'; b.style.top = Math.floor((n - 1) / this.cols) * this.CELL + 'px';
    const zone = COLORS[VIVID[Math.floor((n - 1) / 10) % VIVID.length]];           // alle zehn Level eine neue Farbe
    b.style.setProperty('--zone', mix(zone, '#1b0f45', .62)); b.style.setProperty('--zone-line', zone);
    const add = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; b.appendChild(s); };
    add('n', String(n));
    if (r) { add(r.engine ? 'st eng' : 'st', '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars)); add('mv', r.engine ? 'Engine' : r.moves + ' Züge'); }
    else add('mv', open ? 'offen' : boss ? 'Boss' : '');
    b.setAttribute('aria-label', (boss ? 'Boss-Level ' : 'Level ') + n + (r ? ', geschafft in ' + r.moves + ' Zügen, ' + r.stars + ' von 3 Sternen' + (r.engine ? ', mit Engine' : '') : open ? ', offen' : ', gesperrt'));
    b.onclick = () => Screens.playLevel(n);
    $('lvGrid').appendChild(b);
    return b;
  }
};

const Settings = {
  rows: { oSound: 'sound', oEffects: 'effects', oCalm: 'calm' },
  show() {
    const on = { sound: Sound.on, effects: Prefs.effects, calm: Prefs.calm };
    for (const id of Object.keys(this.rows)) $(id).setAttribute('aria-checked', String(on[this.rows[id]]));
    const n = Levels.ready();
    $('tStock').textContent = n ? 'Level-Vorrat: ' + n + ' von ' + Levels.AHEAD + ', spielbar bis Level ' + (Levels.from + n).toLocaleString('de-DE') : 'Level-Vorrat: wird bei Bedarf berechnet';
    for (const l of Store.LABELS) $('oLabel-' + l).setAttribute('aria-checked', String(Store.data.settings.labels === l));
  },
  toggle(name) {
    if (name === 'sound') Game.toggleSound();
    else { Store.data.settings[name] = !Prefs[name]; Store.flush(); }
    Sound.pick(); this.show();
  },
  label(l) { Store.data.settings.labels = l; Store.flush(); Sound.pick(); this.show(); },
  code(mode) {
    const out = mode === 'export', t = $('cText');
    $('cTitle').textContent = out ? 'Spielstand sichern' : 'Spielstand laden';
    $('cInfo').textContent = out ? 'Kopiere diesen Code und bewahre ihn auf. Er enthält deinen ganzen Fortschritt.' : 'Füge einen gesicherten Code ein. Dein jetziger Fortschritt wird dabei ersetzt.';
    t.value = out ? Store.write() : ''; t.readOnly = out;
    $('bCodeOk').textContent = out ? 'Kopieren' : 'Laden';
    $('bCodeOk').onclick = () => out ? this.copy(t) : this.restore(t.value);
    $('vCode').classList.add('on'); t.focus({ preventScroll: true }); if (out) t.select();
  },
  async copy(t) {
    let ok = false;
    try { await navigator.clipboard.writeText(t.value); ok = true; } catch (e) { t.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } }
    toast(ok ? 'Kopiert.' : 'Kopieren nicht möglich. Markiere den Text und kopiere ihn von Hand.');
  },
  restore(text) {
    const d = Store.readCode(text);
    if (!d) { toast('Das ist kein gültiger Spielstand-Code.'); return; }
    this.replace(d); $('vCode').classList.remove('on');
    toast('Spielstand geladen: Level ' + d.current.level + '.');
  },
  replace(d) { Store.data = d; Store.flush(); Sound.on = d.sound; Overview.count = 0; Look.apply(); Game.load(); Wallet.show(); this.show(); },
  async wipe() {
    if (!await Ask.open('Fortschritt löschen?', 'Alle Level, Sterne, Münzen, Skins, eigenen Level und Einstellungen gehen verloren. Das lässt sich nicht rückgängig machen.', 'Löschen')) return;
    this.replace(Store.fresh()); toast('Der Fortschritt ist gelöscht.');
  }
};
