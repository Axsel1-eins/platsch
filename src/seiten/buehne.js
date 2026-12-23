/* =====================================================================
   BÜHNE  –  der Rahmen für die Seiten neben Platsch (rennen/, waffen/)
   Startbild, Levelübersicht ohne Ende, Pause, Ergebnis, Ton, Speicher.
   Eine Seite meldet sich mit Buehne.los({...}) an und bekommt dafür
   step(dt) und paint(c, w, h) aufgerufen.
   ===================================================================== */
const $ = id => document.getElementById(id);
const Ton = {                                             // alles aus dem Rechner, keine Dateien
  an: true, c: null, out: null, last: {},
  wach() { if (!this.an) return; try { if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = .5; const k = c.createDynamicsCompressor(); this.out.connect(k); k.connect(c.destination); const b = this.rausch = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (this.c.state !== 'running') { const p = this.c.resume(); if (p && p.catch) p.catch(() => {}); } } catch (e) { this.c = null; } },
  get da() { return this.an && this.c && this.c.state === 'running'; },
  oft(name, gap) { const t = performance.now(); if (t - (this.last[name] || 0) < gap) return true; this.last[name] = t; return false; },
  ton(f0, f1, len, vol, type = 'sine', wait = 0) { if (!this.da) return; const c = this.c, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.012, len / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + .02); },
  zisch(f0, f1, len, vol, q = 1, type = 'bandpass', wait = 0) { if (!this.da) return; const c = this.c, t = c.currentTime + wait, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.rausch; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * .7); s.stop(t + len + .02); },
  knall(k = 1) { if (this.oft('knall', 60)) return; this.zisch(1400, 90, .7 + k * .3, .55 * Math.min(1.4, k), .5, 'lowpass'); this.ton(110, 32, .5, .5 * Math.min(1.2, k)); }, stoss(k) { if (this.oft('stoss', 45)) return; this.ton(130 + Math.random() * 60, 60, .09, Math.min(.3, k * .3)); this.zisch(700, 260, .06, Math.min(.16, k * .16)); },
  holz() { if (this.oft('holz', 50)) return; for (let i = 0; i < 3; i++) this.zisch(900 + Math.random() * 900, 380, .07, .24, 2.5, 'bandpass', i * .035); }, glas() { if (this.oft('glas', 50)) return; for (let i = 0; i < 5; i++) this.ton(2100 + Math.random() * 2600, 1900, .16 + Math.random() * .14, .055, 'triangle', i * .03); },
  klick() { this.ton(620, 820, .05, .09, 'triangle'); }, gut() { [523, 659, 784, 1047].forEach((f, i) => this.ton(f, f, .26, .14, 'triangle', i * .09)); }, schade() { [392, 330, 262].forEach((f, i) => this.ton(f, f * .97, .28, .13, 'triangle', i * .14)); }, ding() { this.ton(1180, 1180, .12, .1, 'triangle'); this.ton(1570, 1570, .2, .09, 'triangle', .06); }
};
const Zufall = seed => { let a = seed * 2654435761 >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };      // gleiche Zahl, gleiche Strecke

