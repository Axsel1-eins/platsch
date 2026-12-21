/* =====================================================================
   SPIELSTAND  –  im Speicher maßgeblich, localStorage nur als Sicherung.
   Bei blockiertem Speicher läuft das Spiel ohne Sichern weiter.
   ===================================================================== */
const Store = {
  LABELS: ['auto', 'off', 'symbols', 'letters'],
  KEY: 'reagenz-sortierer-v2', OLD: 'reagenz-sortierer-v1', CODE: 'WSP2:', data: null,

  fresh() {
    return {
      v: 2, sound: true, settings: { effects: true, calm: null, labels: 'auto' },
      current: this.begin(1), max: 1, results: {}
    };
  },
  begin(level) { return { level: Math.min(level, LEVEL_MAX), formula: LEVEL_FORMULA, extra: false, moves: [], engine: false }; },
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
      d.settings.labels = this.LABELS.includes(set.labels) ? set.labels : set.symbols === true ? 'symbols' : 'auto';
    }
    if (cur && typeof cur === 'object') {
      const level = this.level(cur.level), begun = !!cur.extra || (Array.isArray(cur.moves) && cur.moves.length > 0);
      d.current = this.begin(level);
      if (begun) {                                        // Angefangenes in der Fassung zu Ende spielen, in der es begonnen wurde
        d.current.formula = cur.formula === undefined ? 1 : formulaOf(cur.formula);
        d.current.extra = !!cur.extra; d.current.engine = !!cur.engine;
        d.current.moves = (Array.isArray(cur.moves) ? cur.moves : []).filter(m => Array.isArray(m) && Number.isInteger(m[0]) && Number.isInteger(m[1])).map(m => [m[0], m[1]]);
      }
    }
    d.max = Math.max(this.level(s.max), d.current.level);
    if (s.results && typeof s.results === 'object') {
      for (const k of Object.keys(s.results)) {
        const r = s.results[k];
        if (!/^[1-9]\d{0,9}$/.test(k) || +k > d.max || !r || !Number.isInteger(r.moves) || r.moves < 1) continue;
        d.results[k] = { moves: r.moves, stars: [1, 2, 3].includes(r.stars) ? r.stars : 1, engine: !!r.engine };
      }
    }
    return d;
  },
  load() {
    const s = this.read(this.KEY), old = s ? null : this.read(this.OLD);
    this.data = this.clean(s || (old ? { sound: old.sound, current: old } : {}));
  },
  flush() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* gesperrt oder voll */ } },

  write() { return this.CODE + btoa(JSON.stringify(this.data)); },
  readCode(text) {                                        // liefert Spielstand oder null
    const t = String(text).replace(/\s+/g, '');
    if (!t.startsWith(this.CODE)) return null;
    let s;
    try { s = this.parse(atob(t.slice(this.CODE.length))); } catch (e) { return null; }
    return s && s.v === 2 && s.current ? this.clean(s) : null;
  },

  stars(moves, par) { return moves <= Math.ceil(par * 1.05) ? 3 : moves <= Math.ceil(par * 1.35) ? 2 : 1; },
  // Selbst gelöst zählt mehr als mit Engine gelöst, danach entscheidet die Zugzahl.
  result(level, moves, par, engine) {
    const r = this.data.results[level], n = { moves, stars: this.stars(moves, par), engine };
    if (!r || (r.engine && !engine) || (r.engine === engine && moves < r.moves)) this.data.results[level] = n;
    this.data.max = Math.max(this.data.max, Math.min(level + 1, LEVEL_MAX));
  }
};

const Prefs = {
  get effects() { return Store.data.settings.effects; },
  get labels() {                                          // 'off', 'symbols' oder 'letters'
    const l = Store.data.settings.labels;
    return l !== 'auto' ? l : Screens.seen === 'game' && Game.many ? 'symbols' : 'off';
  },
  get calm() {                                            // ohne eigene Wahl gilt die Einstellung des Geräts
    const c = Store.data.settings.calm;
    return c === null ? !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) : c;
  }
};
