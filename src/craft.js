/* =====================================================================
   EIGENE LEVEL  –  Sammlung, Generator, Teilen. Die Sandbox steht in editor.js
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
      let T; try { T = Position.read(q.text, true); if (T.mix) continue; } catch (e) { continue; }
      const n = v => Number.isInteger(v) && v > 0 ? v : 0;
      ids.add(q.id); out.push({ id: q.id, name: cleanName(q.name, 'Level ' + q.id), text: q.text, par: n(q.par), best: n(q.best) }); if (Spots.read(q.at, T.length)) out[out.length - 1].at = q.at;
    }
    return out;
  },
  get list() { return Store.data.mine; },
  find(id) { return this.list.find(q => q.id === id) || null; },
  add(text, par, name, at) {
    if (this.list.length >= this.MAX) { toast('Es passen höchstens ' + this.MAX + ' eigene Level. Lösche zuerst eines.'); return null; }
    const id = this.list.reduce((n, q) => Math.max(n, q.id), 0) + 1, q = { id, name: cleanName(name, 'Level ' + id), text, par, best: 0 };
    if (at) q.at = at;
    this.list.unshift(q); Store.flush();
    return q;
  },
  // Spielt eine Stellung. id verbindet sie mit einem Eintrag, damit die beste Zugzahl gemerkt wird.
  play(text, par, name, id, at) {
    Game.open({ level: 1, free: 'own', tubes: Position.read(text), par, name, own: id || 0, at });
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
      if (q.par) add('Spielen', 'spielen', () => this.play(q.text, q.par, q.name, q.id, q.at));
      add('Bearbeiten', 'bearbeiten', () => Editor.open(q));
      if (q.par) add('Teilen', 'teilen', () => Share.show(q.text, q.name, q.at));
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

/* ------------------------------------------------------------------- Teilen
   Der Link enthält das ganze Level hinter dem Rautezeichen. Dieser Teil einer Adresse geht nie an einen Server. */
const Share = {
  LIMIT: 200000,
  code(text, name, at) { return 'level=' + text + '&name=' + encodeURIComponent(name) + (at ? '&at=' + at : ''); },
  link(text, name, at) {                                      // als Datei geöffnet gibt es nur den Code: die Adresse würde den Ordner auf dem Gerät verraten
    const l = window.location;
    return l && /^https?:$/.test(l.protocol) ? l.origin + l.pathname + '#' + this.code(text, name, at) : this.code(text, name, at);
  },
  show(text, name, at) {
    const link = this.link(text, name, at), t = $('cText'), web = link.startsWith('http');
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
    return { text: Position.write(tubes), tubes, name: cleanName(name, 'Geteiltes Level'), at: (at => Spots.read(at, tubes.length) ? at : '')((/&at=([0-9a-i]+)/.exec(s) || [])[1]) };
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
    const old = Mine.list.find(x => x.text === q.text && (x.at || '') === q.at) || Mine.add(q.text, r.path.length, q.name, q.at);
    Mine.play(q.text, r.path.length, q.name, old && old.id, q.at);
    return true;
  },
  arrive() {                                              // Seite über einen geteilten Link geöffnet
    const l = window.location, h = l && l.hash || '';
    if (h === '#3d') { if (Screens.now === 'yard') return; Screens.record('replaceState', l.pathname + l.search); Screens.go('yard'); return; }
    if (h === '#labor') { if (Screens.now === 'rig') return; Screens.record('replaceState', l.pathname + l.search); Screens.go('rig'); return; }
    if (!/^#(level|duell)=/.test(h) || Duel.on) return;
    Screens.record('replaceState', l.pathname + l.search);  // beim Neuladen nicht noch einmal fragen
    this.open(h);
  }
};