const Buehne = {
  ZEICHEN: { zurueck: '<path d="m15 5-7 7 7 7"/>', pause: '<path d="M9 5v14M15 5v14"/>', ton: '<path d="M4 10v4h4l5 4V6L8 10H4Z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', stumm: '<path d="M4 10v4h4l5 4V6L8 10H4Z"/><path d="m16.5 9.5 5 5m0-5-5 5"/>', neu: '<path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5"/><path d="M4 4v4.5h4.5"/>', schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', stern: '<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8Z"/>' },
  icon(n, cls = '') { return `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${this.ZEICHEN[n]}</svg>`; },
  sterne(n) { return `<span class="sterne" role="img" aria-label="${n} von 3 Sternen">${[1, 2, 3].map(i => this.icon('stern', i <= n ? 'an' : '')).join('')}</span>`; },
  los(o) {
    this.o = o; this.akte = { level: 1, sterne: {}, ton: true, ...o.akte }; try { Object.assign(this.akte, JSON.parse(localStorage.getItem(o.key) || '{}')); } catch (e) { /* ohne Speicher geht es auch */ } Ton.an = this.akte.ton; this.bild = $('bild'); this.c = this.bild.getContext('2d'); this.wo = 'menu'; this.zeit = 1;
    const auf = () => { const d = this.dpr = Math.min(3, window.devicePixelRatio || 1), b = document.documentElement.getBoundingClientRect(); this.w = b.width; this.h = b.height; this.bild.width = Math.ceil(b.width * d); this.bild.height = Math.ceil(b.height * d); this.bild.style.width = this.bild.width / d + 'px'; this.bild.style.height = this.bild.height / d + 'px'; if (o.size) o.size(this.w, this.h); }; auf(); addEventListener('resize', auf);
    const tun = (id, f) => { const b = $(id); if (b) b.addEventListener('click', () => { Ton.wach(); Ton.klick(); f(); }); };
    tun('mStart', () => this.spiel(this.akte.level)); tun('mLevels', () => this.liste()); tun('lZurueck', () => this.menu()); tun('bPause', () => this.pause()); tun('pWeiter', () => this.weiter()); tun('pNeu', () => this.spiel(this.n)); tun('pLevels', () => this.liste()); tun('pMenu', () => this.menu()); tun('eNeu', () => this.spiel(this.n)); tun('eWeiter', () => this.spiel(this.n + 1)); tun('eMenu', () => this.liste()); tun('lMehr', () => { this.seite += 48; this.liste(true); });
    for (const id of ['mTon', 'pTon']) tun(id, () => { Ton.an = this.akte.ton = !Ton.an; Ton.wach(); this.merk(); this.tonBild(); }); this.tonBild(); addEventListener('pointerdown', () => Ton.wach(), true); addEventListener('keydown', e => { Ton.wach(); if (e.key === 'Escape' || e.key === 'p') { if (this.wo === 'spiel') this.pause(); else if (this.wo === 'pause') this.weiter(); else if (this.wo === 'liste') this.menu(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.wo === 'spiel') this.pause(); }); this.menu(); let last = 0; const dreh = t => { requestAnimationFrame(dreh); const d = last ? Math.min(.1, (t - last) / 1000) : 1 / 60; last = t; this.bildlauf(d); }; requestAnimationFrame(dreh);
  },
  bildlauf(d) {                                           // Schritte passen sich dem Bildschirm an: 60, 90, 120 oder 144 Bilder je Sekunde laufen gleich weich
    const o = this.o; if (this.wo !== 'pause') { const l = this.offen = (this.offen || 0) + d; if (l > .0035) { const n = Math.max(1, Math.ceil(l * 55)); for (let i = 0; i < Math.min(n, 4); i++) o.step(l / n * this.zeit, this.wo === 'spiel'); this.offen = 0; } }      // schnellere Bildschirme sammeln erst etwas Zeit an
    const c = this.c; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.imageSmoothingQuality = 'high'; o.paint(c, this.w, this.h, d);
  },
  merk() { try { localStorage.setItem(this.o.key, JSON.stringify(this.akte)); } catch (e) { /* voll oder gesperrt */ } },
  tonBild() { for (const id of ['mTon', 'pTon']) if ($(id)) { $(id).innerHTML = this.icon(Ton.an ? 'ton' : 'stumm'); $(id).setAttribute('aria-label', Ton.an ? 'Ton ausschalten' : 'Ton einschalten'); } },
  zeig(wo) { this.wo = wo; for (const [k, id] of [['menu', 'sMenu'], ['liste', 'sListe'], ['pause', 'sPause'], ['ende', 'sEnde']]) $(id).hidden = k !== wo; for (const e of document.querySelectorAll('.imSpiel')) e.hidden = wo !== 'spiel'; $('ruf').hidden = wo !== 'spiel' && wo !== 'ende'; if (wo !== 'spiel') $('lehrer').hidden = true; else if (this.satz) $('lehrer').hidden = false; if (this.o.wo) this.o.wo(wo); },
  get summe() { return Object.values(this.akte.sterne).reduce((a, b) => a + b, 0); },
  menu() { this.zeig('menu'); $('mStart').textContent = 'Level ' + this.akte.level; if (this.o.menu) this.o.menu(); },
  liste(bleib) {
    this.zeig('liste'); const offen = this.akte.level; if (!bleib) this.seite = Math.ceil((offen + 12) / 24) * 24; const k = $('lKarten'); k.innerHTML = ''; $('lSumme').innerHTML = this.icon('stern', 'an') + ' ' + this.summe;
    for (let i = 1; i <= this.seite; i++) { const b = document.createElement('button'); b.type = 'button'; const auf = i <= offen; b.disabled = !auf; b.innerHTML = auf ? i + this.sterne(this.akte.sterne[i] || 0) : i + this.icon('schloss', 'zu'); b.setAttribute('aria-label', 'Level ' + i + (auf ? '' : ', noch gesperrt')); if (i === offen) b.className = 'jetzt'; b.onclick = () => { Ton.klick(); this.spiel(i); }; k.append(b); } if (!bleib && offen > 12) requestAnimationFrame(() => k.children[offen - 1].scrollIntoView({ block: 'center' }));
  },
  spiel(n) { this.n = n; this.satz = ''; this.zeit = 1; this.zeig('spiel'); this.o.start(n); }, pause() { if (this.wo === 'spiel') this.zeig('pause'); }, weiter() { this.zeig('spiel'); },
  ende(sterne, titel, text) {                             // Level vorbei; ohne Stern geht es nicht weiter
    if (this.wo !== 'spiel') return; const a = this.akte; if (sterne) { a.sterne[this.n] = Math.max(a.sterne[this.n] || 0, sterne); a.level = Math.max(a.level, this.n + 1); this.merk(); Ton.gut(); } else Ton.schade(); this.zeig('ende'); $('eTitel').textContent = titel; $('eText').textContent = text; $('eSterne').innerHTML = this.sterne(sterne); $('eWeiter').hidden = !sterne; $('eNeu').className = sterne ? '' : 'gold';
  },
  sag(text) { this.satz = text; const l = $('lehrer'); l.hidden = !text; if (text) l.textContent = text; },
  ruf(text) { const r = $('ruf'); r.textContent = text; r.classList.remove('los'); void r.offsetWidth; r.classList.add('los'); }
};
if (typeof location === 'object' && location.protocol === 'file:') for (const a of document.querySelectorAll('.mehr a')) a.href += 'index.html';      // ohne Webserver gibt es keine Startseite je Ordner
