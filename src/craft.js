/* =====================================================================
   EIGENE LEVEL  –  Sammlung, Generator, Editor, Teilen
   Ein Level gilt erst als fertig, wenn der Solver eine Lösung gefunden hat.
   Gespeichert und geteilt wird immer die Stellung als Text.
   ===================================================================== */
const cleanName = (s, fallback) => (typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 24) || fallback;
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const movesText = n => n + (n === 1 ? ' Zug' : ' Zügen');

const Mine = {
  MAX: 60,
  clean(list) {                                           // unlesbare Einträge fallen weg
    const out = [], ids = new Set();
    for (const q of Array.isArray(list) ? list : []) {
      if (!q || typeof q !== 'object' || !Number.isInteger(q.id) || q.id < 1 || ids.has(q.id) || out.length >= this.MAX) continue;
      try { if (Position.read(q.text, true).mix) continue; } catch (e) { continue; }
      const n = v => Number.isInteger(v) && v > 0 ? v : 0;
      ids.add(q.id); out.push({ id: q.id, name: cleanName(q.name, 'Level ' + q.id), text: q.text, par: n(q.par), best: n(q.best) });
    }
    return out;
  },
  get list() { return Store.data.mine; },
  find(id) { return this.list.find(q => q.id === id) || null; },
  add(text, par, name) {
    if (this.list.length >= this.MAX) { toast('Es passen höchstens ' + this.MAX + ' eigene Level. Lösche zuerst eines.'); return null; }
    const id = this.list.reduce((n, q) => Math.max(n, q.id), 0) + 1, q = { id, name: cleanName(name, 'Level ' + id), text, par, best: 0 };
    this.list.unshift(q); Store.flush();
    return q;
  },
  // Spielt eine Stellung. id verbindet sie mit einem Eintrag, damit die beste Zugzahl gemerkt wird.
  play(text, par, name, id) {
    Game.open({ level: 1, free: 'own', tubes: Position.read(text), par, name, own: id || 0 });
    Screens.go('game');
  },
  solved(id, text, moves) { const q = this.find(id); if (q && q.text === text && (!q.best || moves < q.best)) { q.best = moves; Store.flush(); } },
  async remove(q) {
    if (!await Ask.open('„' + q.name + '“ löschen?', 'Das Level lässt sich danach nicht wiederherstellen.', 'Löschen')) return;
    Store.data.mine = this.list.filter(x => x !== q); Store.flush(); this.show();
  },
  show() {
    const box = $('myList'); box.textContent = '';
    $('myEmpty').hidden = this.list.length > 0;
    for (const q of this.list) {
      const row = make('div', 'mine'), info = make('div'), acts = make('div', 'acts'), tubes = Position.read(q.text, true);
      info.appendChild(make('b', '', q.name));
      info.appendChild(make('small', '', Craft.size(tubes) + ' · ' + (q.par ? 'lösbar in ' + movesText(q.par) + (q.best ? ', dein Rekord: ' + q.best : '') : 'Entwurf')));
      const add = (text, label, fn) => { const b = make('button', '', text); b.setAttribute('aria-label', q.name + ' ' + label); b.onclick = fn; acts.appendChild(b); };
      if (q.par) add('Spielen', 'spielen', () => this.play(q.text, q.par, q.name, q.id));
      add('Bearbeiten', 'bearbeiten', () => Editor.open(q));
      if (q.par) add('Teilen', 'teilen', () => Share.show(q.text, q.name));
      add('Löschen', 'löschen', () => this.remove(q));
      row.appendChild(info); row.appendChild(acts); box.appendChild(row);
    }
  }
};

