/* =====================================================================
   SPIELSTAND  –  im Speicher maßgeblich, localStorage nur als Sicherung.
   Bei blockiertem Speicher läuft das Spiel ohne Sichern weiter.
   ===================================================================== */
const Store = {
  LABELS: ['auto', 'off', 'symbols', 'letters'],
  KEY: 'reagenz-sortierer-v2', OLD: 'reagenz-sortierer-v1', CODE: 'WSP2:', data: null,

  fresh() {
    return {
      v: 2, sound: true, settings: { effects: true, calm: null, tilt: null, labels: 'auto' },
      current: this.begin(1), max: 1, known: [], taught: [], results: {}, mix: Modes.track(null, 'mix'), modes: Modes.fresh(), river: River.fresh(), klecks: Klecks.fresh(), isle: Isle.fresh(),
      wallet: Wallet.fresh(), own: [], look: Look.fresh(), looks: Look.cleanSaved(null, []), wild: false, lab: Mixer.clean(null), mine: [], duel: Duel.clean(null)
    };
  },
  begin(level) { return { level: Math.min(level, LEVEL_MAX), formula: LEVEL_FORMULA, extra: false, moves: [], engine: false }; },
  beginMix(level, mode) { return { level: Math.min(level, LEVEL_MAX), extra: false, moves: [], engine: false, form: Modes.form(mode) }; },
  moves(list) { return (Array.isArray(list) ? list : []).filter(m => Array.isArray(m) && Number.isInteger(m[0]) && Number.isInteger(m[1])).map(m => [m[0], m[1]]); },
  results(list, max) {
    const out = {};
    for (const k of Object.keys(list && typeof list === 'object' ? list : {})) {
      const r = list[k];
      if (!/^[1-9]\d{0,9}$/.test(k) || +k > max || !r || !Number.isInteger(r.moves) || r.moves < 1) continue;
      out[k] = { moves: r.moves, stars: [1, 2, 3].includes(r.stars) ? r.stars : 1, engine: !!r.engine };
    }
    return out;
  },
  level(x) { return Number.isInteger(x) && x > 0 && x <= LEVEL_MAX ? x : 1; },
  parse(text) { try { const d = JSON.parse(text); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch (e) { return null; } },
  read(key) { try { return this.parse(localStorage.getItem(key)); } catch (e) { return null; } },

  // Baut aus beliebigen Daten einen gültigen Spielstand; Unbekanntes und Kaputtes fällt weg.
  clean(s) {
    const d = this.fresh(), cur = s.current, set = s.settings;
    d.sound = s.sound !== false;
    if (set && typeof set === 'object') {
      d.settings.effects = set.effects !== false;
      d.settings.calm = typeof set.calm === 'boolean' ? set.calm : null;
      d.settings.tilt = typeof set.tilt === 'boolean' ? set.tilt : null;
      d.settings.labels = this.LABELS.includes(set.labels) ? set.labels : set.symbols === true ? 'symbols' : 'auto';
    }
    if (cur && typeof cur === 'object') {
      const level = this.level(cur.level), begun = !!cur.extra || (Array.isArray(cur.moves) && cur.moves.length > 0);
      d.current = this.begin(level);
      if (begun) {                                        // Angefangenes in der Fassung zu Ende spielen, in der es begonnen wurde
        d.current.formula = cur.formula === undefined ? 1 : formulaOf(cur.formula);
        d.current.extra = !!cur.extra; d.current.engine = !!cur.engine;
        d.current.moves = this.moves(cur.moves);
      }
    }
    d.taught = Array.isArray(s.taught) ? Object.keys(Coach.lessons).filter(k => s.taught.includes(k)) : [];
    d.known = Array.isArray(s.known) ? ['L', 'F', 'V', 'Z', 'M'].filter(k => s.known.includes(k)) : [];
    d.max = Math.max(this.level(s.max), d.current.level);
    d.results = this.results(s.results, d.max);
    d.mix = Modes.track(s.mix, 'mix'); d.modes = Modes.clean(s.modes); d.river = River.clean(s.river); d.klecks = Klecks.clean(s.klecks); d.isle = Isle.clean(s.isle);
    d.wallet = Wallet.clean(s.wallet, d.results);
    d.own = Look.cleanOwn(s.own); d.look = Look.clean(s.look, d.own); d.looks = Look.cleanSaved(s.looks, d.own); d.wild = s.wild === true; d.lab = Mixer.clean(s.lab); d.wallet.coins = Math.min(MAX_COINS, d.wallet.coins + Look.refund(s.own)); d.mine = Mine.clean(s.mine); d.duel = Duel.clean(s.duel);
    return d;
  },
  load() {
    const s = this.read(this.KEY), old = s ? null : this.read(this.OLD);
    this.data = this.clean(s || (old ? { sound: old.sound, current: old } : {}));
  },
  flush() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* gesperrt oder voll */ } },

  // Umlaute in Look-Namen als \\u-Zeichen, damit btoa sie annimmt
  write() { return this.CODE + btoa(JSON.stringify(this.data).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))); },
  readCode(text) {                                        // liefert Spielstand oder null
    const t = String(text).replace(/\s+/g, '');
    if (!t.startsWith(this.CODE)) return null;
    let s;
    try { s = this.parse(atob(t.slice(this.CODE.length))); } catch (e) { return null; }
    return s && s.v === 2 && s.current ? this.clean(s) : null;
  },

  stars(moves, par) { return moves <= Math.ceil(par * 1.05) ? 3 : moves <= Math.ceil(par * 1.35) ? 2 : 1; },
  // Selbst gelöst zählt mehr als mit Engine gelöst, danach entscheidet die Zugzahl.
  track(mode) { return mode === 'mix' ? this.data.mix : this.data.modes[mode]; },
  result(level, moves, par, engine, mode) {               // mode: Reihe mit eigenem Fortschritt oder ''
    const box = mode ? this.track(mode) : this.data, r = box.results[level], n = { moves, stars: this.stars(moves, par), engine };
    if (!r || (r.engine && !engine) || (r.engine === engine && moves < r.moves)) box.results[level] = n;
    box.max = Math.max(box.max, Math.min(level + 1, LEVEL_MAX));
    return Wallet.reward(r, n, !mode && level % 10 === 0);
  }
};

const Prefs = {
  get effects() { return Store.data.settings.effects; },
  get tilt() { const t = Store.data.settings.tilt; return t === null ? Tilt.live : t; },      // ohne eigene Wahl an, sobald der Sensor Werte liefert
  get marks() { return marksFor(Screens.seen === 'game' ? Game.colors : Screens.seen === 'edit' ? Editor.colors : 0, Store.data.settings.labels); },
  get calm() {                                            // ohne eigene Wahl gilt die Einstellung des Geräts
    const c = Store.data.settings.calm;
    return c === null ? !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) : c;
  }
};
