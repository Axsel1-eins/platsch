/* =====================================================================
   SPIELSTAND  –  im Speicher maßgeblich, localStorage nur als Sicherung.
   Bei blockiertem Speicher läuft das Spiel ohne Sichern weiter.
   ===================================================================== */
const Store = {
  KEY: 'reagenz-sortierer-v2', OLD: 'reagenz-sortierer-v1', data: null,

  fresh() { return { v: 2, sound: true, current: { level: 1, extra: false, moves: [], engine: false }, results: {} }; },
  level(x) { return Number.isInteger(x) && x > 0 && x < 1e6 ? x : 1; },
  parse(key) {
    try { const d = JSON.parse(localStorage.getItem(key)); return d && typeof d === 'object' ? d : null; } catch (e) { return null; }
  },
  load() {
    const d = this.fresh(), s = this.parse(this.KEY), old = s ? null : this.parse(this.OLD);
    const cur = s ? s.current : old;
    if (s || old) d.sound = (s || old).sound !== false;
    if (cur && typeof cur === 'object') {
      d.current = { level: this.level(cur.level), extra: !!cur.extra, moves: Array.isArray(cur.moves) ? cur.moves : [], engine: !!cur.engine };
    }
    if (s && s.results && typeof s.results === 'object') {
      for (const k of Object.keys(s.results)) {
        const r = s.results[k];
        if (/^[1-9]\d{0,5}$/.test(k) && r && Number.isInteger(r.moves) && r.moves > 0) d.results[k] = { moves: r.moves, engine: !!r.engine };
      }
    }
    this.data = d;
  },
  flush() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* gesperrt oder voll */ } },
  // Selbst gelöst zählt mehr als mit Engine gelöst, danach entscheidet die Zugzahl.
  result(level, moves, engine) {
    const r = this.data.results[level];
    if (!r || (r.engine && !engine) || (r.engine === engine && moves < r.moves)) this.data.results[level] = { moves, engine };
  }
};