/* ---------------------------------------------------------------- Generator */
const Craft = {
  LIMIT: 12000, PICKS: 9, TRIES: 40, TIME: 10000,         // Suchlimit je Mischung, Auswahl, Versuche, Millisekunden
  colors: 5, glasses: 7, hard: 1, extras: false, seed: 1, run: 0, busy: false, result: null,

  size(tubes) { const n = new Set(tubes.flat()).size; return n + (n === 1 ? ' Farbe, ' : ' Farben, ') + tubes.length + ' Gläser'; },
  set(o) {                                                // Regler zusammen prüfen: es bleibt immer mindestens ein leeres Glas
    const whole = (v, old, min, max) => Number.isFinite(+v) && v !== '' ? clamp(Math.round(+v), min, max) : old;
    const free = this.glasses - this.colors;
    this.colors = whole(o.colors, this.colors, 2, 24);
    if (o.colors !== undefined) this.glasses = this.colors + free;                 // Zahl der leeren Gläser beibehalten
    this.glasses = clamp(whole(o.glasses, this.glasses, 3, 29), this.colors + 1, 29);
    this.hard = whole(o.hard, this.hard, 0, 2);
    this.seed = whole(o.seed, this.seed, 1, 999999999);
    if (o.extras !== undefined) this.extras = !!o.extras;
    if (this.busy) this.stop();
    this.show();
  },
  stop() { this.run++; this.busy = false; },
  // Liefert das Level oder null; note erklärt, warum es keines gibt
  async create() {
    const run = ++this.run, spec = { colors: this.colors, glasses: this.glasses, seed: this.seed, extras: this.extras }, t0 = performance.now(), found = [];
    this.busy = true; this.result = null; this.note = ''; this.show();
    for (let i = 0; found.length < this.PICKS && !(found.length && i >= this.TRIES) && performance.now() - t0 < this.TIME; i++) {
      const tubes = mixUp(spec, i);
      if (tubes) {
        const r = await Solver.solve(tubes, this.LIMIT);
        if (run !== this.run) return null;                // abgebrochen oder neu begonnen
        if (r.ok) found.push({ text: Position.write(tubes), par: r.path.length, score: difficulty(tubes, r.path.length, rng(spec.seed + i)) });
      } else await pause(0);
      if (run !== this.run) return null;
      this.note = 'Mischung ' + (i + 1) + ' geprüft, ' + found.length + ' lösbar'; $('gNote').textContent = this.note;
    }
    this.busy = false;
    found.sort((a, b) => a.score - b.score);
    this.result = found.length ? found[Math.round((found.length - 1) * this.hard / 2)] : null;
    this.note = this.result ? 'Fertig und geprüft: ' + this.size(Position.read(this.result.text)) + ', lösbar in ' + movesText(this.result.par) + '.'
      : 'In 10 Sekunden war keine Mischung nachweislich lösbar.' + (this.glasses < 29 ? ' Mit einem Glas mehr klappt es eher.' : ' Mit weniger Farben klappt es eher.');
    this.show();
    return this.result;
  },
  name() { return 'Zufall ' + this.seed; },
  show() {
    for (const [id, out, v] of [['gColors', 'gColorsN', this.colors], ['gGlasses', 'gGlassesN', this.glasses]]) { $(id).value = String(v); $(out).textContent = String(v); }
    $('gGlasses').min = String(this.colors + 1); $('gSeed').value = String(this.seed);
    [0, 1, 2].forEach(i => $('gHard' + i).setAttribute('aria-checked', String(i === this.hard)));
    $('gExtras').setAttribute('aria-checked', String(this.extras));
    $('bMake').textContent = this.busy ? 'Abbrechen' : 'Level erstellen';
    $('gNote').textContent = this.note || ''; $('gDone').hidden = !this.result;
  },
  press() {
    if (this.busy) { this.stop(); this.note = 'Abgebrochen.'; this.show(); return; }
    this.create().then(r => { if (r && Screens.now === 'build') Sound.cling(); });
  },
  dice() { this.result = null; this.note = ''; this.set({ seed: 1 + Math.floor(Math.random() * 999999) }); }
};

/* ------------------------------------------------------------------- Editor
   Jede Änderung wird sofort gespeichert. Der Entwurf darf unfertig sein. */
