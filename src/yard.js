/* =====================================================================
   3D-SPIELPLATZ  –  frei herumfliegen und alles anfassen
   Die Welt rechnet in world3.js auf einem zweiten Faden, look3.js malt sie.
   Hier sind Kamera, Finger, Tasten und die Leisten.
   Maus: links benutzen, rechts umsehen, Rad vor und zurück. Tasten: W A S D,
   Q und E. Handy: ein Finger sieht sich um oder greift, zwei Finger zoomen,
   links unten ist das Steuerkreuz. Direkter Link: …/platsch/#3d
   Der Schalter „2D | 3D“ (Dims, ganz unten) führt ins Labor und zurück.
   ===================================================================== */
const World3 = worldModule(seaModule, crewModule);
const YARD_THINGS = { kiste: 'Kiste', ball: 'Ball', ente: 'Ente', boot: 'Boot', fass: 'Fass', ring: 'Ring', brett: 'Brett', stein: 'Stein' };
const YARD_VIEWS = ['Wasser', 'Teilchen', 'Tempo'];
const YARD_SPOTS = { ecke: ['Ecke', [-14, 25, 49], [21, 5, 11]], vorne: ['Vorne', [21, 11, 62], [21, 7, 12]], seite: ['Seite', [-34, 9, 13], [21, 6, 12]], oben: ['Oben', [21, 66, 19], [21, 0, 12]], nah: ['Nah dran', [39, 9.5, 33], [20, 5, 10]], tief: ['Im Wasser', [6, 2.2, 19.5], [30, 4.4, 8]] };

