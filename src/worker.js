/* =====================================================================
   HINTERGRUND-SOLVER  –  Web Worker, damit das Bild nie stockt.
   Ohne Worker rechnet der Hauptthread in Portionen von wenigen ms.
   ===================================================================== */
const Solver = {
  worker: null, broken: false, jobs: new Map(), id: 0,

  start() {
    if (this.worker || this.broken) return;
    try {
      const code = coreModule.toString() + '\nconst core = coreModule();\n' +
        'onmessage = e => postMessage({ id: e.data.id, result: core.solve(e.data.tubes, e.data.limit) });';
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
    for (const j of open) this.slices(j.tubes, j.limit).then(j.done);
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
  solve(tubes, limit) {
    const copy = tubes.map(t => t.slice());
    this.start();
    if (!this.worker) return this.slices(copy, limit);
    return new Promise(done => {
      const id = ++this.id;
      this.jobs.set(id, { tubes: copy, limit, done });
      this.worker.postMessage({ id, tubes: copy, limit });
    });
  }
};
