/* =====================================================================
   TUTORIAL  –  im ersten Level jedes Spiels
   Eine Sprechblase sagt, was zu tun ist, und eine Hand macht es an der
   richtigen Stelle vor. Der nächste Schritt kommt, sobald man es selbst
   getan hat. Spiele mit Leveln zeigen es immer im ersten Level, Zeitrennen,
   Duell und Labor beim ersten Besuch.
   Ein Schritt: say (Text), hand() (null, { tap: [x, y] } oder { drag: [[x, y], …] }),
   done() (geschafft?) oder ohne done ein Knopf „Weiter“.
   ===================================================================== */
const Coach = {
  id: '', i: 0, t: 0, wait: 0, off: '', text: null, plan: { key: '', n: 0, way: [] },
  VEILS: ['vPause', 'vWin', 'vStuck', 'vCode', 'vRecipes', 'vDaily', 'vLook', 'vDuel', 'vGlass', 'vRace', 'vRiver', 'vMap', 'vBook', 'vShelf', 'vPerl'],

  /* ---- Hilfen für die Klassiker: der nächste gute Zug ---- */
  at(i) { const g = glasses[i]; return g ? [g.hx * view.s, (g.hy + DEPTH * .5) * view.s] : null; },
  move() {                                                // wer der Hand folgt, bleibt auf demselben Weg; sonst wird neu gerechnet
    const key = Game.key(), q = this.plan, n = Game.hist.length, l = Game.hist[n - 1]; if (q.key === key) return q.way[0] || null;
    const m = q.way[0], same = m && l && n === q.n + 1 && l.a === m.a && l.b === m.b && key.startsWith(Game.session + '/') && q.key.startsWith(Game.session + '/');
    this.plan = { key, n, way: same ? q.way.slice(1) : Logic.won(Game.tubes) ? [] : bestWay(Game.tubes, 20000).path || [] }; return this.plan.way[0] || null;
  },
  show(kind) {                                            // Hand auf dem Glas, das als nächstes dran ist
    if (pours.length || Game.won) return null; const m = this.move(), a = Game.sel; if (!m) return null;
    const p = this.at(a < 0 ? m.a : a === m.a ? m.b : a); return p && { tap: p };      // falsches Glas gewählt: zurückstellen
  },
  sort(first, second, third) {
    const hand = () => this.show();
    return [{ say: first, hand, done: () => Game.sel >= 0 || Game.hist.length > 0 }, { say: second, hand, done: () => Game.hist.length > 0 && !pours.length }, { say: third, hand, done: () => Game.won }];
  },
  track(free) { return Screens.seen === 'game' && Game.level === 1 && !Runner.cur && (free ? Game.free === free : ['', 'replay'].includes(Game.free)); },

  get lessons() {
    if (this.all) return this.all; const R = p => [River.ox + p[0] * River.k, River.oy + p[1] * River.k], K = b => [Klecks.ox + b.x * Klecks.k, Klecks.oy + b.y * Klecks.k], mid = id => { const r = $(id).getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; };
    const pull = q => q ? { drag: [K(q.a), [(K(q.a)[0] + K(q.b || q.g)[0]) / 2, Math.min(K(q.a)[1], K(q.b || q.g)[1]) - (q.b ? 60 : 0) * Klecks.k], K(q.b || q.g)] } : null;
    return this.all = {
      sort: { on: () => this.track(''), steps: this.sort('Tippe dieses Glas an. Du nimmst damit seine oberste Farbe.', 'Jetzt tippe hierhin. Farbe darf auf dieselbe Farbe oder in ein leeres Glas.', 'Genau so! Weiter, bis in jedem Glas nur noch eine Farbe ist. Verklickt? Unten ist Rückgängig.') },
      mix: { on: () => this.track('mix'), steps: this.sort('Hier mischst du. Tippe zuerst dieses Glas an.', 'Und jetzt dieses. Zwei Grundfarben ergeben zusammen eine neue.', 'Super! Misch weiter, bis jedes Glas voll mit einer einzigen Farbe ist.') },
      blind: { on: () => this.track('blind'), steps: [{ say: 'Hier siehst du nur die oberste Farbe. Was darunter liegt, ist verdeckt.' }, { say: 'Gieß die oberste Farbe um, dann zeigt sich die nächste.', hand: () => this.show(), done: () => Game.hist.length > 0 && !pours.length }, { say: 'Merk dir, was du gesehen hast. Und jetzt sortiere alles!' }] },
      few: { on: () => this.track('few'), steps: [{ say: 'Hier zählt jeder Zug! Oben steht, wie viele du noch hast.' }, { say: 'Überleg vorher, welche Farbe wohin muss. Fang zum Beispiel so an.', hand: () => this.show(), done: () => Game.hist.length > 0 && !pours.length }] },
      race: { once: true, on: () => Screens.seen === 'game' && Game.free === 'race', steps: [{ say: 'Löse so viele Rätsel, wie du schaffst. Jedes gelöste bringt neue Sekunden.' }, { say: 'Die Uhr läuft ab deinem ersten Zug. Los!', hand: () => this.show(), done: () => Game.hist.length > 0 }] },
      river: { on: () => Screens.seen === 'river' && River.level === 1, steps: [
        { say: 'Der kleine Klecks hat Durst! Zieh mit dem Finger eine Rampe, damit die Farbe in seinen Mund läuft.', hand: () => ({ drag: River.map.way[0].map(R) }), done: () => River.strokes.length > 0 },
        { say: 'Je weniger du malst, desto mehr Sterne bleiben oben übrig. Geht etwas daneben? Tipp den Oktopus an.', done: () => River.won }] },
      klecks: { on: () => Screens.seen === 'klecks' && Klecks.open && Klecks.n === 1, steps: [
        { say: 'Zieh einen Klecks auf einen gleichen. Aus zwei Einsern wird ein Zweier!', hand: () => { const q = Klecks.grip ? null : Klecks.useful(); return q && q.b ? pull(q) : null; }, done: () => Klecks.data.merged > 0 },
        { say: 'Der Oktopus zeigt in seiner Blase, was er will. Zieh ihm den passenden Klecks hinunter.', hand: () => Klecks.grip ? null : pull(Klecks.useful()), done: () => Klecks.data.fed > 0 },
        { say: 'Lecker! Für mehr Kleckse tippst du auf das Rohr. Jeder kostet eine Energie, und die lädt sich von selbst auf.', hand: () => { if (Klecks.grip) return null; const q = Klecks.useful(); if (q) return pull(q); const p = Klecks.pipes[0]; return p && Klecks.list.every(b => !b.fly) ? { tap: K({ x: p.x, y: 30 }) } : null; }, done: () => Klecks.n > 1 }] },
      kette: { once: true, on: () => Screens.seen === 'klecks' && Klecks.open && Klecks.n > 1 && (!!Klecks.run || !!Raum.chance()), steps: [
        { say: 'Neu: Ketten! Führ diese beiden zusammen. Liegt daneben der nächste Gleiche, rollt es von allein weiter.', hand: () => Klecks.grip ? null : pull(Raum.chance()), done: () => Klecks.data.chains > 0 }] },
      hunger: { once: true, on: () => Screens.seen === 'klecks' && Klecks.open && !Klecks.grip && Klecks.data.chains > 0 && Raum.eager(), steps: [
        { say: 'Dieser Gast hat ein Geschenk! Tipp ihn an: Dann will er seinen Klecks größer und gibt es dir.', hand: () => { const g = Raum.eager(); return g ? { tap: K({ x: g.x, y: g.y - 6 }) } : null; }, done: () => Klecks.data.raised > 0 }] },
      stern: { once: true, on: () => Screens.seen === 'klecks' && Klecks.open && Klecks.n > 1 && Klecks.list.some(b => b.hue === 'stern' && b.loose), steps: [
        { say: 'Ein Stern! Zieh ihn auf irgendeinen Klecks, dann wird der eine Nummer größer.', done: () => Klecks.data.used > 0 }] },
      isle: { once: true, on: () => Screens.seen === 'isle' && Isle.open, steps: [
        { say: 'Das ist deine Insel! Halt den Finger über das Pflänzchen, dann regnet es Farbe.', hand: () => { const q = Isle.plants[0]; return { tap: [Isle.ox + (q ? q.x : 118) * Isle.k, Isle.oy + 250 * Isle.k] }; }, done: () => Isle.plants.some(q => q.n > 24) },
        { say: 'Es trinkt und wächst. Nimm jetzt unten eine andere Farbe und gieß weiter, dann mischt es sie.', hand: () => { const b = $('isPick').children[Isle.color === 1 ? 0 : 1]; if (!b || !b.getBoundingClientRect || Isle.rain) return null; const z = b.getBoundingClientRect(); return { tap: [(z.left + z.right) / 2, (z.top + z.bottom) / 2] }; }, done: () => Isle.plants.some(q => q.n >= PLANTS[q.k][1]) },
        { say: 'Schön! Neue Mischungen kommen oben ins Farbbuch. Unten kannst du säen, Rampen malen und Kleckse aussetzen.' }] },
      rig: { once: true, on: () => Screens.seen === 'rig' && Rig.open, steps: [
        { say: 'Willkommen im Labor! Halt den Finger ins Becken, dann läuft Farbe hinein.', hand: () => ({ tap: [Rig.x + Rig.w * Rig.z * .68, Rig.y + Rig.h * Rig.z * .3] }), done: () => Rig.poured > .6 },
        { say: 'Und so rechnet die Physik: Tipp auf „Röntgen“ und dann auf „Tempo“.', hand: () => { if (Rig.panel !== 'view') return { tap: mid('rg-view') }; const b = $('rgPick').children[2], z = b && b.getBoundingClientRect && b.getBoundingClientRect(); return z ? { tap: [(z.left + z.right) / 2, (z.top + z.bottom) / 2] } : null; }, done: () => Rig.view !== 'farbe' },
        { say: 'Oben hältst du die Zeit an oder machst sie langsam. Unter „Szenen“ warten Versuche, und der Schalter oben zeigt alles in 3D.' }] },      // wer selbst eine Szene öffnet, kennt sich schon aus: Rig und Yard rufen dann know()
      yard: { once: true, on: () => Screens.seen === 'yard' && Yard.open, steps: [
        { say: 'Willkommen in 3D! Zieh irgendwo neben dem Becken, dann drehst du deinen Blick.', hand: () => ({ drag: (view.cw < view.ch ? [[.85, .66], [.45, .66]] : [[.96, .5], [.82, .5]]).map(([u, v]) => [view.cw * u, view.ch * v]) }), done: () => Yard.seen > .35 },
        { get say() { return Touch.kind === 'mouse' ? 'Mit W A S D fliegst du herum, mit Q und E hinunter und hinauf. Das Mausrad holt dich näher.' : 'Mit dem Kreis links unten fliegst du herum. Zwei Finger holen dich näher.'; }, hand: () => Touch.kind === 'mouse' || $('ydPad').hidden ? null : { drag: [mid('ydPad'), [mid('ydPad')[0], mid('ydPad')[1] - 40]] }, done: () => Yard.flown > 9 },
        { say: 'Jetzt pack etwas und zieh es hoch! Unten warten Rohr, Strahl, neue Dinge und Szenen, oben geht es zurück zu 2D.' }] },
      duel: { once: true, on: () => Screens.seen === 'duel', steps: [{ say: 'Hier trittst du gegen andere an. Alle bekommen genau dasselbe Rätsel.' }, { say: 'Löse es, schick den Link weiter und schau, wer besser ist. Zum Üben gibt es jeden Tag das Tagesrätsel.' }] },
      mixer: { once: true, on: () => Screens.seen === 'mixer' && !!Mixer.glass, steps: [
        { say: 'Such dir oben eine Farbe für das Rohr aus.', hand: () => ({ tap: mid('mxBase1') }), done: () => Mixer.base !== this.was || Mixer.units > .05 },
        { say: 'Halt diesen Knopf gedrückt, dann läuft sie ins Glas.', hand: () => ({ tap: mid('mxRun') }), done: () => Mixer.units > .3 && !Mixer.open },
        { say: 'Jetzt nimm eine zweite Farbe dazu, die beiden mischen sich.', hand: () => ({ tap: mid('mxBase' + (Mixer.glass.parts[2] > 0 ? 0 : 2)) }), done: () => Mixer.glass.parts.filter(v => v > 0).length > 1 },
        { say: 'Zu viel drin? Mit dem Regler kippst du das Glas und gießt etwas aus.', hand: () => { const r = $('mxTilt').getBoundingClientRect(), y = (r.top + r.bottom) / 2; return { drag: [[(r.left + r.right) / 2, y], [r.left + (r.right - r.left) * .85, y]] }; } }] },
      build: { once: true, on: () => Screens.seen === 'build', steps: [{ say: 'Hier entstehen eigene Level. Bau selbst eines, oder stell Farben und Gläser ein und lass es dir erstellen.' }] },
      edit: { once: true, on: () => Screens.seen === 'edit', steps: [{ say: 'Wähl unten eine Farbe oder „Glas“ und tippe ins Raster. Ziehen verschiebt.' }, { say: 'Oben steht immer, ob dein Level lösbar ist. Wenn nicht, hilft „Korrigieren“.' }] }
    };
  },

  covered() { return Screens.now !== Screens.seen || !!Ask.cancel || this.VEILS.some(id => $(id).classList.contains('on')); },
  taught(id) { return Store.data.taught.includes(id); },
  find() { for (const [id, l] of Object.entries(this.lessons)) if (l.on() && !(l.once && this.taught(id))) return id; return ''; },

  tick(dt) {
    this.t += dt; if ((this.wait += dt) < 1 / 60 - 1e-6) return; this.wait = Math.min(1 / 60, this.wait - 1 / 60);
    const id = this.find(); if (id !== this.id) { this.id = id; this.i = 0; this.t = 0; this.off = ''; this.was = Mixer.base; this.key = ''; }
    const l = this.lessons[id], fresh = id && this.stamp(id); if (id && fresh !== this.key) { this.key = fresh; this.i = 0; this.off = ''; }      // Level neu begonnen: wieder von vorn
    if (!id || this.off === id || this.covered()) { this.hide(); return; }
    let s = l.steps[this.i]; while (s && s.done && s.done()) { this.step(); s = l.steps[this.i]; }
    if (!s) { this.end(); return; }
    if (this.text !== s) { this.text = s; this.t = 0; $('coText').textContent = s.say; $('coNext').hidden = !!s.done; $('coNext').textContent = this.i === l.steps.length - 1 ? 'Los!' : 'Weiter'; $('coDots').textContent = l.steps.length > 1 ? (this.i + 1) + ' von ' + l.steps.length : ''; $('coach').dataset.at = Screens.seen; $('coach').dataset.side = Screens.seen === 'river' && River.pipes.length && River.pipes[0].x > RIVER_W / 2 ? 'left' : 'right'; $('coach').hidden = false; if (Screens.seen === 'game') { this.tall = Game.session; this.fit(); } }
    this.point(s.hand ? s.hand() : null);
  },
  stamp(id) { return id === 'river' ? 'r' + River.runs : id === 'klecks' ? 'k' + Klecks.runs : ['sort', 'mix', 'blind', 'few'].includes(id) ? 's' + Game.session : id; },
  step() { this.i++; this.t = 0; Sound.tone(520, 780, .12, .08); },
  next() { this.step(); Sound.pick(); },
  end() { const id = this.id; this.off = id; if (this.lessons[id].once && !this.taught(id)) { Store.data.taught.push(id); Store.flush(); } this.hide(); },
  know(id) { if (this.id === id && this.off !== id) this.end(); },
  skip() { if (this.id) this.end(); Sound.pick(); },
  hide() { if (this.text) { this.text = null; $('coach').hidden = true; } this.point(null); },
  /* Am Handy rücken die Gläser unter die Karte, damit sie nichts verdeckt, und bleiben dort bis zum nächsten Level */
  room() { return this.tall === Game.session && Screens.seen === 'game' && view.cw < 700 && view.ch > 540 && view.ch > view.cw ? view.ch > 600 ? 146 : 104 : 0; },
  fit() { const k = this.room(); if (k !== this.held) { this.held = k; layout(false); } },
  again() { Store.data.taught = []; Store.flush(); this.off = ''; this.id = ''; Sound.pick(); toast('Die Tutorials kommen wieder, sobald du ein Spiel öffnest.'); },

  /* Die Hand: tippt oder zieht. Ring: hier drückt sie. */
  point(h) {
    const hand = $('coHand'), ring = $('coRing'); if (!h) { if (this.seen) { this.seen = false; hand.style.opacity = ring.style.opacity = '0'; } return; }
    this.seen = true; let x, y, press = 0, show = 1; const still = Prefs.calm;
    if (h.tap) { [x, y] = h.tap; const k = this.t % 1.3 / 1.3; press = still ? .5 : k > .35 && k < .62 ? Math.sin((k - .35) / .27 * Math.PI) : 0; }
    else {
      const q = h.drag, part = q.slice(1).map((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1])), all = part.reduce((a, b) => a + b, 0) || 1, k = still ? .5 : this.t % 2.4 / 2.4, e = clamp((k - .16) / .62, 0, 1); let d = all * e * e * (3 - 2 * e), i = 0;
      while (i < part.length - 1 && d > part[i]) d -= part[i++]; const f = part[i] ? Math.min(1, d / part[i]) : 0; x = lerp(q[i][0], q[i + 1][0], f); y = lerp(q[i][1], q[i + 1][1], f); press = clamp(k / .12, 0, 1) * clamp((.9 - k) / .1, 0, 1); show = still ? 1 : clamp(k / .08, 0, 1) * clamp((1 - k) / .08, 0, 1);
    }
    const lift = (1 - press) * 12; hand.style.opacity = show.toFixed(2); hand.style.transform = 'translate(' + (x - 23 + lift * .5).toFixed(1) + 'px,' + (y - 7 + lift).toFixed(1) + 'px) scale(' + (1 - press * .1).toFixed(3) + ')';
    ring.style.opacity = (press * .9 * show).toFixed(2); ring.style.transform = 'translate(' + (x - 24).toFixed(1) + 'px,' + (y - 24).toFixed(1) + 'px) scale(' + (.55 + press * .45).toFixed(3) + ')';
  }
};