const Yard = {
  open: false, poked: false, next: 0, tool: 'hand', ink: 1, thing: 'kiste', show3: 0, still: false, slow: false, s: null, busy: false, spare: null, due: 0, last: 0, ms: 0, fps: 60, jobs: new Map(), no: 0, fingers: new Map(), keys: new Set(), stick: [0, 0], tour: false, trip: null, seen: 0, flown: 0,
  cam: { x: -14, y: 25, z: 49, yaw: .75, pitch: -.4, v: [0, 0, 0] },

  /* ---- Draht zur Welt ---- */
  wire() {
    if (this.link) return; const got = d => this.got(d); this.link = null;
    if (typeof Worker !== 'undefined') try {
      const code = crewModule + '\n' + seaModule + '\n' + worldModule + '\nconst run = worldModule(seaModule, crewModule).serve((m, t) => postMessage(m, t || [])); onmessage = e => run(e.data);', w = new Worker(URL.createObjectURL(new window.Blob([code], { type: 'text/javascript' }))); w.onmessage = e => got(e.data);
      w.onerror = e => { if (e.preventDefault) e.preventDefault(); console.warn('3D ohne Worker: ' + e.message); w.terminate(); this.alone(); if (this.open) this.load(this.scene); }; this.link = (m, t) => w.postMessage(m, t || []);
    } catch (e) { this.link = null; }
    if (!this.link) this.alone();
  },
  alone() { const run = World3.serve(d => this.got(d)); this.link = m => run(m); this.busy = false; this.link({ a: 'new', h: this.h }); },
  tell(a, ...v) { this.link({ a, v }); },
  ask(done, a, ...v) { const id = ++this.no; this.jobs.set(id, done); this.link({ a, v, id }); },
  got(d) {
    if (d.id) { const j = this.jobs.get(d.id); this.jobs.delete(d.id); if (j) j(d.r); return; } if (this.s && this.s.buf) this.spare = this.s.buf; d.fresh = true; d.ink = this.ink; this.s = d; this.busy = false; this.ms = d.ms;
    for (const h of d.hits) if (performance.now() > (this.hush || 0)) { this.hush = performance.now() + 70; Sound.knock(h[3] / 70); break; }
    this.heavy = d.ms > 15.5 && !this.still ? (this.heavy || 0) + 1 : 0; if (this.heavy > 150 && this.h < 1.5 && !this.next) { this.next = this.h < 1.2 ? 1.2 : 1.5; if (!this.poked) this.load(this.scene); }      // zu langsam: ab der nächsten Szene gröber, beim bloßen Zusehen gleich
  },

  /* ---- Kommen und Gehen ---- */
  start() {
    const cv = $('space'); if (!Look3.init(cv)) { toast('Dein Gerät kann den 3D-Spielplatz leider nicht zeigen.'); Screens.back(); return; }
    if (!this.link) { const t = Pace.told || 1.5; this.h = Pace.level || t > 2.1 ? 1.5 : t > 1.05 ? 1.2 : 1; this.wire(); if (typeof Worker !== 'undefined') this.link({ a: 'new', h: this.h }); Look3.lost = () => { if (this.open) { Dims.to('rig'); toast('Die Grafikkarte ist ausgestiegen. In 2D geht es weiter.'); } }; }
    this.open = true; this.last = 0; cv.hidden = false; if (!this.scene) { this.load(this.want || 'damm'); this.stand('ecke', true); this.tour = !Prefs.calm; } requestAnimationFrame(() => cv.classList.add('on')); if (Pad.kind || window.matchMedia && window.matchMedia('(pointer: coarse)').matches) $('ydPad').hidden = false; this.show();
  },
  leave() { if (!this.open) return; this.open = false; this.drop(); this.keys.clear(); this.stick = [0, 0]; const cv = $('space'); cv.classList.remove('on'); setTimeout(() => { if (!this.open) cv.hidden = true; }, 420); },
  load(id) { this.scene = id; this.drop(); this.poked = false; if (this.next) { this.h = this.next; this.next = this.heavy = 0; this.tell('size', this.h); } this.tell('load', id); this.still = false; this.due = 1; },
  drop() { for (const f of this.fingers.values()) this.release(f); this.fingers.clear(); },

  /* ---- Kamera ---- */
  aspect() { return view.cw / Math.max(1, view.ch); },
  stand(k, now) {                                         // an einen festen Platz fliegen
    const [, p, t] = YARD_SPOTS[k], far = k === 'tief' ? 1 : Math.max(1, 1.02 / Math.max(.45, this.aspect())) ** .4, q = p.map((v, i) => t[i] + (v - t[i]) * far), d = t.map((v, i) => v - q[i]), l = Math.hypot(...d), to = { x: q[0], y: q[1], z: q[2], yaw: Math.atan2(d[0], -d[2]) + (k !== 'tief' && view.ch < 480 && view.cw > view.ch ? .24 : 0), pitch: Math.asin(d[1] / l) }, c = this.cam; this.tour = false; c.v = [0, 0, 0];
    if (now) { Object.assign(c, to); return; } const turn = Math.atan2(Math.sin(to.yaw - c.yaw), Math.cos(to.yaw - c.yaw)); this.trip = { t: 0, from: { ...c }, to: { ...to, yaw: c.yaw + turn } };
  },
  look(dx, dy) { this.trip = null; this.tour = false; const c = this.cam, k = .0042 * Math.min(1.5, 800 / Math.min(view.cw, view.ch)); this.seen += Math.abs(dx * k); c.yaw += dx * k; c.pitch = clamp(c.pitch - dy * k, -1.54, 1.54); },
  dirs() { const { yaw, pitch } = this.cam, a = Math.sin(yaw), b = Math.cos(yaw), c = Math.cos(pitch), s = Math.sin(pitch); return { f: [a * c, s, -b * c], r: [b, 0, a], u: [-a * s, c, b * s] }; },
  push(fwd, side = 0, up = 0) { const { f, r, u } = this.dirs(), c = this.cam; this.trip = null; this.tour = false; this.flown += Math.abs(fwd) * .5; c.x += f[0] * fwd + r[0] * side + u[0] * up; c.y += f[1] * fwd + u[1] * up; c.z += f[2] * fwd + r[2] * side + u[2] * up; this.fence(); },
  fence() { const c = this.cam; c.x = clamp(c.x, -75, 117); c.y = clamp(c.y, .8, 90); c.z = clamp(c.z, -75, 99); },
  walk(dt) {
    const c = this.cam, K = this.keys, on = (...k) => k.some(q => K.has(q)) ? 1 : 0, w = [on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + this.stick[0], on('KeyE', 'Space', 'PageUp') - on('KeyQ', 'PageDown', 'KeyC'), on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - this.stick[1]], busy = w[0] || w[1] || w[2];
    if (busy) { this.trip = null; this.tour = false; } const fast = (on('ShiftLeft', 'ShiftRight') ? 62 : 27), k = 1 - Math.exp(-dt * 9), { f, r } = this.dirs(), l = Math.max(1, Math.hypot(...w)); for (let i = 0; i < 3; i++) { const want = (f[i] * w[2] + r[i] * w[0] + (i === 1 ? w[1] : 0)) / l * fast; c.v[i] += (want - c.v[i]) * k; }
    if (busy) this.flown += Math.hypot(...c.v) * dt; c.x += c.v[0] * dt; c.y += c.v[1] * dt; c.z += c.v[2] * dt; const t = this.trip; if (t) { t.t = Math.min(1, t.t + dt / 1.15); const e = t.t * t.t * (3 - 2 * t.t); for (const q of ['x', 'y', 'z', 'yaw', 'pitch']) c[q] = lerp(t.from[q], t.to[q], e); if (t.t >= 1) this.trip = null; }
    if (this.tour) { const a = dt * .11, x = c.x - 21, z = c.z - 12; c.x = 21 + x * Math.cos(a) + z * Math.sin(a); c.z = 12 - x * Math.sin(a) + z * Math.cos(a); c.yaw -= a; } this.fence();
  },
  eye() {                                                 // Matrizen, spaltenweise
    const c = this.cam, { f, r, u } = this.dirs(), a = this.aspect(), t = Math.tan(.5) * (a < .8 ? Math.min(1.6, .8 / a) : 1), n = Look3.NEAR, F = Look3.FAR, e = [c.x, c.y, c.z], dot = q => q[0] * e[0] + q[1] * e[1] + q[2] * e[2], X = t * a, A = -(F + n) / (F - n), B = -2 * F * n / (F - n);
    const v = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r), -dot(u), dot(f), 1], p = [1 / X, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, A, -1, 0, 0, B, 0];
    // zurück: vom Bild in die Welt
    const inv = [X, 0, 0, 0, 0, t, 0, 0, 0, 0, 0, 1 / B, 0, 0, -1, A / B], w = [r[0], r[1], r[2], 0, u[0], u[1], u[2], 0, -f[0], -f[1], -f[2], 0, e[0], e[1], e[2], 1], back = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) back[i * 4 + j] += w[k * 4 + j] * inv[i * 4 + k]; return { eye: e, view: v, proj: p, back, t, X };
  },
  ray(x, y) { const { f, r, u } = this.dirs(), { t, X } = this.eye(), a = (x / view.cw * 2 - 1) * X, b = (1 - y / view.ch * 2) * t, d = [0, 1, 2].map(i => f[i] + r[i] * a + u[i] * b), l = Math.hypot(...d); return [[this.cam.x, this.cam.y, this.cam.z], d.map(v => v / l)]; },

  /* ---- Finger und Maus ---- */
  down(e) {
    const f = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: 'look', far: 0 }, F = this.fingers; this.touch = e.pointerType !== 'mouse'; $('ydPad').hidden = !this.touch; this.poked = true;
    if (this.touch && F.size === 1) { for (const o of F.values()) { this.release(o); o.mode = 'two'; } f.mode = 'two'; F.set(f.id, f); return; } F.set(f.id, f); if (F.size > 2 || e.button === 1 || e.button === 2) return;
    const [o, d] = this.ray(f.x, f.y), t = this.tool; if (t === 'hand') { f.mode = 'wait'; this.ask(r => { if (!this.fingers.has(f.id) || f.mode !== 'wait') { if (r) this.tell('let'); return; } f.mode = r === 1 || r === 2 ? 'hold' : 'look'; if (r === 1 || r === 3) Sound.pick(); if (f.mode === 'hold') this.tour = false; }, 'grab', o, d); }
    if (t === 'pour' || t === 'hose') { f.mode = t; this.tell('flow', t === 'pour' ? 1 : 2, this.ink, o, d); this.tour = false; } if (t === 'thing') { f.mode = 'hold'; this.tour = false; this.ask(r => { if (!r) { f.mode = 'look'; toast('Mehr Körper passen nicht hinein. Mit „Weg“ löschst du welche.'); } else if (!this.fingers.has(f.id)) this.tell('let'); }, 'make', this.thing, o, d); Sound.pick(); } if (t === 'rub') this.ask(r => { if (r) Sound.drop(); }, 'kill', o, d);
  },
  move(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.far += Math.abs(dx) + Math.abs(dy);
    if (f.mode === 'two') { const o = [...this.fingers.values()].find(q => q !== f); if (o) { const l = (x, y) => Math.hypot(x - o.x, y - o.y); this.push((l(e.clientX, e.clientY) - l(f.x, f.y)) * .11, -dx * .035, dy * .035); } }
    else if (f.mode === 'look') this.look(this.touch ? -dx : dx, this.touch ? -dy : dy); f.x = e.clientX; f.y = e.clientY;
  },
  up(e) { const f = this.fingers.get(e.pointerId); if (!f) return; this.release(f); this.fingers.delete(e.pointerId); },
  release(f) { if (f.mode === 'hold') this.tell('let'); if (f.mode === 'pour' || f.mode === 'hose') this.tell('flow', 0); f.mode = 'done'; },
  wheel(e) { const k = -clamp(e.deltaY, -200, 200) * .035, h = [...this.fingers.values()].find(f => f.mode === 'hold'); if (h) { const [o, d] = this.ray(h.x, h.y); this.tell('aim', o, d, k); } else this.push(k); },
  key(e, on) { if (!this.open || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (!/^(Key[WASDQEC]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Page(Up|Down))$/.test(k || '')) return; if (on) this.keys.add(k); else this.keys.delete(k); if (!k.startsWith('Shift')) e.preventDefault(); },
  pad(e, on) { const r = $('ydPad').getBoundingClientRect(), R = r.width / 2; let x = on ? (e.clientX - r.left - R) / (R * .72) : 0, y = on ? (e.clientY - r.top - R) / (R * .72) : 0; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.stick = [x, y]; $('ydKnob').style.transform = 'translate(' + (x * R * .55).toFixed(1) + 'px, ' + (y * R * .55).toFixed(1) + 'px)'; },

  /* ---- Ein Bild ---- */
  frame() {
    if (Screens.seen !== 'yard' || !this.open) return; const now = performance.now(), dt = Math.min(.1, (now - (this.last || now - 16)) / 1000); this.last = now; this.walk(dt); this.fps += ((dt ? 1 / dt : 60) - this.fps) * .05;
    for (const f of this.fingers.values()) { if (f.mode === 'hold') { const [o, d] = this.ray(f.x, f.y); this.tell('aim', o, d, 0); } if (f.mode === 'pour' || f.mode === 'hose') { const [o, d] = this.ray(f.x, f.y); this.tell('flow', f.mode === 'pour' ? 1 : 2, this.ink, o, d); } }
    this.due = this.still ? Math.min(this.due, 1) : Math.min(2.2, this.due + dt * 60); const n = Math.floor(this.due + .3); if (!this.busy) { this.busy = true; this.due -= n; const b = this.spare, m = { a: 'go', n, dt: (this.slow ? .25 : 1) / 60, buf: b, cam: [this.cam.x, this.cam.y, this.cam.z] }; this.spare = null; this.link(m, b ? [b] : []); }
    if (this.s && this.s.scene) { Look3.size(view.cw, view.ch, view.dpr); Look3.draw(this.s, this.eye(), view, { unit: this.h * .63, show: this.show3, time: this.s.time }); } this.count(now);
  },
  once() { this.still = true; this.due = 1; this.show(); Sound.tone(660, 660, .05, .08); },
  count(now) { if (now - (this.told || 0) < 300) return; this.told = now; Look3.pace(this.fps); const s = this.s; if (!s) return; $('ydStat').textContent = (this.still ? 'Angehalten · ' : this.slow ? 'Zeitlupe · ' : '') + num(s.n) + ' Teilchen · ' + num(s.count) + ' Körper · ' + s.ms.toFixed(1).replace('.', ',') + ' ms · ' + Math.round(this.fps) + ' Bilder'; },

  /* ---- Leisten ---- */
  use(k) { if (k === 'clear') { Sound.drop(); if (this.s && this.s.n) this.tell('dry'); else this.load('leer'); this.show(); return; } this.panel = k; if (['hand', 'pour', 'hose', 'thing', 'rub'].includes(k)) this.tool = k; Sound.pick(); this.show(); },
  show() {
    const P = this.panel = this.panel || 'scene'; for (const k of ['hand', 'pour', 'hose', 'thing', 'rub', 'scene', 'cam']) $('yd-' + k).setAttribute('aria-pressed', String(P === k)); $('ydPause').setAttribute('aria-pressed', String(this.still)); $('ydPause').setAttribute('aria-label', this.still ? 'Weiter' : 'Anhalten'); $('ydSlow').setAttribute('aria-pressed', String(this.slow));
    const box = $('ydPick'), add = (label, on, act, css, pic) => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); if (css) { const i = document.createElement('i'); i.className = 'drip'; i.style.background = css; b.append(i); } if (pic) b.append(pic); s.textContent = label; b.append(s); b.onclick = () => { Sound.pick(); act(); this.show(); }; box.append(b); }, say = t => { const p = document.createElement('p'); p.textContent = t; box.append(p); }; box.textContent = '';
    if (P === 'pour' || P === 'hose') RIG_ORDER.forEach(i => { if (i !== 4) add(RIG_INKS[i][0], this.ink === i, () => { this.ink = i; }, RIG_INKS[i][1]); });
    if (P === 'thing') for (const k in YARD_THINGS) add(YARD_THINGS[k], this.thing === k, () => { this.thing = k; }, '', this.icon(k));
    if (P === 'scene') for (const k in World3.SCENES) add(World3.SCENES[k].name, this.scene === k, () => { this.load(k); Coach.know('yard'); toast(World3.SCENES[k].say); });
    if (P === 'cam') { add('Rundflug', this.tour, () => { this.tour = !this.tour; this.trip = null; }); for (const k in YARD_SPOTS) add(YARD_SPOTS[k][0], false, () => this.stand(k)); YARD_VIEWS.forEach((t, i) => add(t, this.show3 === i, () => { this.show3 = i; })); }
    if (P === 'hand') { say(this.touch || Touch.kind !== 'mouse' ? 'Pack etwas oder rühr im Wasser. Daneben ziehen dreht den Blick.' : 'Pack etwas oder rühr im Wasser. Umsehen: rechte Maustaste. Fliegen: W A S D, Q, E.'); if (this.s && this.s.pump >= 0) add(this.s.pump ? 'Wellen aus' : 'Wellen an', !!this.s.pump, () => { this.tell('swing', this.s.pump ? 0 : 1); this.s.pump = this.s.pump ? 0 : 1; }); } if (P === 'rub') say('Tipp auf einen Körper, dann ist er weg.');
  },
  icon(k) {                                               // kleines Bild für die Leiste
    const v = document.createElement('canvas'), c = v.getContext('2d'); v.width = 90; v.height = 60; v.className = 'pic'; c.setTransform(2, 0, 0, 2, 45, 30); c.lineJoin = 'round'; const poly = (col, ...p) => { c.fillStyle = col; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); }, oval = (col, x, y, a, b) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
    const cube = (w, h, d, a, b, e) => { poly(a, [-w, -h + d / 2], [0, -h + d], [0, h + d / 2], [-w, h]); poly(b, [w, -h + d / 2], [0, -h + d], [0, h + d / 2], [w, h]); poly(e, [-w, -h + d / 2], [0, -h], [w, -h + d / 2], [0, -h + d]); };
    if (k === 'kiste') cube(11, 7, 10, '#b87431', '#8f5722', '#efb268'); if (k === 'stein') cube(13, 4, 9, '#7d849f', '#5f6683', '#b9bfd2'); if (k === 'brett') cube(19, 0, 11, '#b87738', '#8f5a26', '#f1c17c'); if (k === 'ball') { oval('#ff4061', 0, 0, 12, 12); oval('#fbfaff', 0, 0, 5, 12); oval('#fff', -4, -5, 3, 2); }
    if (k === 'ring') { c.lineWidth = 6; c.strokeStyle = '#ff4061'; c.beginPath(); c.ellipse(0, 0, 14, 7.5, 0, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.setLineDash([8, 9]); c.stroke(); } if (k === 'fass') { oval('#8d5423', 0, 9, 9, 3.5); poly('#c98843', [-9, -9], [9, -9], [10.5, 0], [9, 9], [-9, 9], [-10.5, 0]); oval('#f1c17c', 0, -9, 9, 3.5); c.fillStyle = '#767a90'; c.fillRect(-10, -5, 20, 2); c.fillRect(-10, 4, 20, 2); }
    if (k === 'ente') { oval('#ffd21f', -2, 5, 13, 8); oval('#ffd21f', 6, -5, 7, 7); poly('#ff7a1a', [11, -6], [19, -3.500], [11, -1]); oval('#1b1330', 8, -7, 1.4, 1.7); oval('#ffc400', -4, 4, 6, 4); } if (k === 'boot') { poly('#ff4b51', [-18, -2], [15, -2], [20, -6], [12, 9], [-13, 9]); poly('#ffd9b0', [-18, -4.500], [16, -4.500], [15, -1.500], [-18, -1.500]); } return v;
  },
  /* Bild für die Spielauswahl: ein Becken von schräg oben */
  poster(cv) {
    const f = Pad.sheet(cv); if (!f) return; const c = cv.getContext('2d'); c.setTransform(f, 0, 0, f, 0, 0); const P = (x, y, z) => [220 + (x - z) * 150, 300 + (x + z) * 74 - y * 150], poly = (col, ...p) => { c.fillStyle = col; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...P(...q))); c.closePath(); c.fill(); }, g = c.createLinearGradient(0, 0, 0, 500); g.addColorStop(0, '#2b1766'); g.addColorStop(.6, '#5a2f9a'); g.addColorStop(1, '#1d1050'); c.fillStyle = g; c.fillRect(0, 0, 440, 500);
    poly('#dfeaf6', [-.7, 0, -.7], [.7, 0, -.7], [.7, 0, .7], [-.7, 0, .7]); const h = (x, z) => .42 + .05 * Math.sin(x * 5 + z * 3) + .03 * Math.sin(z * 9), rim = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n * 1.4 - .7)); poly('rgba(30, 140, 220, .78)', [-.7, 0, .7], [.7, 0, .7], ...rim(20, t => [-t, h(-t, .7), .7])); poly('rgba(18, 104, 190, .82)', [.7, 0, .7], [.7, 0, -.7], ...rim(20, t => [.7, h(.7, t), t])); poly('rgba(96, 200, 250, .9)', ...rim(20, t => [t, h(t, -.7), -.7]), ...rim(20, t => [.7, h(.7, t), t]), ...rim(20, t => [-t, h(-t, .7), .7]), ...rim(20, t => [-.7, h(-.7, -t), -t]));
    const cube = (x, y, z, s, a, b, e) => { poly(a, [x - s, y - s, z + s], [x + s, y - s, z + s], [x + s, y + s, z + s], [x - s, y + s, z + s]); poly(b, [x + s, y - s, z + s], [x + s, y - s, z - s], [x + s, y + s, z - s], [x + s, y + s, z + s]); poly(e, [x - s, y + s, z - s], [x + s, y + s, z - s], [x + s, y + s, z + s], [x - s, y + s, z + s]); }; cube(-.25, .5, -.2, .17, '#c98843', '#9a622a', '#f3bd78'); cube(.05, .92, -.25, .14, '#c98843', '#9a622a', '#f3bd78');
    const [bx, by] = P(.35, .55, .25), r = 44; for (const [k, col] of [[1, '#ff4061'], [.45, '#fbfaff']]) { c.fillStyle = col; c.beginPath(); c.ellipse(bx, by, r * k, r, .3, 0, 7); c.fill(); } c.fillStyle = 'rgba(255, 255, 255, .8)'; c.beginPath(); c.ellipse(bx - 15, by - 19, 11, 7, -.6, 0, 7); c.fill(); poly('rgba(96, 200, 250, .5)', ...rim(12, t => [.1 + (t + .7) * .4, h(.4, .5) + .02 * Math.sin(t * 9), .55]), [.66, .3, .66], [.1, .3, .66]);
    c.strokeStyle = 'rgba(230, 222, 255, .9)'; c.lineWidth = 4; const L = (...p) => { c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...P(...q))); c.stroke(); }; L([-.7, 1.05, -.7], [.7, 1.05, -.7], [.7, 1.05, .7], [-.7, 1.05, .7], [-.7, 1.05, -.7]); for (const [x, z] of [[.7, .7], [-.7, .7], [.7, -.7]]) L([x, 0, z], [x, 1.05, z]); L([-.7, 0, .7], [.7, 0, .7], [.7, 0, -.7]);
  }
};

