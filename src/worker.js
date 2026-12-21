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
        'onmessage = e => { const d = e.data; postMessage({ id: d.id, result: d.level ? core.buildLevel(d.level, d.formula) : core.solve(d.tubes, d.limit) }); };';
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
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
    for (const j of open) if (j.level) j.done(null); else this.slices(j.tubes, j.limit).then(j.done);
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
      this.worker.postMessage(Object.assign({ id }, job));
    });
  },
  solve(tubes, limit) {
    const copy = tubes.map(t => t.slice());
    this.start();
    return this.worker ? this.post({ tubes: copy, limit }) : this.slices(copy, limit);
  }
};

/* Level nach Nummer. Das nächste wird im Voraus berechnet; fehlt es doch,
   rechnet der Hauptthread es sofort aus. Beide Wege liefern dasselbe. */
const formulaOf = f => Number.isInteger(f) && f >= 1 && f < LEVEL_FORMULA ? f : LEVEL_FORMULA;
const Levels = {
  cache: new Map(),
  get(level, formula) {
    const f = formulaOf(formula), key = f + ':' + level;
    let r = this.cache.get(key);
    if (!r) { r = buildLevel(level, f); this.keep(key, r); }
    return { tubes: r.tubes.map(t => t.slice()), par: r.par, boss: r.boss };
  },
  keep(key, r) {
    this.cache.set(key, r);
    if (this.cache.size > 12) this.cache.delete(this.cache.keys().next().value);
  },
  prefetch(level) {
    const key = LEVEL_FORMULA + ':' + level;
    if (level > LEVEL_MAX || this.cache.has(key)) return;
    Solver.start();
    if (Solver.worker) Solver.post({ level, formula: LEVEL_FORMULA }).then(r => { if (r) this.keep(key, r); });
  }
};
