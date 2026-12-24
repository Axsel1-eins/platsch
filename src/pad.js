/* =====================================================================
   TABLET  –  iPad und andere große Geräte zum Anfassen
   Das iPad gibt sich als Mac aus, meldet aber mehrere Finger. Ob gerade
   eine Tastatur mit Trackpad dranhängt, spielt keine Rolle: Alles bleibt
   gleich, auch wenn man sie mitten im Spiel ansteckt.
   on:   Tablet mit genug Platz; im schmalen geteilten Bildschirm gilt das Handy
   side: quer, die Spielfelder nutzen die ganze Höhe, alles andere steht daneben
   u:    wächst mit der kürzeren Seite, z: um so viel größer sind die kleinen Bilder
   Die Regeln dazu stehen in pad.css unter body.pad und body.side.
   ===================================================================== */
const Pad = {
  on: false, side: false, u: 1, z: 1, up: 0, low: 0,
  get kind() {                                            // 'iPad', 'Tablet' oder '' für Handy und Computer
    const n = window.navigator; if (!n || !(n.maxTouchPoints > 1)) return ''; const s = n.userAgent || '';
    return /iPad|Macintosh/.test(s) ? 'iPad' : /Android/.test(s) && window.screen && Math.min(window.screen.width, window.screen.height) >= 600 ? 'Tablet' : '';
  },
  fit(w, h) {                                             // gehört vor jede Aufteilung: layout() ruft es
    this.on = !!this.kind && w >= 620 && h >= 560; this.side = this.on && w >= 880 && w > h * 1.15;
    this.u = this.on ? clamp(Math.min(w, h) / 744, .9, 1.3) : 1; this.z = this.on ? this.u * 1.18 : 1;
    const root = document.documentElement, list = document.body && document.body.classList; if (!list || !root || !root.style || !root.style.setProperty) return;
    list.toggle('pad', this.on); list.toggle('side', this.side); root.style.setProperty('--u', this.u.toFixed(3)); root.style.setProperty('--z', this.z.toFixed(3)); root.style.setProperty('--vh', h + 'px');
    const css = window.getComputedStyle && window.getComputedStyle(root), rim = q => Math.max(0, (parseFloat(css && css.getPropertyValue ? css.getPropertyValue(q) : 0) || 0) - 12);
    this.up = rim('--rim-t'); this.low = rim('--rim-b');       // Uhr und Strich am Rand: so viel kommt zu den üblichen zwölf Punkten dazu
  },
  /* Platz für ein Spielfeld: [oben, unten] in Bildpunkten. Auf dem Tablet zählt, wie hoch Leiste und Knöpfe dort wirklich sind; quer stehen sie daneben */
  room(bar, tools, top, low, gap = 12, foot = 12, wide = false) {      // gap, foot: Luft über und unter dem Feld; wide: füllt auch quer die ganze Breite
    if (this.side && !wide) return [30 + this.up, 18 + this.low]; if (!this.on) return [top + this.up, low + (low > 40 ? this.low : 0)];
    const a = $(bar).getBoundingClientRect(), b = $(tools).getBoundingClientRect(); return a.height && b.height ? [Math.round(a.bottom + gap), Math.round(view.ch - b.top + foot)] : [top * this.u + this.up, low * this.u + this.low];
  },
  /* Bilder der Spielauswahl werden einmal gezeichnet, 440 mal 500. Auf dem Tablet sind sie größer zu sehen, darum dort in doppelter Feinheit. 0: schon da */
  sheet(cv) { const f = this.on ? 2 : 1; if (!cv.getContext || cv.width === 440 * f || cv.width === 880) return 0; cv.width = 440 * f; cv.height = 500 * f; return f; },
  /* Leiste, die seitlich weitergeht: Der Rand blendet aus, statt einen Knopf mittendurch zu schneiden */
  edge(e) { if (!e || !e.classList) return; const x = e.scrollLeft || 0, far = (e.scrollWidth || 0) - (e.clientWidth || 0); e.classList.toggle('more-l', x > 4); e.classList.toggle('more-r', far > 4 && x < far - 4); },
  /* Bildschirmtastatur: Sie legt sich über die Seite. Fenster und Listen rücken so weit hoch, dass das Feld zu sehen bleibt */
  keys() {
    const v = window.visualViewport, all = document.documentElement.clientHeight || view.ch, k = v && this.typing && Math.abs(v.scale - 1) < .05 ? Math.max(0, Math.round(all - v.height - v.offsetTop)) : 0;
    if (k === this.board) return; this.board = k; document.documentElement.style.setProperty('--kb', k + 'px'); if (!k && window.scrollTo) window.scrollTo(0, 0);      // Safari schiebt die Seite hoch und vergisst sie dort
  },
  board: 0,
  get typing() { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName || '') && a.type !== 'range'; },
  init() {
    const v = window.visualViewport, w = window; if (v && v.addEventListener) { v.addEventListener('resize', () => this.keys()); v.addEventListener('scroll', () => this.keys()); } w.addEventListener('focusin', () => this.keys()); w.addEventListener('focusout', () => setTimeout(() => this.keys(), 60));
    /* Safari vergrößert mit zwei Fingern die ganze Seite, auch wenn man es verbietet. Auf dem Trackpad holt dieselbe Geste im 3D-Spielplatz und im Bauplatz näher heran */
    if (document.addEventListener) document.addEventListener('scroll', e => { if (e.target && e.target.id === 'rgPick') this.edge(e.target); }, { capture: true, passive: true });
    let was = 1; const list = (el, ev, f) => el && el.addEventListener && el.addEventListener(ev, f, { passive: false });
    list(document, 'gesturestart', e => { e.preventDefault(); was = 1; });
    list(document, 'gesturechange', e => { e.preventDefault(); const f = e.scale / was; was = e.scale; if (!(f > .2 && f < 5) || Lead.down) return; if (Screens.now === 'yard') Yard.wheel({ deltaY: -Math.log(f) * 420 }); else if (Screens.now === 'edit' && e.target === $('eBoard')) { const p = Editor.at2(e); Editor.zoom(f, p[0], p[1]); } });
    list(document, 'gestureend', e => e.preventDefault());
    /* Der Pencil will Handschrift erkennen und verschluckt dafür kurze Striche, solange jemand die Bewegung nicht für sich beansprucht.
       Und wer am linken oder rechten Rand zu malen beginnt, blättert in Safari sonst zur vorigen Seite */
    for (const id of ['game', 'space', 'eBoard', 'ydPad']) { list($(id), 'touchmove', e => { if (e.cancelable) e.preventDefault(); }); list($(id), 'touchstart', e => { const t = e.touches && e.touches[0]; if (t && e.cancelable && (t.clientX < 26 || t.clientX > view.cw - 26)) e.preventDefault(); }); }
  }
};

