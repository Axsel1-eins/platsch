/* =====================================================================
   HINTERGRUND-RECHNER  –  Web Worker, damit das Bild nie stockt.
   Ohne Worker rechnet der Hauptthread in Portionen von wenigen ms.
   ===================================================================== */
const Solver = {
  worker: null, broken: false, jobs: new Map(), id: 0,

  start() {
    if (this.worker || this.broken) return;
    try {
      const code = coreModule.toString() + '\nconst core = coreModule();\n' +
        'onmessage = e => { const d = e.data; postMessage({ id: d.id, result: d.level ? core.packLevel(d.level, d.formula) : core[d.tip ? "bestWay" : "solve"](core.Position.read(d.text), d.limit) }); };';
      // window.Blob, denn Blob allein ist hier die Klecks-Figur
      const url = URL.createObjectURL(new window.Blob([code], { type: 'text/javascript' }));
      this.worker = new Worker(url);
      this.worker.onmessage = e => {
        const j = this.jobs.get(e.data.id);
        if (j) { this.jobs.delete(e.data.id); j.done(e.data.result); }
      };
      this.worker.onerror = e => { if (e.preventDefault) e.preventDefault(); this.fail(); };
    } catch (e) { this.fail(); }
  },
  fail() {                                                // Worker gesperrt: offene Aufträge selbst rechnen
    this.broken = true;
    if (this.worker) this.worker.terminate();
    this.worker = null;
    const open = [...this.jobs.values()];
    this.jobs.clear();
    for (const j of open) if (j.level) j.done(null); else if (j.tip) j.done(bestWay(j.tubes, j.limit)); else this.slices(j.tubes, j.limit).then(j.done);
  },
  slices(tubes, limit) {
    return new Promise(done => {
      const it = solveSteps(tubes, limit);
      const work = () => {
        const t = performance.now();
        for (;;) {
          const r = it.next();
          if (r.done) { done(r.value); return; }
          if (performance.now() - t > 6) { setTimeout(work, 0); return; }
        }
      };
      work();
    });
  },
  post(job) {
    return new Promise(done => {
      const id = ++this.id;
      this.jobs.set(id, Object.assign({ done }, job));
      this.worker.postMessage({ id, text: job.text, limit: job.limit, level: job.level, formula: job.formula, tip: job.tip });
    });
  },
  solve(tubes, limit, tip) {                              // tip: möglichst die kürzeste Lösung, daran messen sich die Sterne
    const copy = Logic.copy(tubes);
    this.start();
    return this.worker ? this.post({ text: Position.write(copy), tubes: copy, limit, tip }) : tip && !tubes.mix ? Promise.resolve(bestWay(copy, limit)) : this.slices(copy, limit);
  }
};

/* Level nach Nummer. Auf Vorrat liegen immer die nächsten 100 bereit, als kurze Texte
   auch im Speicher des Browsers. Fehlt eines, rechnet der Hauptthread es sofort aus.
   Alle Wege liefern dasselbe. */
const formulaOf = f => Number.isInteger(f) && f >= 1 && f < LEVEL_FORMULA ? f : LEVEL_FORMULA;
const Levels = {
  KEY: 'reagenz-sortierer-vorrat', AHEAD: 100, stock: new Map(), last: null, from: 1, busy: false,

  load() {
    const d = Store.read(this.KEY);
    if (!d || d.formula !== LEVEL_FORMULA || !d.levels || typeof d.levels !== 'object') return;
    for (const k of Object.keys(d.levels)) {
      const q = d.levels[k];
      if (/^[1-9]\d{0,9}$/.test(k) && Array.isArray(q) && typeof q[0] === 'string' && Number.isInteger(q[1])) this.stock.set(+k, { text: q[0], par: q[1] });
    }
  },
  save() {
    const levels = {};
    for (const [n, q] of this.stock) levels[n] = [q.text, q.par];
    try { localStorage.setItem(this.KEY, JSON.stringify({ formula: LEVEL_FORMULA, levels })); } catch (e) { /* voll oder gesperrt: dann nur im Arbeitsspeicher */ }
  },
  // Gespeichertes nur verwenden, wenn es lesbar und bewiesen lösbar ist
  open(q) {
    try {
      const tubes = Position.read(q.text);
      if (Logic.won(tubes)) return null; const r = solve(tubes, 12000); return r.ok && q.par > 0 && q.par <= r.path.length ? tubes : null;
    } catch (e) { return null; }
  },
  get(level, formula) {
    const f = formulaOf(formula), key = f + ':' + level;
    if (!this.last || this.last.key !== key) {
      const q = f === LEVEL_FORMULA && this.stock.get(level), tubes = q && this.open(q);
      if (tubes) this.last = { key, tubes, par: q.par, boss: level % 10 === 0 };
      else {
        const b = buildLevel(level, f);
        this.last = { key, tubes: b.tubes, par: b.par, boss: b.boss };
        if (f === LEVEL_FORMULA && this.stock.has(level)) this.stock.set(level, { text: Position.write(b.tubes), par: b.par });
      }
    }
    return { tubes: Logic.copy(this.last.tubes), par: this.last.par, boss: this.last.boss };
  },
  ready() { let n = 0; while (n < this.AHEAD && this.stock.has(this.from + n + 1)) n++; return n; },
  // Füllt nach dem Level `level` auf: das nächste zuerst, immer nur ein Auftrag, damit Tipps nicht warten.
  async supply(level) {
    this.from = level;
    if (this.busy) return;
    this.busy = true;
    let made = 0;
    for (;;) {
      Solver.start();
      const next = level => { for (let n = level; n <= Math.min(LEVEL_MAX, level + this.AHEAD); n++) if (!this.stock.has(n)) return n; return 0; };
      const n = Solver.worker ? next(this.from) : 0;
      if (!n) break;
      const q = await Solver.post({ level: n, formula: LEVEL_FORMULA });
      if (!q) break;
      this.stock.set(n, q);
      if (++made % 20 === 0) this.save();
      if (Screens.seen === 'settings') Settings.show();
      await new Promise(done => setTimeout(done, 15));
    }
    for (const n of [...this.stock.keys()]) if (n < this.from || n > this.from + this.AHEAD) { this.stock.delete(n); made++; }
    if (made) this.save();
    this.busy = false;
  }
};
