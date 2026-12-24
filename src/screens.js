/* =====================================================================
   BILDSCHIRME  –  Startmenü, Levelübersicht, Einstellungen, Pause
   Jeder Wechsel ist ein Schritt im Browserverlauf, damit die Zurück-Taste
   von Browser und Handy zum vorherigen Bildschirm führt.
   ===================================================================== */
const Screens = {
  names: ['menu', 'game', 'levels', 'settings', 'shop', 'look', 'build', 'edit', 'duel', 'mixer', 'modes', 'river', 'klecks', 'isle', 'rig', 'yard', 'hub'], stack: ['menu'],
  seen: 'menu', timer: 0,                                 // seen: was gerade zu sehen ist, hinkt beim Wechsel kurz hinterher
  get now() { return this.stack[this.stack.length - 1]; },

  init() {
    this.record('replaceState');
    window.addEventListener('popstate', e => {
      const s = e.state && e.state.screens; if (!s && this.now === { '#3d': 'yard', '#labor': 'rig' }[window.location.hash]) { this.record('replaceState'); return; }      // denselben Link noch einmal aufgerufen: einfach dableiben
      const depth = this.stack.length;
      this.stack = Array.isArray(s) && s.length && s.every(n => this.names.includes(n)) ? s.slice() : ['menu'];
      this.up = this.stack.length < depth;
      this.show();
    });
    this.show(true);
  },
  record(how, url) { try { window.history[how]({ screens: this.stack.slice() }, '', url); this.native = true; } catch (e) { this.native = false; } },
  link(name) { return name === 'rig' ? '#labor' : name === 'yard' ? '#3d' : undefined; },      // Labor und Spielplatz haben einen eigenen Link
  /* Zwischen 2D und 3D wechseln: derselbe Ort, nur anders gezeigt. Das ist kein neuer Schritt, darum führt „Zurück“ dorthin, wo man vorher war */
  swap(name) { if (this.now === name || this.timer) return; this.stack[this.stack.length - 1] = name; this.record('replaceState', this.link(name)); this.up = false; this.show(true); },
  go(name) {
    if (this.now === name) return;
    if (this.stack[this.stack.length - 2] === name) { this.back(); return; }
    this.stack.push(name);
    this.record('pushState', this.link(name)); this.up = false;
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
    for (const id of ['vPause', 'vWin', 'vStuck', 'vCode', 'vRecipes', 'vDaily', 'vLook', 'vDuel', 'vGlass', 'vRace', 'vRiver', 'vMap', 'vBook', 'vShelf', 'vPerl']) $(id).classList.remove('on');
    if (Ask.cancel) Ask.cancel();
    if (s !== 'isle') Isle.leave(); if (s !== 'rig') Rig.leave(); if (s !== 'yard') Yard.leave(); if (s !== 'klecks') Klecks.leave();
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
    for (const [id, name] of [['sMenu', 'menu'], ['sLevels', 'levels'], ['sSettings', 'settings'], ['sShop', 'shop'], ['sLook', 'look'], ['sBuild', 'build'], ['sEdit', 'edit'], ['sDuel', 'duel'], ['sMixer', 'mixer'], ['sModes', 'modes'], ['sRiver', 'river'], ['sKlecks', 'klecks'], ['sIsle', 'isle'], ['sRig', 'rig'], ['sYard', 'yard'], ['sHub', 'hub']]) $(id).hidden = s !== name;
    Paint.buttons();
    if (s === 'menu') Menu.show(); else Menu.lift();
    if (s === 'levels') Overview.show();
    if (s === 'settings') Settings.show();
    if (s === 'look') Look.show();
    if (s === 'build') { Craft.show(); Mine.show(); }
    if (s === 'edit') Editor.show();
    if (s === 'duel') Duel.show();
    if (s === 'mixer') Mixer.show();
    if (s === 'modes') Modes.show();
    if (s === 'hub') Hub.show();
    if (s === 'river') River.start(River.level);
    if (s === 'klecks') Klecks.start();
    if (s === 'isle') Isle.start();
    if (s === 'rig') Rig.start();
    if (s === 'yard') Yard.start();
    Dims.show(s);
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

const Settings = {
  rows: { oSound: 'sound', oEffects: 'effects', oCalm: 'calm', oTilt: 'tilt' },
  show() {
    const on = { sound: Sound.on, effects: Prefs.effects, calm: Prefs.calm, tilt: Prefs.tilt };
    $('oTilt').hidden = !(Pad.kind || window.matchMedia && window.matchMedia('(pointer: coarse)').matches); $('tTilt').textContent = 'Kipp das ' + (Pad.kind || 'Handy') + ', dann fließt alles mit';      // nur Geräte zum Anfassen haben den Sensor, ein iPad auch mit Trackpad
    for (const id of Object.keys(this.rows)) $(id).setAttribute('aria-checked', String(on[this.rows[id]]));
    const n = Levels.ready();
    $('tStock').textContent = n ? 'Level-Vorrat: ' + n + ' von ' + Levels.AHEAD + ', spielbar bis Level ' + (Levels.from + n).toLocaleString('de-DE') : 'Level-Vorrat: wird bei Bedarf berechnet';
    for (const l of Store.LABELS) $('oLabel-' + l).setAttribute('aria-checked', String(Store.data.settings.labels === l));
  },
  toggle(name) {
    if (name === 'sound') Game.toggleSound();
    else if (name === 'tilt') { this.tilt(!Prefs.tilt); return; }
    else { Store.data.settings[name] = !Prefs[name]; Store.flush(); }
    Sound.pick(); this.show();
  },
  async tilt(on) {
    if (on && !await Tilt.ask()) { toast('Ohne deine Erlaubnis darf das Spiel die Neigung nicht lesen.'); return; }
    Store.data.settings.tilt = on; Store.flush(); Sound.pick(); this.show();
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