/* Genau ein Zeiger führt. Ein zweiter Finger oder der Handballen darf einen Strich nicht an sich reißen und einen
   getragenen Klecks nicht fallen lassen. Der Pencil geht vor: Liegt er auf oder schwebt er knapp darüber, zählt keine Hand.
   Der 3D-Spielplatz, der Bauplatz und die Gläser beim Sortieren kennen mehrere Finger und fragen nur nach dem Handballen. */
const Lead = {
  id: null, kind: '', pen: -1e9, down: 0, list: new Set(),
  now() { return window.performance.now(); },
  palm(e) { return e.pointerType === 'touch' && (this.kind === 'pen' && this.id !== null || this.now() - this.pen < 500); },
  see(e) { if (e.pointerType === 'pen') this.pen = this.now(); },
  take(e) {                                               // aufgesetzt: darf dieser Zeiger führen?
    this.see(e); if (e.isPrimary) this.list.clear(); this.list.add(e.pointerId); this.down = this.list.size; if (this.palm(e)) return false;
    if (this.id !== null && this.id !== e.pointerId) { if (e.pointerType === 'pen' && this.kind === 'touch') this.drop(); else if (!(e.isPrimary && e.pointerType === this.kind)) return false; }      // der erste Finger einer neuen Berührung: Vom alten fehlt nur die Meldung, dass er weg ist
    this.id = e.pointerId === undefined ? 'maus' : e.pointerId; this.kind = e.pointerType || ''; return true;
  },
  is(e) { return this.id === (e.pointerId === undefined ? 'maus' : e.pointerId); },
  follow(e) { this.see(e); return this.id === null ? !this.palm(e) : this.is(e); },      // schwebt nur oder führt
  free(e) { this.see(e); this.list.delete(e.pointerId); this.down = this.list.size; if (this.id === null) return !this.palm(e); if (!this.is(e)) return false; this.id = null; return true; },
  drop() {}                                               // was die Hand begonnen hat, endet, bevor der Pencil übernimmt (main.js)
};