/* ---- 2D und 3D ---- Labor und Spielplatz sind zwei Blicke auf dieselbe Engine. Der Schalter oben nimmt die Szene mit.
   Gibt es sie drüben nicht, kommt die ähnlichste. Wer nur kurz hinüberschaut, findet beim Zurückschalten alles so vor, wie er es verlassen hat */
const Dims = {
  yard: { honig: 'oel', strand: 'damm', lava: 'hafen', kochen: 'baelle', eis: 'hafen', blasen: 'baelle', tinte: 'regen', gut: 'hafen', bruecke: 'rampe', wippe: 'rad', fall: 'rampe', wirbel: 'regen', uhr: 'rampe', tor: 'damm', pudding: 'baelle', stress: 'damm' },
  rig: { hafen: 'gut', rampe: 'fall', baelle: 'blasen' }, last: null,
  twin(to, id) { return (to === 'yard' ? World3.SCENES : RIG_SCENES)[id] ? id : this[to][id] || 'leer'; },
  to(name) {
    const from = Screens.now; if (from === name || Screens.timer || !['rig', 'yard'].includes(from)) return; Sound.pick(); if (name === 'yard' && !Look3.init($('space'))) { toast('Dein Gerät kann kein 3D zeigen. In 2D geht alles.'); return; }
    const here = from === 'rig' ? Rig : Yard, there = name === 'rig' ? Rig : Yard, id = here.scene || 'damm', l = this.last, want = there.scene && (l && l[from] === id && l[name] === there.scene || this.twin(name, id) === there.scene) ? '' : this.twin(name, id);
    there.slow = here.slow; const first = !there.scene; if (first) there.want = want; Screens.swap(name); if (want && !first) { there.load(want); there.show(); } this.last = { [from]: id, [name]: there.scene };
  },
  show(s) { for (const [id, name] of [['dim2', 'rig'], ['dim3', 'yard']]) $(id).setAttribute('aria-pressed', String(s === name)); }
};
