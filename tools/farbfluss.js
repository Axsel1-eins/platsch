/* =====================================================================
   BAUKASTEN FÜR FARBFLUSS  –  rechnet die Level vor, das Spiel lädt sie nur
     node tools/farbfluss.js stuecke <Zufallszahl> <Sekunden> <Datei>
     node tools/farbfluss.js level <von> <bis> <Schritt> <Ordner mit Stücken> <Datei>
     node tools/farbfluss.js packen <Ordner mit Leveln>
     node tools/farbfluss.js pruefen <Datei>
     node tools/farbfluss.js fern <von> <bis> <Schritt> <Datei>     prüft gespiegelte und umgefärbte Fassungen, danach noch einmal packen
     node tools/farbfluss.js nachspielen <von> <bis> <Schritt>      nennt die Level, bei denen etwas nicht stimmt
   1. Stücke: Rohre, Rampen und ein Klecks, für sich allein gelöst. Davon
      entstehen Tausende.
   2. Level: mehrere Stücke, die sich nirgends in die Quere kommen, dazu
      Hindernisse. Ein Spieler, der nur probiert, sucht Abkürzungen, und die
      werden versperrt. So oft, wie er danach noch Glück hat, so schwer ist
      das Level. Zum Schluss wird mit echter Flüssigkeit nachgespielt: ohne
      Rampen darf niemand satt werden, mit der Lösung müssen es alle sein.
   3. Packen: alle Level kurz geschrieben nach src/flows.js.
   ===================================================================== */