const Editor = {
  LIMIT: 100000,
  id: 0, name: '', tubes: [], tool: 0, color: 0, past: [], state: 'open', par: 0, checking: false, timer: 0,

  blank() { const T = [[], [], [], []]; T.kinds = T.map(() => ''); T.used = 0; return T; },
  open(q) {
    this.id = q ? q.id : 0; this.name = q ? q.name : ''; this.tubes = q ? Position.read(q.text, true) : this.blank();
    if (!this.tubes.kinds) { this.tubes.kinds = this.tubes.map(() => ''); this.tubes.used = 0; }
    this.past = []; this.tool = 0; this.judge();
    Screens.go('edit');
  },
  get text() { return Position.write(this.tubes); },
  missing() {                                             // [Farbe, fehlende Einheiten] für jede angefangene Farbe
    const n = new Array(Position.COLORS).fill(0);
    for (const c of this.tubes.flat()) n[c]++;
    return n.map((v, c) => [c, (CAP - v % CAP) % CAP]).filter(q => q[1]);
  },
  // Führt eine Änderung aus und merkt sich den Stand davor
  change(fn) {
    const before = this.text;
    fn(this.tubes);
    if (this.text === before) return false;
    this.past.push(before); if (this.past.length > 200) this.past.shift();
    this.keep(); return true;
  },
  keep() {
    this.par = 0;
    const q = this.id && Mine.find(this.id);
    if (q) { q.text = this.text; q.par = 0; q.best = 0; Store.flush(); }
    else { const made = Mine.add(this.text, 0, this.name); this.id = made ? made.id : 0; if (made && !this.name) this.name = made.name; }
    this.judge(); this.show();
  },
  undo() {
    if (!this.past.length) return;
    this.tubes = Position.read(this.past.pop(), true);
    if (!this.tubes.kinds) { this.tubes.kinds = this.tubes.map(() => ''); this.tubes.used = 0; }
    Sound.drop(); this.keep();
  },
  rename(s) { this.name = cleanName(s, this.name || 'Mein Level'); const q = this.id && Mine.find(this.id); if (q) { q.name = this.name; Store.flush(); } },
  tap(i) {
    const T = this.tubes, t = T[i], c = this.color, digit = Position.DIGITS[c], kind = T.kinds[i];
    let say = '';
    const ok = this.change(() => {
      if (this.tool === 0) {
        if (t.length >= CAP) say = 'Das Glas ist voll.';
        else if (kind[0] === 'F' && kind[1] !== digit) say = 'Dieses Filterglas nimmt nur ' + COLOR_NAMES[Position.DIGITS.indexOf(kind[1])] + ' an.';
        else t.push(c);
      } else if (this.tool === 'X') { if (t.length) t.pop(); else T.kinds[i] = ''; }
      else if (this.tool === 'L') T.kinds[i] = kind[0] !== 'L' ? 'L1' : +kind[1] < Math.min(9, T.length - 1) ? 'L' + (+kind[1] + 1) : '';
      else if (this.tool === 'F') { if (kind === 'F' + digit) T.kinds[i] = ''; else if (t.some(x => x !== c)) say = 'Im Filterglas darf nur ' + COLOR_NAMES[c] + ' sein.'; else T.kinds[i] = 'F' + digit; }
      else T.kinds[i] = kind === this.tool ? '' : this.tool;
    });
    if (say) toast(say);
    if (ok) Sound.drop(); else Sound.bad();
  },
  addGlass() { if (this.tubes.length >= 29) { toast('Mehr als 29 Gläser passen nicht.'); return; } this.change(T => { T.push([]); T.kinds.push(''); }); },
  dropGlass() {                                           // das letzte leere Glas, sonst nichts
    const T = this.tubes; let i = T.length - 1;
    while (i >= 0 && T[i].length) i--;
    if (i < 0 || T.length <= 2) { toast(i < 0 ? 'Leere zuerst ein Glas.' : 'Zwei Gläser braucht jedes Level.'); return; }
    this.change(() => { T.splice(i, 1); T.kinds.splice(i, 1); });
  },
  clear() { this.change(T => { T.forEach((t, i) => { t.length = 0; T.kinds[i] = ''; }); }); },
  fill() {                                                // fehlende Einheiten zufällig auf freie Plätze verteilen
    this.change(T => {
      const units = this.missing().flatMap(([c, n]) => new Array(n).fill(c));
      while (units.length) {
        const c = units.splice(Math.floor(Math.random() * units.length), 1)[0];
        const spots = T.map((t, i) => i).filter(i => T[i].length < CAP && (T.kinds[i][0] !== 'F' || T.kinds[i][1] === Position.DIGITS[c]));
        const begun = spots.filter(i => T[i].length), list = begun.length ? begun : spots;
        if (!list.length) { toast('Es ist zu wenig Platz. Füge ein Glas hinzu.'); break; }
        T[list[Math.floor(Math.random() * list.length)]].push(c);
      }
    });
  },

  // open: noch nicht vollständig, wait: wird geprüft, yes/no/unknown: Ergebnis
  judge() {
    const T = this.tubes;
    clearTimeout(this.timer);
    this.state = !T.some(t => t.length) ? 'empty' : this.missing().length ? 'open' : Logic.won(T) ? 'won' : 'wait';
    if (this.state === 'wait') this.timer = setTimeout(() => this.check(), 250);
  },
  async check() {                                         // immer nur eine Suche; hat sich der Entwurf geändert, folgt die nächste
    if (this.checking || this.state !== 'wait') return;
    this.checking = true;
    const text = this.text, r = await Solver.solve(Position.read(text), this.LIMIT);
    this.checking = false;
    if (text !== this.text) { this.check(); return; }
    if (this.state !== 'wait') return;
    this.state = r.ok ? 'yes' : r.over ? 'unknown' : 'no'; this.par = r.ok ? r.path.length : 0;
    const q = this.id && Mine.find(this.id);
    if (q && r.ok) { q.par = this.par; Store.flush(); }
    if (Screens.seen === 'edit') this.show();
  },
  status() {
    if (this.state === 'empty') return 'Wähle unten eine Farbe und tippe in ein Glas.';
    if (this.state === 'open') { const m = this.missing(); return m.slice(0, 3).map(([c, n]) => COLOR_NAMES[c] + ': noch ' + n + (n === 1 ? ' Einheit' : ' Einheiten')).join(', ') + (m.length > 3 ? ' und ' + (m.length - 3) + ' weitere Farben' : ''); }
    return { won: 'Das ist schon gelöst. Mische die Farben.', wait: 'Lösbarkeit wird geprüft …', yes: 'Lösbar in ' + movesText(this.par) + '.', no: 'Unlösbar. Ändere die Reihenfolge oder füge ein leeres Glas hinzu.', unknown: 'Nicht entschieden: Die Suche fand in der erlaubten Zeit keine Lösung.' }[this.state];
  },
  play() { if (['yes', 'unknown', 'wait'].includes(this.state)) Mine.play(this.text, this.par, this.name, this.id); },

  show() {
    const T = this.tubes, marks = new Set(T.flat()).size > PLAIN || Store.data.settings.labels !== 'auto' && Store.data.settings.labels !== 'off';
    $('eName').value = this.name;
    $('eState').textContent = this.status(); $('eState').dataset.state = this.state;
    $('bEUndo').disabled = !this.past.length; $('bEFill').disabled = this.state !== 'open';
    $('bEPlay').disabled = !['yes', 'unknown', 'wait'].includes(this.state); $('bEShare').disabled = this.state !== 'yes';
    const box = $('eGlasses'); box.textContent = '';
    T.forEach((t, i) => {
      const b = make('button', 'eg'), kind = T.kinds[i], what = kind ? SPECIALS[kind[0]].name + ', ' : '';
      for (let y = 0; y < CAP; y++) {
        const s = make('span', '', marks && t[y] !== undefined ? LETTERS[t[y]] : '');
        if (t[y] !== undefined) { s.style.background = COLORS[t[y]]; s.style.color = inkOn(COLORS[t[y]]); }
        b.appendChild(s);
      }
      if (kind) { const c = make('canvas', 'ek'); Special.put(c, kind, +kind[1] || 0, false); b.appendChild(c); }
      b.setAttribute('aria-label', 'Glas ' + (i + 1) + ': ' + what + (t.length ? 'von unten ' + t.map(c => COLOR_NAMES[c]).join(', ') : 'leer'));
      b.onclick = () => this.tap(i); box.appendChild(b);
    });
    const count = new Array(Position.COLORS).fill(0); for (const c of T.flat()) count[c]++;
    const pal = $('eColors'); pal.textContent = '';
    count.forEach((n, c) => {
      const b = make('button', 'ec' + (c === this.color ? ' on' : ''), LETTERS[c]);
      b.style.background = COLORS[c]; b.style.color = inkOn(COLORS[c]);
      if (n) b.appendChild(make('em', n % CAP ? 'part' : '', n + '/' + Math.ceil(n / CAP) * CAP));
      b.setAttribute('aria-label', COLOR_NAMES[c] + (n ? ', ' + n + ' Einheiten' : '')); b.setAttribute('aria-pressed', String(c === this.color));
      b.onclick = () => { this.color = c; if (this.tool !== 'F') this.tool = 0; Sound.pick(); this.show(); };
      pal.appendChild(b);
    });
    for (const k of ['X', 'L', 'F', 'V', 'Z']) $('eTool' + k).setAttribute('aria-pressed', String(this.tool === k));
  },
  pick(k) { this.tool = this.tool === k ? 0 : k; Sound.pick(); if (this.tool && SPECIALS[k]) toast(SPECIALS[k].name + (k === 'F' ? ': Farbe wählen, dann Glas antippen.' : k === 'L' ? ': mehrmals antippen ändert die Zahl.' : ': Glas antippen.')); this.show(); }
};