'use strict';
const fs = require('fs'), path = require('path'), { start } = require('../tests/harness');
const game = start({ width: 375, height: 760 }), { Worlds: W, River, Screens, Touch, Coach, Store } = game.T; game.stop();
const RIVER_W = 360, RIVER_H = 560, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const rng = s => { s >>>= 0; return () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

const Bau = {
  SIZE: W.SIZE, GEAR: W.GEAR, near: W.near, wind: W.wind, tug: W.tug, of: n => W.of(n), push: n => 1 - Math.exp(-Math.max(0, n - 5) / 22),
  /* Der Weg eines Strahls ab Rohr x als Punkte; hits: wo er Rampen traf */
  trace(x0, m, ways, y0 = 33) {
    const out = [], dt = 1 / 120, bars = [...m.walls.map(q => [...q, 6, 0]), ...m.jumps.map(q => [...q, 5, 1]), ...m.pulls.map(q => [q[0], q[1], q[0], q[1], 10, 0]), ...ways.flatMap(w => w.slice(1).map((p, i) => [...w[i], ...p, 4.6, 2]))]; let x = x0, y = y0, vx = 0, vy = 290, on = null, gone = 0; const pull = [0, 0]; for (const b of bars) { const e = b[4] + 5; b.push(Math.min(b[0], b[2]) - e, Math.max(b[0], b[2]) + e, Math.min(b[1], b[3]) - e, Math.max(b[1], b[3]) + e); }
    for (let i = 0; i < 700 && y < RIVER_H - 6 && x > 4 && x < RIVER_W - 4; i++) {
      for (const f of m.fans) vx += this.wind(f, x, y) * dt;
      for (const g of m.pulls) if (this.tug(g, x, y, pull)) { vx += pull[0] * dt; vy += pull[1] * dt; }
      if (m.soaks.some(q => this.near(x, y, ...q) < 13)) break;                                                    // aufgesaugt
      vy += 900 * dt; const v = Math.hypot(vx, vy); if (v > 470) { vx *= 470 / v; vy *= 470 / v; } x += vx * dt; y += vy * dt;
      for (const b of bars) {
        if (x < b[6] || x > b[7] || y < b[8] || y > b[9]) continue; const ux = b[2] - b[0], uy = b[3] - b[1], t = clamp(((x - b[0]) * ux + (y - b[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1), dx = x - b[0] - ux * t, dy = y - b[1] - uy * t, d = Math.hypot(dx, dy) || 1, g = d - b[4] - 4; if (g >= 0) continue;
        const nx = dx / d, ny = dy / d, vn = vx * nx + vy * ny; x -= nx * g; y -= ny * g; if (vn >= 0) continue;
        if (b[5] === 1) { const k = Math.max(230, -vn * .86); vx += nx * (k - vn); vy += ny * (k - vn); on = b; continue; }
        vx -= nx * vn; vy -= ny * vn;
        if (on !== b) { on = b; const l = Math.hypot(vx, vy), s = Math.abs(uy / (ux || 1)), e = l > 1 ? 1 + -vn * .22 * Math.max(0, .65 - s) / l : 1; vx *= e; vy *= e; }      // flache Rampen lenken auch den Aufprall um
      }
      for (const g of m.gates) if (!gone && Math.hypot(x - g[0], y - g[1]) < 17) { out.push([x, y, 1]); x += g[2] - g[0]; y += g[3] - g[1]; gone = 1; out.push([x, y, 1]); on = null; }
      out.push([x, y, 0, vx, vy]);
    }
    return out;
  },
  land(path, top) { for (let i = 1; i < path.length; i++) if (!path[i][2] && path[i - 1][1] < top && path[i][1] >= top) return { x: path[i][0], i, vx: path[i][3] }; return null; },

  /* Grobes Raster des Platzes, den eine Lösung braucht: own ist ihr Weg, halo dazu ein Rand. So sind die meisten Paare mit einem Blick verworfen */
  shade(c) {
    const G = 12, W = 31, H = 44, own = c.own = new Int32Array(44), halo = c.halo = new Int32Array(44), put = (m, x, y, r) => { for (let j = Math.max(0, Math.ceil((y - r) / G - .5)); j <= Math.min(H - 1, (y + r) / G - .5); j++) for (let i = Math.max(0, Math.ceil((x - r) / G - .5)); i <= Math.min(W - 1, (x + r) / G - .5); i++) m[j] |= 1 << i; };
    for (const p of c.paths) for (let i = 0; i < p.length; i++) { put(own, p[i][0], p[i][1], 6); put(halo, p[i][0], p[i][1], 19); } for (const v of c.ways) for (let i = 0; i <= 10; i++) put(halo, lerp(v[0][0], v[1][0], i / 10), lerp(v[0][1], v[1][1], i / 10), 16); put(halo, c.x, c.top + 6, 30);
  },
  /* Kommen sich zwei Kleckse mit Strahlen, Rampen oder Besonderheiten nicht zu nahe? */
  apart(a, b) {
    if (Math.abs(a.x - b.x) < 66) return false; for (let j = 0; j < 44; j++) if (a.own[j] & b.halo[j] || b.own[j] & a.halo[j]) return false;
    const one = (a, b) => {
      for (const p of a.paths) for (let i = 0; i < p.length; i++) {
        const x = p[i][0], y = p[i][1]; if (Math.abs(x - b.x) < 42 && y > b.top - 26) return false; for (const v of b.ways) if (this.near(x, y, ...v[0], ...v[1]) < 22) return false;
        for (const f of b.gear.fans) if (this.wind(f, x, y) || this.near(x, y, f[0], f[1] - 26, f[0], f[1] + 26) < 24) return false; for (const q of b.gear.pulls) if (Math.hypot(q[0] - x, q[1] - y) < q[2]) return false; for (const q of b.gear.jumps) if (this.near(x, y, ...q) < 24) return false; for (const q of b.gear.gates) if (Math.hypot(q[0] - x, q[1] - y) < 30 || Math.hypot(q[2] - x, q[3] - y) < 30) return false;
      }
      return !a.ways.some(v => v.some(p => Math.abs(p[0] - b.x) < 44 && p[1] > b.top - 24) || b.ways.some(z => this.cross(v[0], v[1], [...z[0], ...z[1]]) < 16));
    };
    if (!one(a, b) || !one(b, a)) return false;
    for (const p of a.paths) for (const q of b.paths) for (let i = 0; i < p.length; i++) for (let j = 0; j < q.length; j += 2) if (Math.abs(q[j][0] - p[i][0]) < 26 && Math.abs(q[j][1] - p[i][1]) < 26) return false;
    return true;
  },
  /* Wer trinkt aus welchen Rohren? */
  teams(m) { let i = 0; return m.drinks.map(d => ({ x: d[0], top: d[1], xs: m.pipes.slice(i, i += d[2].length).map(p => p[0]).sort((a, b) => a - b) })); },
  /* Ein Spieler, der nur probiert: ein, zwei Rampen ungefähr in die richtige Richtung. all: eine lange Rampe für alle Rohre zusammen. Gibt zurück, wie oft es klappt, und den ersten Treffer */
  guess(m, g, xs, R, tries, stop) {
    const span = (a, b) => a + R() * (b - a), all = xs.length > 1, base = this.trace(xs[0], m, []); let hits = 0, first = null;
    for (let t = 0; t < tries && !(stop && first); t++) {
      const ways = []; let path = base, n = R() < .4 ? 2 : 1, ok = true;
      for (let k = 0; k < n && ok; k++) {
        let v; if (all && !k) { const lo = xs[0], hi = xs[xs.length - 1], d = (g.x > (lo + hi) / 2) === (R() < .8) ? 1 : -1, y = span(80, 330), s = span(.25, .8), a = d > 0 ? lo - 30 : hi + 30, b = (d > 0 ? hi : lo) + d * span(15, 130); v = [[a, y], [b, y + Math.abs(b - a) * s]]; }
        else { const c = path.filter(p => !p[2] && p[1] > 70 && p[1] < 410); if (!c.length) { ok = false; break; } const p = c[R() * c.length | 0], d = (g.x > p[0]) === (R() < .82) ? 1 : -1, s = span(.25, 1.1), l = span(25, 130), u = span(22, 40); v = [[p[0] - d * u, p[1] - u * s + 6], [p[0] + d * l, p[1] + l * s + 6]]; }
        ok = !(v.some(p => p[0] < 2 || p[0] > 358 || p[1] < 40 || p[1] > g.top + 10) || m.fogs.some(q => this.near(q[0], q[1], ...v[0], ...v[1]) < q[2]) || m.drinks.some(q => v.some(p => Math.abs(p[0] - q[0]) < 24 && p[1] > q[1] - 4)));
        if (ok) { ways.push(v); path = this.trace(xs[0], m, ways); }
      }
      if (!ok) continue; const paths = all ? xs.map(x => this.trace(x, m, ways)) : [path]; if (!paths.every(p => { const e = this.land(p, g.top); return e && Math.abs(e.x - g.x) < 17 && Math.abs(e.vx) < 380; })) continue;
      hits++; first = first || { ways, paths };
    }
    return { hits, first };
  },
  /* Wie schwer ist ein Level wirklich? In Bit: Jedes Bit mehr halbiert die Chance, dass bloßes Probieren gelingt */
  hard(m, tries = 300, seed = 5) {
    const R = rng(seed), bit = h => h ? Math.log2(tries / h) : Math.log2(tries) + 1.5; let sum = 0;
    for (const g of this.teams(m)) { const each = g.xs.reduce((a, x) => a + bit(this.guess(m, g, [x], R, tries).hits), 0); sum += g.xs.length > 1 ? Math.min(each, bit(this.guess(m, g, g.xs, R, tries).hits)) : each; } return sum;
  },
  /* Sucht Abkürzungen wie dieser Spieler und versperrt sie mit Balken, Nebel oder Schwämmen. Die Lösung bleibt frei */
  guard(m, n, R) {
    const span = (a, b) => a + R() * (b - a), T = this.teams(m), w = this.of(n), most = (n - 1) % this.SIZE === 0 && w < 8 ? 2 : Math.min(10, Math.round(this.push(n) * 8 + n / 250)), ways = m.way.map(v => [...v[0], ...v[1]]), solid = [...m.jumps, ...m.pulls.map(p => [p[0], p[1], p[0], p[1]]), ...m.fans.map(f => [f[0], f[1] - 26, f[0], f[1] + 26])], far = p => { let d = 1e9; for (const f of m.flow) for (let i = 0; i < f.length; i += 2) d = Math.min(d, Math.hypot(f[i][0] - p[0], f[i][1] - p[1])); return d; };
    let put = 0, dry = 0;
    for (let t = 0; put < most && dry < T.length * 2 && t < 30; t++) {
      const g = T[t % T.length], q = this.guess(m, g, g.xs.length > 1 && R() < .5 ? g.xs : [g.xs[R() * g.xs.length | 0]], R, 60, true).first; if (!q) { dry++; continue; }
      const spots = q.paths.flat().filter(p => !p[2] && p[1] > 96 && p[1] < g.top - 36 && far(p) > 34); let done = false;
      for (let k = 0; k < 24 && !done; k++) {
        if (w > 4 && m.fogs.length < 3 && R() < .3) {     // Nebel genau dorthin, wo die Abkürzung gemalt würde
          const v = q.ways[R() * q.ways.length | 0], e = R(), rad = Math.round(span(26, 46)), x = Math.round(lerp(v[0][0], v[1][0], e)), y = Math.round(lerp(v[0][1], v[1][1], e));
          if (x < rad + 4 || x > RIVER_W - rad - 4 || y < rad + 44 || ways.some(o => this.near(x, y, ...o) < rad + 12) || m.fogs.some(o => Math.hypot(o[0] - x, o[1] - y) < o[2] + rad - 12) || m.drinks.some(d => Math.hypot(d[0] - x, d[1] + 30 - y) < rad + 46)) continue; m.fogs.push([x, y, rad]); done = true; continue;
        }
        if (!spots.length) continue; const wet = w > 6 && m.soaks.length < 3 && R() < .35, p = spots[R() * spots.length | 0], a = [0, 0, 1.57, .6, -.6][R() * 5 | 0], l = span(12, wet ? 26 : 34), z = [p[0] - Math.cos(a) * l, p[1] - Math.sin(a) * l, p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l].map(Math.round), gap = wet ? 32 : 26;
        if (Math.min(z[0], z[2]) < 10 || Math.max(z[0], z[2]) > 350 || Math.min(z[1], z[3]) < 92 || Math.max(z[1], z[3]) > 520 || [...ways, ...solid, ...m.walls, ...m.soaks].some(v => this.cross(v.slice(0, 2), v.slice(2, 4), z) < 24) || m.flow.some(f => f.some(o => this.near(o[0], o[1], ...z) < gap))) continue;
        if (m.drinks.some(d => this.cross([d[0], d[1] - 8], [d[0], d[1] + 74], z) < 46) || m.gates.some(o => this.near(o[0], o[1], ...z) < 36 || this.near(o[2], o[3], ...z) < 36)) continue; (wet ? m.soaks : m.walls).push(z); done = true;
      }
      if (done) put++;
    }
  },
  /* Legt die Lösung für einen Klecks, Stück für Stück an den gerechneten Weg: erst vereinen, dann die Besonderheit in den Strahl, dann Rampen bis zum Klecks */
  group(g, m, groups, R) {
    const pick = a => a[R() * a.length | 0], span = (a, b) => a + R() * (b - a), k = g.xs.length, lo = Math.min(...g.xs), hi = Math.max(...g.xs), mid = (lo + hi) / 2, mine = g.gifts, high = mine.length ? [105, 150] : [140, 250], add = { fans: [], jumps: [], gates: [], pulls: [] }, M = { ...m }, done = groups.filter(o => o.done), later = groups.filter(o => !o.done && o !== g).flatMap(o => o.xs), LOW = 236;      // later: Rohre, die noch keinen Weg haben. Bis LOW bleibt ihre Spalte frei
    const blend = () => { for (const z of Object.keys(add)) M[z] = [...m[z], ...add[z]]; }; g.ways = []; g.fun = 0; g.start = null;
    const clash = (paths, ways) => done.some(o => {          // die Strahlen und Rampen zweier Gruppen kommen sich nie zu nahe
      for (const p of paths) for (let i = 0; i < p.length; i += 2) { const x = p[i][0], y = p[i][1]; if (Math.abs(x - o.x) < 42 && y > o.top - 26) return true; for (const v of o.ways) if (this.near(x, y, ...v[0], ...v[1]) < 22) return true; for (const q of o.paths) for (let j = 0; j < q.length; j += 3) if (Math.abs(q[j][0] - x) < 26 && Math.abs(q[j][1] - y) < 26) return true; }
      for (const v of ways) { if (v.some(p => Math.abs(p[0] - o.x) < 44 && p[1] > o.top - 24)) return true; for (const p of o.paths) for (let i = 0; i < p.length; i += 2) if (this.near(p[i][0], p[i][1], ...v[0], ...v[1]) < 22) return true; }
      return false;
    });
    const open = v => !v.some(p => p[0] < 8 || p[0] > 352 || p[1] < 60 || p[1] > 444) && !done.some(o => o.ways.some(z => this.cross(v[0], v[1], [...z[0], ...z[1]]) < 16) || o.paths.some(p => p.some((q, i) => i % 3 === 0 && this.near(q[0], q[1], ...v[0], ...v[1]) < 24)) || v.some(p => Math.abs(p[0] - o.x) < 44 && p[1] > o.top - 24)) && !later.some(x => this.cross(v[0], v[1], [x, 40, x, LOW]) < 20);      // Platz für diese Rampe?
    const old = done.flatMap(o => o.ways), run = ways => g.start ? [this.trace(g.start[0], M, ways, g.start[1])] : g.xs.map(x => this.trace(x, M, ways));
    if (k === 2 && hi - lo < 130 && R() < .5) {           // Trichter: beide laufen aufeinander zu und fallen gemeinsam weiter
      const y = span(...high), s = span(.5, .85), end = y + (mid - 14 - lo) * s; g.ways.push([[lo - 30, y - 30 * s], [mid - 14, end]], [[hi + 30, y - 30 * s], [mid + 14, end]]); g.fun = end; g.start = [mid, end + 10]; if (!g.ways.every(open)) return false;
    }
    const side = x => { const to = g.goal === null ? R() * RIVER_W : g.goal + span(-70, 70); return x < 60 ? 1 : x > 300 ? -1 : to > x ? 1 : -1; };      // ungefähr dorthin, wo der Klecks stehen soll
    const miss = ways => {                                // wie weit daneben? 0 heißt: alle landen beieinander, am richtigen Platz, und niemandem im Weg
      const t = run([...old, ...ways]), e = t.map(p => this.land(p, 440)); if (e.some(q => !q)) return 1e4;
      const xs = e.map(q => q.x), at = xs.reduce((a, b) => a + b, 0) / xs.length; let bad = Math.max(0, Math.max(...xs) - Math.min(...xs) - 12) * 4 + Math.max(0, 54 - at) * 2 + Math.max(0, at - 306) * 2; for (const q of e) bad += Math.max(0, Math.abs(q.vx) - 300) * .3;
      if (g.goal !== null) bad += Math.max(0, Math.abs(at - g.goal) - (g.wide || 16)); if (g.far) bad += Math.max(0, 78 - Math.abs(at - mid)); for (const o of done) bad += Math.max(0, 68 - Math.abs(o.x - at)) * 1.5;
      if (bad < 45 && (t.some((p, i) => p.some((z, j) => j < e[i].i && z[1] < LOW && !z[2] && later.some(x => Math.abs(z[0] - x) < 28))) || clash(t.map((p, i) => p.slice(0, e[i].i)), ways))) bad += 45;
      return bad;
    };
    const climb = (dice, turn, make, first) => {          // erst würfeln, dann die beste Rampe so lange verschieben, bis sie trifft
      let best = null, m = 1e5; for (let z = 0; z < 34 && m > 0; z++) { const c = z < first || !best ? dice() : turn(best), v = make(c); if (!open(v)) continue; const q = miss([...g.ways, v]); if (q <= m) { m = q; best = c; } }
      return best && { v: make(best), hit: m <= 0 };
    };
    const good = ways => miss(ways) <= 0;
    if (k > 1 && !g.fun) {                                // eine Rampe unter allen Rohren
      const lip = g.slim ? 24 : 32, make = c => { const a = c.d > 0 ? lo - lip : hi + lip, b = (c.d > 0 ? hi : lo) + c.d * c.e; return [[a, c.y], [b, c.y + Math.abs(b - a) * c.s]].map(p => p.map(Math.round)); }, dice = () => ({ d: side(mid), s: span(.34, .62), y: span(...high), e: g.slim ? span(24, 50) : span(36, 80) });
      if (mine.length || g.steps || g.slim) { let v = null; for (let z = 0; z < 12 && !v; z++) { const c = make(dice()); if (open(c)) v = c; } if (!v) return false; g.ways.push(v); }
      else { const c = climb(dice, c => ({ d: c.d, s: clamp(c.s + span(-.1, .1), .3, .75), y: clamp(c.y + span(-26, 26), high[0], high[1] + 30), e: clamp(c.e + span(-20, 20), 26, 100) }), make, 10); if (!c) return false; g.ways.push(c.v); }
    }
    let since = 0;
    for (const q of mine) {
      const path = run(g.ways)[0], from = g.ways.length ? Math.max(...g.ways.flat().map(p => p[1])) + 26 : 130, spots = path.filter((p, i) => i > since && !p[2] && p[1] > from && p[1] < 340 && (p[4] || 0) > 150 && p[0] > (k > 1 ? 56 : 44) && p[0] < (k > 1 ? 304 : 316)); if (!spots.length) return false;
      const p = pick(spots), x = p[0], y = p[1]; since = path.indexOf(p) + 6;
      if (q === 'fan') { const d = x < 130 ? 1 : x > 230 ? -1 : pick([1, -1]), at = x - d * span(34, 58); if (at < 14 || at > 346) return false; add.fans.push([Math.round(at), Math.round(y + 12), d, Math.round(span(110, 170))]); since += 12; }
      if (q === 'jump') { const d = x < 130 ? 1 : x > 230 ? -1 : pick([1, -1]), t = span(.3, .62), c = k > 1 ? 38 : 28; add.jumps.push([x - c * Math.cos(t), y + 9 - d * c * Math.sin(t), x + c * Math.cos(t), y + 9 + d * c * Math.sin(t)].map(Math.round)); }
      if (q === 'gate') { let t = 0, ox, oy; do { ox = Math.round(span(40, 320)); oy = Math.round(span(84, 250)); } while (++t < 40 && (Math.hypot(ox - x, oy - y) < 90 || m.pipes.some(z => Math.abs(z[0] - ox) < 32))); if (t >= 40) return false; add.gates.push([Math.round(x), Math.round(y), ox, oy]); }
      if (q === 'pull') { const d = x < 120 ? 1 : x > 240 ? -1 : pick([1, -1]), at = Math.round(x + d * span(46, 76)); if (at < 24 || at > 336) return false; add.pulls.push([at, Math.round(y + span(8, 44)), Math.round(span(86, 108))]); since += 16; }
      blend();
    }
    const from = k > 1 ? 1 : 0, slim = g.slim, u = slim ? (k > 1 ? 32 : 22) : k > 1 ? 46 : 30; let rest = from ? g.steps : 1 + g.steps; if (!g.steps && R() < .3) rest++; if (from && !rest && !good(g.ways)) rest = 1;
    for (let t = from; rest > 0; t++, rest--) {           // die ersten Rampen lenken nur um, die letzte trifft genau
      const end = rest === 1, path = run(g.ways)[0], low = t && !mine.length || t > from ? g.ways[g.ways.length - 1][1][1] + 40 : 120, spots = path.filter((p, i) => i > since && !p[2] && p[1] > low && p[1] > (slim && end ? 230 : 0) && p[1] < (end ? slim ? 408 : 380 : 236) && (p[4] || 0) > 120 && p[0] > 34 && p[0] < 326), top = spots.length - 1; if (top < 0) return false;
      const make = c => { const p = spots[c.i]; return [[p[0] - c.d * u, p[1] - u * c.s + 8], [p[0] + c.d * c.l, p[1] + c.l * c.s + 8]].map(p => p.map(Math.round)); }, dice = () => { const i = R() * spots.length | 0, p = spots[i]; return { i, d: Math.abs(p[3]) > 90 && R() < .6 ? -Math.sign(p[3]) : side(p[0]), s: span(.34, .95), l: slim ? span(18, end ? 66 : 50) : span(34, end ? 120 : 84) }; };
      if (!end) { let v = null; for (let z = 0; z < 14 && !v; z++) { const c = make(dice()); if (open(c) && miss([...g.ways, c]) < 9e3) v = c; } if (!v) return false; g.ways.push(v); since = 0; continue; }
      const c = climb(dice, c => ({ i: clamp(c.i + Math.round(span(-9, 9)), 0, top), d: R() < .08 ? -c.d : c.d, s: clamp(c.s + span(-.16, .16), .32, 1.1), l: clamp(c.l + span(-26, 26), slim ? 16 : 26, slim ? 76 : 130) }), make, 12);
      if (!c || !c.hit) return false; since = 0; g.ways.push(c.v);
    }
    for (const v of g.ways) for (const p of v) { p[0] = Math.round(p[0]); p[1] = Math.round(p[1]); if (p[0] < 8 || p[0] > 352 || p[1] < 60 || p[1] > 444) return false; }
    // Wo landen sie? Dort steht der Klecks
    const low = Math.max(...g.ways.flat().map(p => p[1])), top = Math.round(Math.max(low + 34, span(396, 474))), ways = [...old, ...g.ways]; if (top > 478) return false;
    const own = run(ways), e = own.map(p => this.land(p, top)); if (e.some(q => !q || Math.abs(q.vx) > 330)) return false; const xs = e.map(q => q.x); if (Math.max(...xs) - Math.min(...xs) > 14) return false; g.x = Math.round(xs.reduce((a, b) => a + b) / xs.length); g.top = top;
    g.paths = g.start ? [...g.xs.map(x => { const p = this.trace(x, M, ways), i = p.findIndex(q => q[1] > g.fun - 6); return i < 0 || Math.abs(p[i][0] - g.start[0]) > 34 ? null : p.slice(0, i); }), ...own] : own;
    if (g.paths.some(p => !p) || g.x < 50 || g.x > 310 || g.far && Math.abs(g.x - mid) < 70) return false;
    const free = g.xs.map(x => this.land(this.trace(x, M, []), top)); if (free.every(q => q && Math.abs(q.x - g.x) < 30)) return false;      // ohne Rampen darf nichts von allein gelingen
    for (const o of done) {
      if (Math.abs(o.x - g.x) < 62) return false;
      if (mine.length) for (const p of o.start ? [this.trace(o.start[0], M, ways, o.start[1])] : o.xs.map(x => this.trace(x, M, ways))) { const q = this.land(p, o.top); if (!q || Math.abs(q.x - o.x) > 9) return false; }
      if (g.paths.some(p => p.some((q, i) => i % 2 === 0 && Math.abs(q[0] - o.x) < 42 && q[1] > o.top - 26)) || o.paths.some(p => p.some((q, i) => i % 2 === 0 && Math.abs(q[0] - g.x) < 42 && q[1] > top - 26)) || o.ways.some(v => v.some(p => Math.abs(p[0] - g.x) < 44 && p[1] > top - 24))) return false;
    }
    if (clash(g.paths, g.ways)) return false;
    for (const z of Object.keys(add)) m[z].push(...add[z]); g.done = true; return true;
  },
  cross(a, b, q) {                                        // kleinster Abstand zweier Strecken
    let d = 1e9; for (let i = 0; i <= 8; i++) { const t = i / 8; d = Math.min(d, this.near(lerp(a[0], b[0], t), lerp(a[1], b[1], t), q[0], q[1], q[2], q[3]), this.near(lerp(q[0], q[2], t), lerp(q[1], q[3], t), ...a, ...b)); } return d;
  },

  /* ---- Stücke ---- */
  piece(R) {
    const span = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0], thin = R() < .2, k = R() < .45 ? 1 : thin || R() < .7 ? 2 : 3, slim = thin || R() < .9, inner = slim ? span(41, 50) : span(44, 60), far = !thin && R() < (slim ? .12 : .5), goal = span(54, 306), mid = goal + pick([1, -1]) * (far ? span(80, 150) : span(thin ? 28 : slim ? 20 : 32, thin ? 56 : slim ? 74 : 100)), half = inner * (k - 1) / 2; if (mid - half < 30 || mid + half > 330) return null;
    const kinds = ['fan', 'jump', 'gate', 'pull'], gifts = R() < .4 ? [] : R() < .85 ? [pick(kinds)] : [pick(kinds), pick(kinds)], g = { mix: Array(k).fill('gelb'), xs: Array.from({ length: k }, (_, j) => Math.round(mid - half + inner * j)), gifts, steps: R() < .4 ? 1 : 0, far, slim, done: false, goal, wide: 40 }, m = { pipes: g.xs.map(x => [x, 'gelb']), drinks: [], way: [] };
    for (const q of this.GEAR) m[q] = []; if (!this.group(g, m, [g], R)) return null;
    // Besonderheiten dürfen nichts verdecken, und jede muss dem Strahl begegnen
    const all = g.paths, solid = this.solid(m), touch = (x, y, r) => all.some(p => p.some(q => Math.hypot(q[0] - x, q[1] - y) < r));
    if (m.fans.some(f => all.some(p => p.some(q => this.near(q[0], q[1], f[0], f[1] - 26, f[0], f[1] + 26) < 22)) || !all.some(p => p.some(q => this.wind(f, q[0], q[1]))))) return null;
    if (m.jumps.some(j => !all.some(p => p.some(q => this.near(q[0], q[1], ...j) < 12))) || m.pulls.some(p => touch(p[0], p[1], 24) || !touch(p[0], p[1], p[2] * .8)) || m.gates.some(q => !touch(q[0], q[1], 17))) return null;
    if (!this.clear(m, solid, g.ways, [[g.x, g.top]])) return null;
    const X = [...all.flat(), ...g.ways.flat()].map(p => p[0]), wide = Math.round(Math.max(...X) - Math.min(...X)); if (slim && wide > (thin ? 76 : 100) + 45 * k) return null;      // schmale Stücke, damit drei und vier nebeneinander passen
    const c = { wide, xs: g.xs, x: g.x, top: g.top, ways: g.ways, gear: Object.fromEntries(this.GEAR.map(q => [q, m[q]])), paths: g.paths.map(p => p.filter((q, i) => i % 2 === 0 || q[2]).map(q => q.slice(0, 3).map(Math.round))), start: g.start, gifts: gifts.slice().sort().join('+') };
    return c;
  },
  solid(m) { return [...m.jumps, ...m.pulls.map(p => [p[0], p[1], p[0], p[1]]), ...m.fans.map(f => [f[0], f[1] - 26, f[0], f[1] + 26])]; },
  clear(m, solid, ways, drinks) {                         // stehen sich Besonderheiten, Rampen und Kleckse im Weg?
    for (const s of solid) for (const d of drinks) if (Math.abs((s[0] + s[2]) / 2 - d[0]) < 66 && Math.max(s[1], s[3]) > d[1] - 30) return false;
    for (let i = 0; i < solid.length; i++) { for (let j = 0; j < i; j++) if (this.cross(solid[i].slice(0, 2), solid[i].slice(2), solid[j]) < 34) return false; for (const g of m.gates) if (this.near(g[0], g[1], ...solid[i]) < 34 || this.near(g[2], g[3], ...solid[i]) < 34) return false; }
    for (const v of ways) { for (const s of solid) if (this.cross(v[0], v[1], s) < 16) return false; for (const g of m.gates) if (this.near(g[0], g[1], ...v[0], ...v[1]) < 32 || this.near(g[2], g[3], ...v[0], ...v[1]) < 26) return false; for (const d of drinks) if (v.some(p => Math.abs(p[0] - d[0]) < 34 && p[1] > d[1] - 18)) return false; }
    return true;
  },

  /* ---- Rezept: was in ein Level hineinkommt ---- */
  recipe(n, R) {
    const w = this.of(n), i = (n - 1) % this.SIZE, d = this.push(n), all = W.realm(w).gifts, first = i === 0 && w < 8, solid = ['fan', 'jump', 'gate', 'pull'], known = ['fan', 'jump', 'gate', 'white', 'fog', 'pull', 'soak'].slice(0, w), own = all.filter(q => solid.includes(q)), old = known.filter(q => solid.includes(q)), pick = a => a[R() * a.length | 0];
    let many = n < 4 ? 2 : R() < clamp(.6 + n / 25, .6, .97) ? 3 : 2; if (first) many = 2;
    const sizes = Array(many).fill(1), most = Math.min(6, Math.max(many + 1, 2 + Math.round(4 * d))); for (let t = 0, more = Math.round(lerp(R() * .6, 1, d * R() ** .5) * (most - many)); t < more; t++) { const j = R() * many | 0; if (sizes[j] < (n > 25 && many < 3 ? 3 : 2)) sizes[j]++; }
    const gifts = []; if (own.length) for (const g of own) if (first || R() < .85) gifts.push(g); if (old.length && !first) for (let t = 0; t < 2; t++) if (R() < .2 + .4 * d) gifts.push(pick(old));
    return { sizes, gifts: gifts.slice(0, many + 1), white: all.includes('white') || known.includes('white') && R() < .25, fogs: all.includes('fog') ? 1 + (R() < .5) : known.includes('fog') && R() < .3 ? 1 : 0, soaks: all.includes('soak') ? 1 + (R() < .5) : known.includes('soak') && R() < .3 ? 1 : 0, walls: first ? 0 : Math.round(R() * 2) };
  },
  mixes(sizes, white, R) {
    const pick = a => a[R() * a.length | 0], tints = white ? ['gelb', 'blau', 'rot', 'weiß', 'weiß'] : ['gelb', 'blau', 'rot'], seen = new Set(), out = [];
    for (const k of sizes) { let mix = null; for (let t = 0; t < 60 && !mix; t++) { const a = pick(tints), b = pick(tints), z = k === 1 ? [a] : k === 2 ? [a, b] : [a, a, b], key = z.slice().sort().join('+'); if (!(k > 1 && a === b || k === 3 && (a === 'weiß' || b === 'weiß') || k === 1 && a === 'weiß' || seen.has(key))) { mix = z; seen.add(key); } } if (!mix) return null; for (let i = mix.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [mix[i], mix[j]] = [mix[j], mix[i]]; } out.push(mix); }
    return out;
  },
  far(a, b) { return a.xs.every(x => b.xs.every(y => Math.abs(x - y) > 39)) && this.apart(a, b); },
  /* Ein Level aus Stücken, die zusammenpassen */
  make(n, R, lib) {
    const q = this.recipe(n, R), N = q.sizes.length, pick = a => a[R() * a.length | 0], span = (a, b) => a + R() * (b - a), jobs = q.sizes.map(k => ({ k, gifts: [] })); for (const g of q.gifts) { const j = pick(jobs); if (j.gifts.length < (N < 3 ? 2 : 1)) j.gifts.push(g); }
    let groups = null; for (let t = 0; t < [0, 30, 60, 90][N] && !groups; t++) {      // von links nach rechts: Jeder Klecks bekommt ungefähr seinen Streifen, der schwierigste sucht zuerst
      for (let i = N - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; } const got = [], room = 252 / N, turn = jobs.map((j, i) => ({ ...j, at: N < 3 ? 0 : 54 + room * (i + .5) + span(-18, 18) })).sort((a, b) => b.gifts.length - a.gifts.length || b.k - a.k);
      for (const j of turn) {
        const all = lib[j.k + ':' + j.gifts.slice().sort().join('+')] || { l: [], at: [] }, b = clamp(Math.floor((j.at - 40) / 20), 0, 15), l = j.at ? all.at[b] || [] : all.l, from = R() * l.length | 0; let c = null; for (let z = 0, tested = 0; z < l.length && tested < 40; z++) { const o = l[(from + z) % l.length]; if (N > 2 && o.wide > (N > 3 ? 90 + 45 * j.k : 235) || got.some(b => Math.abs(b.x - o.x) < 66 || this.hits(b, o))) continue; tested++; if (got.every(b => this.far(b, o))) { c = o; break; } } if (!c) break; got.push(c);
      }
      if (got.length === N) groups = got;
    }
    if (!groups) return null; const colors = this.mixes(groups.map(g => g.xs.length), q.white, R); if (!colors) return null; const order = groups.map((g, i) => i).sort((a, b) => groups[a].x - groups[b].x);
    const m = { pipes: [], drinks: [], way: [] }; for (const k of this.GEAR) m[k] = []; for (const i of order) { const g = groups[i]; g.xs.forEach((x, j) => m.pipes.push([x, colors[i][j]])); m.drinks.push([g.x, g.top, colors[i]]); m.way.push(...g.ways); for (const k of this.GEAR) m[k].push(...g.gear[k]); }
    const solid = this.solid(m), all = groups.flatMap(g => g.paths), ways = m.way.map(v => [...v[0], ...v[1]]); if (!this.clear(m, solid, m.way, m.drinks)) return null;
    // Hindernisse: möglichst auf dem geraden Weg vom Rohr zum Klecks, nie auf dem der Lösung
    const bar = (list, gap, long) => {
      let best = null, far = 1e9;
      for (let t = 0; t < 34; t++) {
        const g = pick(groups), k = span(.3, .84), x = lerp(pick(g.xs), g.x, k) + span(-50, 50), y = lerp(60, g.top, k), a = pick([0, 0, 1.57, 1.57, .6, -.6]), l = span(18, long), z = [x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l].map(Math.round), e = Math.abs(x - lerp(g.xs[0], g.x, k)); if (e >= far) continue;
        if (Math.min(z[0], z[2]) < 10 || Math.max(z[0], z[2]) > 350 || Math.min(z[1], z[3]) < 92 || Math.max(z[1], z[3]) > 520) continue;
        if ([...ways, ...solid, ...m.walls, ...m.soaks].some(v => this.cross(v.slice(0, 2), v.slice(2, 4), z) < 24) || all.some(p => p.some(o => this.near(o[0], o[1], ...z) < gap))) continue;
        if (m.drinks.some(d => this.cross([d[0], d[1] - 8], [d[0], d[1] + 74], z) < 46) || m.gates.some(o => this.near(o[0], o[1], ...z) < 36 || this.near(o[2], o[3], ...z) < 36)) continue; far = e; best = z;
      }
      if (best) list.push(best);
    };
    for (let i = 0; i < q.soaks; i++) bar(m.soaks, 32, 34); for (let i = 0; i < q.walls; i++) bar(m.walls, 26, 46);
    for (let i = 0; i < q.fogs; i++) {                    // Nebel hängt dicht neben der Lösung, dort, wo man gern malen würde
      let best = null, far = 1e9;
      for (let t = 0; t < 40; t++) {
        const g = pick(groups), k = span(.25, .8), rad = Math.round(span(30, 50)), x = Math.round(clamp(lerp(pick(g.xs), g.x, k) + span(-70, 70), rad + 4, RIVER_W - rad - 4)), y = Math.round(lerp(70, g.top - 20, k)), e = Math.min(...ways.map(v => this.near(x, y, ...v))) - rad;
        if (e < 12 || e >= far || y < rad + 44 || m.fogs.some(o => Math.hypot(o[0] - x, o[1] - y) < o[2] + rad - 12) || m.drinks.some(d => Math.hypot(d[0] - x, d[1] + 30 - y) < rad + 46)) continue; far = e; best = [x, y, rad];
      }
      if (best) m.fogs.push(best);
    }
    if (W.realm(this.of(n)).gifts.includes('fog') && !m.fogs.length || W.realm(this.of(n)).gifts.includes('soak') && !m.soaks.length) return null;
    m.flow = all; this.guard(m, n, R); delete m.flow;
    // Weder ohne Rampen noch durch Zufall an einem Balken darf etwas von allein gelingen, und mit allem im Feld muss die Lösung noch stimmen
    for (const g of groups) { if (g.xs.every(x => [-4, 0, 4].some(d => { const e = this.land(this.trace(x + d, m, []), g.top + 8); return e && Math.abs(e.x - g.x) < 34; }))) return null; for (const p of g.start ? [this.trace(g.start[0], m, m.way, g.start[1])] : g.xs.map(x => this.trace(x, m, m.way))) { const e = this.land(p, g.top); if (!e || Math.abs(e.x - g.x) > 11) return null; } }
    return m;
  },
  hits(a, b) { for (let j = 0; j < 44; j++) if (a.own[j] & b.halo[j] || b.own[j] & a.halo[j]) return true; return false; },
  /* So schwer soll ein Level sein. In jeder Welt geht es leicht los, das zehnte ist die Prüfung */
  aim(n) { const i = (n - 1) % this.SIZE; return 19 + 9 * (1 - Math.exp(-(n - 3) / 32)) + .9 * Math.log2(1 + n / 60) + i * .2 + (i === 9 ? .8 : 0) - (i === 0 && this.of(n) < 8 ? 3 : 0); },

  /* Haben Oktopus und Wunschblasen Platz? */
  tidy() { const R = River, x = R.octo.home0, p = R.drinks.map(q => [q.x + q.wish.x, q.top + q.wish.y]); return R.drinks.every(q => Math.abs(q.x - x) > 25 + R.octo.r) && p.every(([x, y], i) => x > 19 && x < 341 && p.slice(i + 1).every(q => Math.hypot(q[0] - x, q[1] - y) > 39)); },

  /* ---- Nachspielen mit echter Flüssigkeit ---- */
  proof(m, n, only) {                                     // only: nur diese eine Fassung von zwölf, gespiegelt und umgefärbt
    const len = way => way.reduce((a, w) => a + w.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - w[i][0], p[1] - w[i][1]), 0), 0), copy = q => JSON.parse(JSON.stringify(q)), R = River;
    for (const turn of only === undefined ? [null, false, true] : [null, only]) {
      const q = W.finish(Object.assign(copy(m), { name: '', say: '' }), W.push(n)); if (only !== undefined) W.turn(q, only > 5, only % 6); else if (turn) W.turn(q, true, 3); W.cache.set(n, q); if (turn === null) { R.start(n); if (!this.tidy()) return false; R.strokes = [[[0, 0]]]; for (let t = 0; t < 7 * 120; t++) { R.step(); if (R.drinks.some(d => d.got > d.need * .05)) return false; } continue; }
      R.start(n); R.strokes = q.way.map(w => w.map(p => p.slice())); R.used = len(q.way); R.lay(); for (let t = 0; t < 14 * 120 && !R.won; t++) R.step(); clearTimeout(R.timer); if (!R.won || R.stars < 3) return false;
    }
    return true;
  }
};

module.exports = { Bau, game };
const [what, ...arg] = require.main === module ? process.argv.slice(2) : [];
if (what === 'stuecke') {
  const R = rng(+arg[0] * 7919 + 3), end = Date.now() + arg[1] * 1e3, out = []; while (Date.now() < end) { const c = Bau.piece(R); if (c) out.push(JSON.stringify(c)); } fs.writeFileSync(arg[2], out.join('\n') + '\n'); console.log(arg[0], out.length + ' Stücke');
}
if (what === 'level' || what === 'probe') {
  const [from, to, step, dir, file] = arg, lib = {}; let all = 0; for (const f of fs.readdirSync(dir)) if (f.startsWith('stuecke')) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) if (l) { const c = JSON.parse(l); Bau.shade(c); const q = lib[c.xs.length + ':' + c.gifts] = lib[c.xs.length + ':' + c.gifts] || { l: [], at: Array.from({ length: 16 }, () => []) }; q.l.push(c); for (let b = 0; b < 16; b++) if (Math.abs(b * 20 + 50 - c.x) < 42) q.at[b].push(c); all++; }
  Touch.on = false; Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); River.data.max = 1e6; const time = +process.env.ZEIT || 6;
  for (const n of process.env.NUR ? process.env.NUR.split(',').map(Number) : Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => +from + i * step)) {      // NUR=199,222 rechnet nur diese
    const R = rng(n * 7919 + (+process.env.SAAT || 17)), t0 = Date.now(), aim = Bau.aim(n); let tries = 0, list = []; while (Date.now() - t0 < time * 1e3) { tries++; const m = Bau.make(n, R, lib); if (!m) continue; const D = Bau.hard(m, 250, 5); if (D > aim - 6 || what === 'probe') list.push({ D: what === 'probe' ? Bau.hard(m, 1000, 5) : D, m }); }
    if (what === 'probe') { const s = list.map(q => q.D).sort((a, b) => a - b), at = k => s.length ? s[Math.min(s.length - 1, s.length * k | 0)].toFixed(1) : '-', by = {}; for (const q of list) { const k = q.m.drinks.length; (by[k] = by[k] || []).push(q.D); } console.log(n, 'Versuche', tries, 'gut', list.length, 'Ziel', aim.toFixed(1), 'schwer', at(0), at(.5), at(.9), at(1), Object.entries(by).map(([k, v]) => k + ': ' + v.length + ' ø' + (v.reduce((a, b) => a + b) / v.length).toFixed(1)).join(', ')); continue; }
    list.sort((a, b) => Math.abs(a.D - aim) - Math.abs(b.D - aim)); list = list.filter(q => { W.cache.set(n, W.finish(Object.assign(JSON.parse(JSON.stringify(q.m)), { name: '', say: '' }), W.push(n))); River.start(n); clearTimeout(River.timer); return Bau.tidy(); }); list.length = Math.min(list.length, 12); for (const q of list) q.D = Bau.hard(q.m, 1000, 5); const off = q => q.D < aim ? (aim - q.D) * 1.6 : q.D - aim; list.sort((a, b) => off(a) - off(b)); let done = null, k = 0; for (; k < list.length && !done; k++) if (Bau.proof(list[k].m, n)) done = list[k];
    fs.appendFileSync(file, JSON.stringify({ n, ok: !!done, D: done && +done.D.toFixed(1), aim: +aim.toFixed(1), k, von: list.length, m: done && done.m }) + '\n');
  }
}
if (what === 'nachspielen') {                              // mit SAAT=3 davor laufen die Tropfen etwas anders: Was nur manchmal gelingt, fällt auf
  Touch.on = false; Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); River.data.max = 1e6; const bad = []; for (let n = +arg[0]; n <= +arg[1]; n += +arg[2]) if (!Bau.proof(W.unpack(game.T.FLOWS[n - W.FIRST]), n)) bad.push(n); console.log(bad.join(' '));
}
if (what === 'pruefen') {                                  // gibt aus einer Leveldatei nur die Zeilen aus, die auch mit diesem SAAT gelingen
  Touch.on = false; Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); River.data.max = 1e6; for (const l of fs.readFileSync(arg[0], 'utf8').split('\n')) if (l) { const q = JSON.parse(l); if (q.ok && Bau.proof(q.m, q.n)) console.log(l); }
}
if (what === 'fern') {                                     // welche der zwölf Fassungen gehen? Davon lebt alles ab Level 501
  Touch.on = false; Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); River.data.max = 1e6; const [from, to, step, file] = arg; fs.writeFileSync(file, '');
  for (let n = +from; n <= +to; n += +step) { let mask = 0; for (let v = 0; v < 12; v++) if (Bau.proof(W.unpack(game.T.FLOWS[n - W.FIRST]), 9000, v)) mask |= 1 << v; fs.appendFileSync(file, n + ' ' + mask + '\n'); }
}
if (what === 'packen') {
  const best = {}; for (const f of fs.readdirSync(arg[0])) if (f.startsWith('level')) for (const l of fs.readFileSync(path.join(arg[0], f), 'utf8').split('\n')) if (l) { const q = JSON.parse(l), off = q => q.D < q.aim ? (q.aim - q.D) * 1.6 : q.D - q.aim; if (q.ok && (!best[q.n] || off(q) < off(best[q.n]))) best[q.n] = q; }
  const miss = [], out = []; for (let n = W.FIRST; n <= W.LAST; n++) if (best[n]) out.push(W.pack(best[n].m)); else miss.push(n); if (miss.length) { console.log('es fehlen', miss.join(' ')); process.exit(1); }
  const far = {}; for (const f of fs.readdirSync(arg[0])) if (f.startsWith('fern')) for (const l of fs.readFileSync(path.join(arg[0], f), 'utf8').split('\n')) if (l) { const [n, v] = l.split(' ').map(Number); far[n] = (n in far ? far[n] : 4095) & v; }
  const turns = Array.from({ length: 250 }, (_, i) => { const n = W.LAST - 249 + i; return ((far[n] || 1) + 4096).toString(16).slice(1); }).join('');
  fs.writeFileSync(path.join(__dirname, '../src/flows.js'), `/* Die fertigen Level ${W.FIRST} bis ${W.LAST} für den Farbfluss, eine Zeile je Level. Gerechnet und mit echter Flüssigkeit nachgespielt von tools/farbfluss.js, gelesen von Worlds.unpack (worlds.js) */\nconst FLOWS = \`\n${out.join('\n')}\n\`.trim().split('\\n');\n/* Ab Level ${W.LAST + 1}: welche der zwölf Fassungen (gespiegelt, umgefärbt) der letzten 250 Level nachgespielt gelingen, je drei Zeichen */\nconst TURNS = '${turns}';\n`); console.log(out.length + ' Level, ' + (out.join('').length / 1024).toFixed(0) + ' KB');
}
if (require.main === module) process.exit(0);