/* ------------------------------------------------------------------- Teilen
   Der Link enthält das ganze Level hinter dem Rautezeichen. Dieser Teil einer Adresse geht nie an einen Server. */
const Share = {
  LIMIT: 200000,
  code(text, name) { return 'level=' + text + '&name=' + encodeURIComponent(name); },
  link(text, name) {                                      // als Datei geöffnet gibt es nur den Code: die Adresse würde den Ordner auf dem Gerät verraten
    const l = window.location;
    return l && /^https?:$/.test(l.protocol) ? l.origin + l.pathname + '#' + this.code(text, name) : this.code(text, name);
  },
  show(text, name) {
    const link = this.link(text, name), t = $('cText'), web = link.startsWith('http');
    $('cTitle').textContent = 'Level teilen';
    $('cInfo').textContent = web ? 'Wer diesen Link öffnet, kann „' + name + '“ spielen. Das ganze Level steckt im Link.' : 'Andere fügen diesen Code unter „Bauen“ bei „Link oder Code einfügen“ ein.';
    t.value = link; t.readOnly = true; $('bCodeOk').textContent = 'Kopieren'; $('bCodeOk').onclick = () => Settings.copy(t);
    $('vCode').classList.add('on'); t.focus({ preventScroll: true }); t.select();
  },
  duel(code) {
    this.show('', ''); const l = window.location, t = $('cText');
    $('cTitle').textContent = 'Zum Duell herausfordern'; t.value = l && /^https?:$/.test(l.protocol) ? l.origin + l.pathname + '#' + code : code;
    $('cInfo').textContent = 'Wer den Link öffnet, spielt dasselbe Level gegen alle Läufe darin. Danach lässt er sich mit dem eigenen Lauf weiterschicken, für bis zu ' + Runs.MAX + ' Spieler.' + (t.value === code ? ' Den Code fügen andere unter „Duelle“ ein.' : ''); t.select();
  },
  ask() {
    const t = $('cText');
    $('cTitle').textContent = 'Link öffnen'; $('cInfo').textContent = 'Füge einen Link oder Code ein. Level und Duelle werden zuerst geprüft.';
    t.value = ''; t.readOnly = false; $('bCodeOk').textContent = 'Prüfen';
    $('bCodeOk').onclick = () => this.open(t.value).then(ok => { if (ok) $('vCode').classList.remove('on'); });
    $('vCode').classList.add('on'); t.focus({ preventScroll: true });
  },
  read(input) {                                           // { text, name } oder ein Fehler mit Begründung
    const s = String(input).trim();
    if (s.length > 3000) throw new Error('Das ist zu lang für ein Level.');
    const m = /(?:^|[#&?])level=([^&\s]+)(?:&name=([^&\s]*))?/.exec(s);
    let text = m ? m[1] : s, name = '';
    try { text = decodeURIComponent(text); name = decodeURIComponent(m && m[2] || ''); } catch (e) { throw new Error('Der Link ist beschädigt.'); }
    const tubes = Position.read(text);
    if (tubes.mix || tubes.used) throw new Error('Diese Art Level lässt sich nicht teilen.');
    if (!tubes.some(t => t.length) || Logic.won(tubes)) throw new Error('In diesem Level gibt es nichts zu lösen.');
    return { text: Position.write(tubes), tubes, name: cleanName(name, 'Geteiltes Level') };
  },
  run: 0,
  async open(input) {
    const run = ++this.run;
    if (/(?:^|[#&?\s])duell=/.test(input)) return Duel.accept(input);
    let q;
    try { q = this.read(input); } catch (e) { toast('Kein gültiges Level: ' + e.message); return false; }
    toast('Das Level wird geprüft …');
    const r = await Solver.solve(q.tubes, this.LIMIT);
    if (run !== this.run) return false;
    if (!r.ok) { toast(r.over ? 'Für dieses Level wurde keine Lösung gefunden, darum wird es nicht geöffnet.' : 'Dieses Level ist unlösbar.'); return false; }
    $('vCode').classList.remove('on');
    if (!await Ask.open('„' + q.name + '“ spielen?', Craft.size(q.tubes) + ', lösbar in ' + movesText(r.path.length) + '. Dein eigener Fortschritt bleibt erhalten.', 'Spielen')) return true;
    const old = Mine.list.find(x => x.text === q.text) || Mine.add(q.text, r.path.length, q.name);
    Mine.play(q.text, r.path.length, q.name, old && old.id);
    return true;
  },
  arrive() {                                              // Seite über einen geteilten Link geöffnet
    const l = window.location, h = l && l.hash || '';
    if (!/^#(level|duell)=/.test(h) || Duel.on) return;
    Screens.record('replaceState', l.pathname + l.search);  // beim Neuladen nicht noch einmal fragen
    this.open(h);
  }
};
