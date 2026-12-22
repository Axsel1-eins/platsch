/* =====================================================================
   RAUM  –  das Labor in 3D, zum Drehen
   Gerechnet wird weiter in der Fläche, wie in einem schmalen Aquarium.
   Hier bekommt alles seine Tiefe:
   1. Körper, Wände und Rohre sind echte Formen aus Dreiecken.
   2. Aus der Dichte des Wassers entsteht eine Karte, wie weit es nach vorne
      und hinten reicht: ein Becken bis an die Scheiben, ein Strahl nur so
      weit, wie er breit ist, ein Tropfen rund.
   3. Durch diese Karte läuft für jeden Bildpunkt ein Lichtstrahl. Er
      sammelt Farbe ein, bricht sich an der Oberfläche und spiegelt den Raum.
   ===================================================================== */
const Room = {
  ok: null, key: '', yaw: 0, pitch: 0, zoom: 1, to: { yaw: 0, pitch: 0, zoom: 1 }, ease: 1, slow: 0, meshes: new Map(), NONE: 3e4,
  CAM: `uniform vec3 r0, r1, r2; uniform vec4 lens; uniform vec2 area;
    vec3 turn(vec3 p) { return vec3(dot(r0, p), dot(r1, p), dot(r2, p)); } vec3 back(vec3 v) { return r0 * v.x + r1 * v.y + r2 * v.z; }
    float lamp(vec3 r) {                                   // Fenster links, Leuchte oben
      float w = smoothstep(-.8, -.66, r.x) * smoothstep(-.26, -.42, r.x) * smoothstep(-.95, -.8, r.y) * smoothstep(.3, .06, r.y), l = smoothstep(-.9, -.76, r.y) * smoothstep(-.42, -.58, r.y) * smoothstep(.62, .3, abs(r.x)); return w + .55 * l * (1. - w);
    }
    vec3 room(vec3 r) { return mix(vec3(.09, .05, .24), vec3(.6, .66, .92), smoothstep(.45, -.95, r.y)) + 1.5 * lamp(r); }      // was sich spiegelt: oben ist es hell
`,
  VERT: `layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform vec3 at, size; uniform vec2 rot; out vec3 L, N, F, W;
    void main() { L = p * size; F = n; vec3 m = n / size, q = vec3(L.x * rot.x - L.y * rot.y, L.x * rot.y + L.y * rot.x, L.z) + at; N = vec3(m.x * rot.x - m.y * rot.y, m.x * rot.y + m.y * rot.x, m.z); W = q; vec3 v = turn(q); float e = lens.w - v.z; const float A = 40., Z = 12000.;
      gl_Position = vec4((lens.x * e + lens.z * v.x) * 2. / area.x - e, e - (lens.y * e + lens.z * v.y) * 2. / area.y, e * (Z + A) / (Z - A) - 2. * Z * A / (Z - A), e); }`,
  FRAG: `in vec3 L, N, F, W; uniform vec3 size, ink, ink2; uniform vec2 rot; uniform float mat, seed; uniform vec4 pool; out vec4 o;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    float grain(vec2 p) { return noise(p * vec2(.045, .9)) * .6 + noise(p * vec2(.12, 2.6) + 9.) * .4; }      // Holz: lange Fasern entlang x
    void main() {
      vec3 n = N, c = ink; float gloss = .25, sharp = 24.;
      if (mat < 2.5) {                                      // Quader: weich gebrochene Kanten
        float b = min(3.2, min(size.x, size.y) * .3); vec3 q = max(abs(L) - (size - b), 0.) / b; vec3 m = sign(L) * q; m = mix(F, normalize(m + F * .3), step(.001, dot(q, q))); n = vec3(m.x * rot.x - m.y * rot.y, m.x * rot.y + m.y * rot.x, m.z);
      }
      vec2 a = abs(F.z) > .5 ? L.xy : abs(F.x) > .5 ? L.yz : L.xz, s = abs(F.z) > .5 ? size.xy : abs(F.x) > .5 ? size.yz : size.xz;
      if (mat < .5) {                                       // Kiste: Rahmen, Strebe, Bretter
        vec2 k = a / s; float m = max(abs(k.x), abs(k.y)), w = .3, in1 = (1. - w - m) * min(s.x, s.y), px = 1.2; bool side = abs(k.x) > abs(k.y);
        float brace = abs(k.x + k.y) * .707 * min(s.x, s.y) - .15 * min(s.x, s.y); vec2 g; float ao = 1.;
        if (in1 < 0.) { g = side ? a.yx : a; c = mix(ink, ink2, .3 * grain(g + seed * 17.)); ao = mix(.72, 1., smoothstep(0., .8, abs(abs(k.x) - abs(k.y)) * min(s.x, s.y))); vec2 e = abs(abs(a) - s * (1. - w * .5)); if (length(e) < 1.7) { c *= .45; } }
        else if (brace < 0.) { g = vec2(a.x - a.y, a.x + a.y) * .707; c = mix(ink, ink2, .15 + .4 * grain(g + seed * 5.)); ao = smoothstep(-.2, 1.6, -brace) * .25 + .75; ao *= smoothstep(-.5, 2.5, in1) * .3 + .7; }
        else { float t = k.x / (1. - w) * 1.5 + 1.5, f = fract(t); g = a.yx; c = mix(ink2, ink, .35 * hash(vec2(floor(t), seed))) * mix(.86, 1.04, grain(g + seed * 3. + floor(t) * 31.)); ao = smoothstep(0., .07, min(f, 1. - f)) * .5 + .5; ao *= smoothstep(-1., 5., in1) * .5 + .5; ao *= smoothstep(0., 4., brace) * .35 + .65; }
        c *= ao; gloss = .16;
      } else if (mat < 1.5) { vec2 g = s.x > s.y ? a : a.yx; c = mix(ink, ink2, grain(g + seed * 11.)) * mix(.9, 1.05, noise(g * .3)); gloss = .18; }      // Brett
      else if (mat < 2.5) { float k = noise(a * .16 + seed * 7.) * .6 + noise(a * .5 + seed) * .4; c = mix(ink, ink2, k); c *= 1. - .35 * smoothstep(.62, .8, noise(a * .22 + seed * 3.)); gloss = .1; }      // Stein
      else if (mat < 3.5) { float r = length(L.xy) / size.x, u = atan(L.y, L.x) / 1.0472, f = fract(u); c = mod(floor(u + 12.), 2.) < .5 ? ink : ink2; c = mix(c, ink, 1. - smoothstep(.2, .23, r)); c *= .82 + .18 * smoothstep(0., .035, min(f, 1. - f) + step(r, .22)); gloss = .8; sharp = 60.; }      // Wasserball
      else if (mat < 4.5) { gloss = 1.; sharp = 80.; }      // Eisen, Glas, Lack
      else { gloss = .35; }
      vec3 v = normalize(turn(n)); if (v.z < -.2) v = -v; float up = clamp(-n.y / max(length(n), 1e-4), -1., 1.), d = max(0., dot(v, normalize(vec3(-.45, -.72, .62)))); vec3 r = vec3(2. * v.z * v.xy, 2. * v.z * v.z - 1.);
      float wet = pool.w * smoothstep(pool.x - 3., pool.x + 8., W.y); c = mix(c, c * .8, wet);
      vec3 l = c * (vec3(.36, .33, .46) + vec3(.2, .22, .26) * up + vec3(.86, .82, .76) * d + vec3(.3, .3, .38) * max(0., dot(v, vec3(.68, -.2, .7)))); float f = pow(1. - max(v.z, 0.), 4.); l += room(r) * gloss * (.05 + .5 * f) + vec3(1.) * gloss * pow(d, sharp) * .5;
      o = vec4(l, -turn(W).z); }`,
  // Karte der Tiefe: x halbe Dicke, y wie viel Wasser rundherum ist
  THICK: `uniform sampler2D S, B, V; uniform float size, deep; in vec2 uv; out vec4 o;
    void main() { float drop = clamp((texture(B, uv).z - .42) * 1.5, 0., 1.), cov = clamp(texture(V, uv).x / 5.3, 0., 1.), full = smoothstep(.3, .46, cov), t = clamp((texture(S, uv).x - 1.5) / 2.3 * mix(1., 2.2, full), 0., 1.), k = sqrt(1. - (1. - t) * (1. - t)), e = sqrt(1. - (1. - drop) * (1. - drop));
      o = vec4(max(max(deep * mix(pow(cov, .75), 1., full), size) * k, size * .8 * e), cov, 0, 1); }`,
  TINT: `uniform sampler2D D, A, B; uniform vec2 dim; uniform vec4 box; uniform float vivid; in vec2 uv; out vec4 o;
    void main() { vec2 p = uv * dim, q = (p - box.xy) / box.zw; float w = texture(B, q).w; vec4 d = texture(D, uv), a = texture(A, q) / max(w, 1e-5); d = d.w > .97 ? vec4(d.xyz, d.w - 1.) : a; o = vec4(lively(light(d), vivid), 1); }`,
  WATER: `
    #define T0(a, b) textureLod(a, b, 0.)
    uniform sampler2D H, C, M; uniform vec3 half3, glow, foot; uniform vec4 box, view4; uniform vec2 dim, level; uniform float none, time, size, steps; in vec2 uv; out vec4 o;
    float thick(vec2 p) { return T0(H, (p + half3.xy - box.xy) / box.zw).x; }
    vec4 mesh(vec2 u) {                                    // Farbe und Abstand; an Kanten der Abstand des vorderen
      vec4 m = T0(M, u); float k = clamp(1. - m.a / none, 0., 1.); if (k > .02 && k < .97) { vec2 e = 1. / vec2(textureSize(M, 0)); m.a = min(min(T0(M, u + vec2(e.x, 0)).a, T0(M, u - vec2(e.x, 0)).a), min(T0(M, u + vec2(0, e.y)).a, T0(M, u - vec2(0, e.y)).a)); } return vec4(m.rgb, m.a); }
    float solid(vec2 u) { return smoothstep(.02, .97, clamp(1. - T0(M, u).a / none, 0., 1.)); }
    void main() {
      vec2 s = view4.xy + vec2(uv.x, 1. - uv.y) * view4.zw, u0 = vec2(s.x / area.x, 1. - s.y / area.y); vec3 dv = normalize(vec3((s - lens.xy) / lens.z, -1.)), ro = back(vec3(0, 0, lens.w)), rd = back(dv);
      vec4 m = mesh(u0); float have = solid(u0), tm = have > .02 ? (m.a + lens.w) / -dv.z : 1e6; vec4 far = vec4(m.rgb, have), edge = vec4(0); float cut = 1.;
      if (have < .98 && rd.y > .01) { float t = (foot.y - ro.y) / rd.y; vec3 g = ro + rd * t; float d = length(max(abs(g.xz) - foot.xz, 0.)), k = half3.y * 2.; vec4 q = vec4(glow * .16 * exp(-d / k / .1), .62 * exp(-d / k / .05) + .22 * exp(-d / k / .16)); q.a = min(1., q.a); far += q * (1. - have); }
      vec3 i = 1. / rd, a = (-half3 - ro) * i, b = (half3 - ro) * i, lo = min(a, b), hi = max(a, b); float t0 = max(max(lo.x, lo.y), lo.z), t1 = min(min(hi.x, hi.y), hi.z); if (t1 <= max(t0, 0.)) { o = far; return; }
      if (have > .02 && have < .97 && tm < t0 + 6.) { edge = far; cut = 1. - have; far = vec4(0); tm = 1e6; }      // dünne Glaskante nur halb im Bildpunkt: dahinter geht es weiter
      far = mix(far, vec4(vec3(.03, .02, .11), 1), .42 * (1. - far.a)); vec3 face = -sign(rd) * step(lo.yzx, lo.xyz) * step(lo.zxy, lo.xyz);
      float end = min(t1, tm), st = max(2.4, half3.z / steps), sig = 3. / half3.z, T = 1., t = t0 + st * (.15 + .8 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))), was = t0, sheen = 0., from = t0; vec3 sum = vec3(0), nrm = vec3(0), skin = vec3(0), c = vec3(0); bool in1 = false, first = true;
      for (int n = 0; n < 220 && t < end && T > .015; n++) {
        vec3 p = ro + rd * t; vec2 h = T0(H, (p.xy + half3.xy - box.xy) / box.zw).xy;
        if (h.x > abs(p.z)) {
          if (!in1) { in1 = true; float x = was, y = t; for (int k = 0; k < 5; k++) { float z = (x + y) * .5; vec3 q = ro + rd * z; if (thick(q.xy) > abs(q.z)) y = z; else x = z; }
            vec3 q = ro + rd * y, w; if (y - t0 < .6) w = face; else { float e = size * .4; w = normalize(vec3(thick(q.xy - vec2(e, 0)) - thick(q.xy + vec2(e, 0)), thick(q.xy - vec2(0, e)) - thick(q.xy + vec2(0, e)), sign(q.z) * 2. * e)); if (dot(w, rd) > 0.) w = normalize(w - 1.02 * dot(w, rd) * rd); }
            float a = clamp(-dot(w, rd), 0., 1.), f = y - t0 < .6 ? 0. : .03 + .8 * pow(1. - a, 5.); from = y; vec3 v = turn(reflect(rd, w)); skin += T * (f * room(v) + (y - t0 < .6 ? 0. : .5 * lamp(v))); if (first) { nrm = y - t0 < .6 ? vec3(0) : turn(w); first = false; } sheen += T * f; T *= 1. - f; }
          c = T0(C, (p.xy + half3.xy) / dim).rgb; float k = clamp((p.y - level.x) / level.y, 0., 1.), rip = sin(p.x * .05 + p.y * .035 + time * 1.3 + sin(p.z * .06 + p.y * .02 + time)) * sin(p.z * .07 - p.y * .045 - time * .9 + sin(p.x * .03)), to = min(t + st * .5, end), g = 1. - exp(-max(0., to - from) * sig);
          from = to; c *= 1. - .48 * k * k + .07 * rip * (1. - k); sum += T * g * c; T *= 1. - g;
        } else { in1 = false; if (h.y < .003) t += half3.z * .22; }
        was = t; t += st;
      }
      if (in1 && end > from) { float g = 1. - exp(-(end - from) * sig); sum += T * g * c; T *= 1. - g; }
      if (!first && dot(nrm, nrm) > .5) { float l = dot(nrm, normalize(vec3(-.45, -.72, .62))); sum *= mix(vec3(.4, .36, .5), vec3(1.16), smoothstep(-.55, .75, l)); }
      if (T > .01 && !first) { vec2 e = nrm.xy * vec2(1, -1) * 14. / area, u = u0 - e; if (mesh(u).a >= m.a - 30.) { float k = solid(u); far = mix(far, vec4(mesh(u).rgb + vec3(.03, .02, .11) * .42 * (1. - k), max(.42, k)), .85 * step(.02, dot(nrm, nrm))); } }
      o = vec4(sum + skin, 1. - T) + far * T; vec3 r = turn(reflect(rd, face)); float f = .03 + .5 * pow(1. - abs(dot(rd, face)), 5.); o = (o * (1. - f) + vec4(room(r), 1) * f) * cut + edge;
    }`,

  init() {
    if (this.ok === false || this.ok && this.gen === Gpu.gen) return this.ok; if (!Gpu.init()) return false; const gl = Gpu.gl; this.gen = Gpu.gen; this.ok = false; this.key = this.for = this.wallKey = ''; this.m = this.tx = this.fx = null; this.meshes.clear();
    try { this.pm = Gpu.make(this.CAM + this.VERT, this.CAM + this.FRAG); this.pt = Gpu.make(Gpu.QUAD, this.THICK); this.pc = Gpu.make(Gpu.QUAD, Gpu.LIGHT + this.TINT); this.pw = Gpu.make(Gpu.QUAD, this.CAM + this.WATER); } catch (e) { console.warn('Ohne 3D: ' + e.message); return false; }
    this.most = Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [])); return this.ok = true;
  },

  lost() { if (Rig.deep || Rig.closing) { this.ok = false; Rig.deep = Rig.closing = false; Rig.tank.deep = false; if (Rig.panel === 'turn') Rig.panel = Rig.tool = 'pour'; if (Rig.open) { Rig.show(); toast('Die 3D-Ansicht ist für diese Grafikkarte zu viel. Es geht flach weiter.'); } } },      // die Grafikkarte ist ausgestiegen

  /* ---- Formen: Punkte und Richtungen in Einheiten, die Größe kommt beim Zeichnen dazu ---- */
  mesh(key, build) {
    let m = this.meshes.get(key); if (m) { m.used = this.now; return m; } const gl = Gpu.gl, d = new Float32Array(build()); m = { n: d.length / 6, vao: gl.createVertexArray(), buf: gl.createBuffer(), used: this.now }; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); } this.meshes.set(key, m); return m;
  },
  prism(p, z0 = -1, z1 = 1, out = []) {                   // Vieleck mit Tiefe
    const n = p.length, v = (x, y, z, a, b, c) => out.push(x, y, z, a, b, c); let s = 0; for (let i = 0; i < n; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % n]; s += a * d - c * b; } const k = s > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % n], l = Math.hypot(c - a, d - b) || 1, x = (d - b) / l * k, y = -(c - a) / l * k; for (const [X, Y, Z] of [[a, b, z0], [c, d, z0], [c, d, z1], [a, b, z0], [c, d, z1], [a, b, z1]]) v(X, Y, Z, x, y, 0); if (i > 1) for (const [z, e] of [[z0, -1], [z1, 1]]) { v(...p[0], z, 0, 0, e); v(...p[i - 1], z, 0, 0, e); v(...p[i], z, 0, 0, e); } }
    return out;
  },
  round(n, r = 1, x = 0, y = 0) { return Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r]); },
  tube(out, p, z0, z1) { const n = p.length; for (let i = 0; i < n; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % n]; for (const [q, z] of [[[a, b], z0], [[c, d], z0], [[c, d], z1], [[a, b], z0], [[c, d], z1], [[a, b], z1]]) out.push(q[0], q[1], z, q[0], q[1], 0); } for (let i = 2; i < n; i++) for (const [z, e] of [[z0, -1], [z1, 1]]) for (const q of [p[0], p[i - 1], p[i]]) out.push(q[0], q[1], z, 0, 0, e); return out; },      // rund: glatte Richtungen
  shape: {
    box: () => { const o = []; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = u; p[(a + 2) % 3] = v; o.push(...p, ...n); } } return o; },
    ball: () => { const o = [], p = (i, j) => { const a = i / 32 * 2 * Math.PI, b = j / 20 * Math.PI; return [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), Math.cos(b)]; }; for (let i = 0; i < 32; i++) for (let j = 0; j < 20; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = p(i + a, j + b); o.push(...q, ...q); } return o; },
    rod: () => Room.tube([], Room.round(28), -1, 1),       // Achse nach hinten
    pipe: () => { const o = Room.tube([], Room.round(28), -1, 1); for (let i = 0; i < o.length; i += 3) [o[i], o[i + 1], o[i + 2]] = [o[i], o[i + 2], o[i + 1]]; return o; },      // Achse senkrecht
    ring: () => { const o = [], n = 48; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; for (const [r, s] of [[1, 1], [.84, -1]]) for (const [t, z] of [[a, -1], [b, -1], [b, 1], [a, -1], [b, 1], [a, 1]]) o.push(Math.cos(t) * r, Math.sin(t) * r, z, Math.cos(t) * s, Math.sin(t) * s, 0); for (const z of [-1, 1]) for (const [t, r] of [[a, 1], [b, 1], [b, .84], [a, 1], [b, .84], [a, .84]]) o.push(Math.cos(t) * r, Math.sin(t) * r, z, 0, 0, z); } return o; }
  },
  put(m, mat, x, y, z, a, size, ink, ink2 = ink, seed = 0) { const gl = Gpu.gl; if (typeof m === 'string') m = this.mesh(m, this.shape[m]); gl.bindVertexArray(m.vao); Gpu.use(this.pm, { mat, seed, at: [x - this.w / 2, y - this.h / 2, z], rot: [Math.cos(a), Math.sin(a)], size, ink: this.hex(ink), ink2: this.hex(ink2) }); gl.drawArrays(gl.TRIANGLES, 0, m.n); },
  hex(v) { const m = this.inks || (this.inks = new Map()); if (!m.has(v)) m.set(v, channels(v).map(q => (q / 255) ** 1.25)); return m.get(v); },
  hull(p) { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = q => { const o = []; for (const v of q) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (v[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (v[0] - o[o.length - 2][0]) <= 0) o.pop(); o.push(v); } o.pop(); return o; }; return [...half(p), ...half(p.reverse())]; },
  body(b) {
    const Z = this.deep, n = b.id % 3, W = b.bw / 2, H = b.bh / 2, at = (m, mat, z, sz, ...o) => this.put(m, mat, b.x, b.y, z, b.a, [1, 1, sz], ...o), part = (q, i) => this.mesh('b' + b.id + ',' + i, () => this.prism(q));
    if (b.kind === 'kiste') this.put('box', 0, b.x, b.y, 0, b.a, [W, H, Math.min(W, Z - 1)], ['#efb268', '#e6a75e', '#f3bd78'][n], ['#b87431', '#a9682b', '#c17d3a'][n], b.id % 17);
    else if (b.kind === 'stein') this.put('box', 2, b.x, b.y, 0, b.a, [W, H, Math.min(W * .85, Z - 1)], '#b9bfd2', '#6f7693', b.id % 17);
    else if (b.kind === 'brett') this.put('box', 1, b.x, b.y, 0, b.a, [W, H, Z * (b.dens > 1 ? .82 : .5)], '#f1c17c', '#b87738', b.id % 17);
    else if (b.kind === 'ball') this.put('ball', 3, b.x, b.y, 0, b.a, [b.r, b.r, b.r], ['#ff4061', '#2470ff', '#ffa911'][n], '#fbfaff');
    else if (b.kind === 'kugel') this.put('ball', 4, b.x, b.y, 0, b.a, [b.r, b.r, b.r], '#3b4160');
    else if (b.kind === 'boot') {
      const ink = ['#ff4b51', '#2f7dff', '#17ad7e'][n], all = b.parts.flatMap(q => q.L), top = Math.min(...all.map(v => v[1])), side = this.mesh('s' + b.id, () => this.prism(this.hull(all)));
      b.parts.forEach((q, i) => at(part(q.L, i), 6, 0, Z * .7, i ? '#f6e3c4' : '#d9a566')); for (const z of [-1, 1]) at(side, 6, z * Z * .74, 2.6, ink); const mid = all.reduce((s, v) => s + v[0], 0) / all.length; for (const z of [-1, 1]) this.put('box', 6, ...b.world(mid, top), z * Z * .74, b.a, [b.len / 2 + 2, 2.6, 4.4], '#ffffff'); for (const e of [-1, 1]) this.put('box', 6, ...b.world(mid + e * (b.len / 2 - b.wall * .5), top), 0, b.a, [b.wall * .5 + 2, 2.6, Z * .76], '#ffffff');
    } else if (b.kind === 'rad') {
      const R = b.rad; b.parts.forEach((q, i) => { if (q.r) this.put('rod', 6, b.x, b.y, 0, b.a, [q.r, q.r, Z * .66], '#c98843'); else at(part(q.L, i), 1, 0, Z * .6, '#eab067', '#b87738', i); }); for (const z of [-1, 1]) { this.put('ring', 1, b.x, b.y, z * Z * .52, b.a, [R * .72, R * .72, 3.4], '#d8974f', '#a96a2e'); this.put('rod', 4, b.x, b.y, z * Z * .84, b.a, [R * .1, R * .1, Z * .16], '#c9c4ea'); }
    } else if (b.kind === 'wippe') {
      b.parts.forEach((q, i) => at(part(q.L, i), 1, 0, Z * .86, '#eab067', '#b87738', i)); const k = b.deep, m = b.len / 2 - k * 2, e = b.len / 2; for (const s of [-1, 1]) for (const z of [-1, 1]) this.put('box', 1, ...b.world(s * (m + e) / 2 - b.off[0], -k * .47 - b.off[1]), z * Z * .87, b.a, [(e - m) / 2, k * .48, 2.4], '#eab067', '#b87738', s); this.put('rod', 4, ...b.world(-b.off[0], -b.off[1]), 0, 0, [8, 8, Z * .97], '#c9c4ea');
    }
  },
  scene(R) {                                              // alles Feste
    const { w, h } = this, Z = this.deep, C = R.crew, bar = (x0, y0, x1, y1, r, ink, sz = r) => { const l = Math.hypot(x1 - x0, y1 - y0); if (l > .5) this.put('pipe', 4, (x0 + x1) / 2, (y0 + y1) / 2, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2, [r, l / 2 + .5, sz], ink); };
    for (const b of C.list) if (!b.thin) this.body(b);
    for (const j of C.joints) if (j.nodes) { const p = [j.a ? j.a.world(...j.p) : j.p, ...j.nodes.map(b => [b.x, b.y]), j.b ? j.b.world(...j.q) : j.q]; for (let i = 1; i < p.length; i++) bar(...p[i - 1], ...p[i], 2.7, i % 2 ? '#e2b877' : '#c99a58'); for (const [e, q] of [[j.a, p[0]], [j.b, p[p.length - 1]]]) this.put('ball', 4, q[0], q[1], 0, 0, e ? [4, 4, 4] : [7, 7, 7], e ? '#6b4320' : '#dcd6ff'); }
    const W = R.walls.filter(q => q.px && q.px.length > 1), key = W.map(q => q.px.length + (q.own ? 'o' : '') + Math.round(q.px[q.px.length - 1][0]) + ',' + Math.round(q.px[0][1])).join() + w + ',' + h; if (key !== this.wallKey) { this.wallKey = key; for (const k of ['w0', 'w1']) this.gone(k); }
    for (const own of [0, 1]) { const L = W.filter(q => !!q.own === !!own); if (!L.length) continue; const m = this.mesh('w' + own, () => { const o = [], r = R.R; for (const q of L) q.px.forEach(([x, y], i) => { const from = o.length; this.tube(o, this.round(12, r), -1, 1); for (let k = from; k < o.length; k += 6) { o[k] += x - w / 2; o[k + 1] += y - h / 2; } if (!i) return; const [a, b] = q.px[i - 1], l = Math.hypot(x - a, y - b) || 1, u = -(y - b) / l * r, v = (x - a) / l * r; this.prism([[a + u - w / 2, b + v - h / 2], [x + u - w / 2, y + v - h / 2], [x - u - w / 2, y - v - h / 2], [a - u - w / 2, b - v - h / 2]], -1, 1, o); }); return o; }); this.put(m, 4, w / 2, h / 2, 0, 0, [1, 1, Z], own ? '#86c4ff' : '#a594ea'); }
    for (const g of R.gates) { const x = g.u * w, y = g.from * h, e = R.end(g); if (e > y + 2) this.put('box', 6, x, (y + e) / 2, 0, 0, [6, (e - y) / 2, Z - .5], '#ffc04a'); if (!g.gone) this.put('ball', 4, x, y - 4, Z * .2, 0, [10, 10, 10], g.want ? '#48e08a' : '#ff5a70'); }
    for (const p of R.taps) { const x = p.u * w, r = Math.max(9, clamp(w * .022, 7, 15) * p.wide + 6), z = Math.min(r, Z); this.put('pipe', 4, x, -10, 0, 0, [r, 28, z], '#b9b0ea'); this.put('pipe', 4, x, 14, 0, 0, [r + 2.5, 4, z + 2.5], '#e6e0ff'); this.put('pipe', 6, x, -2, 0, 0, [r + .8, 5, z + .8], RIG_INKS[p.ink][1] || '#ffd21f'); }
    for (const q of R.wheels) { const x = q.u * w, y = q.v * h, r = q.r * h; for (const e of [0, 1]) { const a = q.a + e * Math.PI, u = Math.cos(a), v = Math.sin(a); this.put('box', 4, x + u * r / 2, y + v * r / 2, 0, a, [r / 2, 4, 5], '#cfc7f5'); this.put('box', 4, x + u * r, y + v * r, 0, a, [5, r * .32, Z * .7], '#ffb52b'); } this.put('rod', 4, x, y, 0, 0, [8, 8, Z], '#8f7fd6'); }
    // Gestell: Sockel und die Kanten der Scheiben
    this.put('box', 4, w / 2, h + 15, 0, 0, [w / 2 + 12, 12, Z + 12], '#3a2a78'); this.put('box', 4, w / 2, h + 1.6, 0, 0, [w / 2 + 3, 1.6, Z + 3], '#8f82d8');
    for (const z of [-1, 1]) { this.put('box', 4, w / 2, -1.5, z * (Z + 1), 0, [w / 2 + 2, 1.7, 1.7], '#a79bea'); for (const x of [-1, w + 1]) this.put('box', 4, x, h / 2, z * (Z + 1), 0, [1.5, h / 2 + 1, 1.5], '#a79bea'); } for (const x of [-1, w + 1]) this.put('box', 4, x, -1.5, 0, 0, [1.7, 1.7, Z + 1], '#a79bea');
  },
  gone(k) { const m = this.meshes.get(k), gl = Gpu.gl; if (!m) return; gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); this.meshes.delete(k); },

  /* ---- Kamera ---- */
  aim(R) {                                                // Drehung und Lage; roll: die Sanduhr kippt
    this.w = R.w; this.h = R.h; this.deep = R.U * .88; const a = this.yaw, p = this.pitch, r = R.spin ? (1 - Math.cos(Math.PI * R.spin)) / 2 * Math.PI : 0, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
    const mul = (x, y, z) => { const X = x * cr - y * sr, Y = x * sr + y * cr, U = X * ca + z * sa, V = -X * sa + z * ca; return [U, Y * cp + V * sp, -Y * sp + V * cp]; }, A = mul(1, 0, 0), B = mul(0, 1, 0), C = mul(0, 0, 1);
    this.r0 = [A[0], B[0], C[0]]; this.r1 = [A[1], B[1], C[1]]; this.r2 = [A[2], B[2], C[2]];
    const far = Math.max(R.w, R.h) * 2.5 + this.deep, on = Math.min(1, (Math.abs(a) + Math.abs(p)) * 4), rim = 14 * on, foot = 28 * on; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const x of [-R.w / 2 - rim, R.w / 2 + rim]) for (const [y, more] of [[-R.h / 2, 0], [R.h / 2 + foot, rim]]) for (const z of [-this.deep - more, this.deep + more]) { const v = mul(x, y, z), k = far / (far - v[2]); x0 = Math.min(x0, v[0] * k); x1 = Math.max(x1, v[0] * k); y0 = Math.min(y0, v[1] * k); y1 = Math.max(y1, v[1] * k); }
    const W = R.w + 12 * on, H = R.h, fit = Math.min(W / (x1 - x0), H / (y1 - y0)), flat = 1 - on, goal = [lerp(Math.min(fit, 1.6), 1, flat), lerp(-(x0 + x1) / 2, 0, flat), lerp(-(y0 + y1) / 2, 0, flat)], q = this.fit || goal; this.fit = goal.map((v, i) => R.spin ? q[i] : lerp(q[i], v, .16));
    const k = this.fit[0] * this.zoom; this.lens = [R.x + R.w / 2 + this.fit[1] * k, R.y + R.h / 2 + this.fit[2] * k, far * k, far];
  },
  dot(x, y, z = 0) { const p = [x - this.w / 2, y - this.h / 2, z], v = [this.r0, this.r1, this.r2].map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]), e = this.lens[3] - v[2]; return [this.lens[0] + this.lens[2] * v[0] / e, this.lens[1] + this.lens[2] * v[1] / e]; },      // wo liegt dieser Punkt im Bild?
  pick(X, Y) {                                            // welcher Punkt in der Mitte des Beckens liegt unter dem Finger?
    if (!this.lens) return null; const a = (X - this.lens[0]) / this.lens[2], b = (Y - this.lens[1]) / this.lens[2], { r0, r1, r2 } = this, d = [0, 1, 2].map(i => r0[i] * a + r1[i] * b - r2[i]), o = [0, 1, 2].map(i => r2[i] * this.lens[3]); if (Math.abs(d[2]) < .12) return null; const t = -o[2] / d[2]; return [o[0] + d[0] * t + this.w / 2, o[1] + d[1] * t + this.h / 2];
  },
  spin(dx, dy) { this.to.yaw += dx * .0075; this.to.pitch = clamp(this.to.pitch + dy * .006, -.35, 1.25); },
  enter() { this.yaw = this.pitch = 0; this.zoom = 1; this.fit = null; this.to = { yaw: -.5, pitch: .24, zoom: 1 }; },
  leave() { this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)); this.to = { yaw: 0, pitch: 0, zoom: 1 }; },
  live() { const t = this.to, k = .14; this.yaw += (t.yaw - this.yaw) * k; this.pitch += (t.pitch - this.pitch) * k; this.zoom += (t.zoom - this.zoom) * k; return Math.abs(this.yaw - t.yaw) + Math.abs(this.pitch - t.pitch) + Math.abs(this.zoom - t.zoom) > .012; },

  /* ---- Bild ---- */
  size() {                                                // Flächen für die Körper, mit geglätteten Kanten
    const gl = Gpu.gl, q = this.q = Math.min(Math.max(view.dpr, 1.5), 2, Math.sqrt([1.7e6, 9e5, 5.5e5][Pace.level] * this.ease / (view.cw * view.ch))), W = Math.ceil(view.cw * q), H = Math.ceil(view.ch * q), key = W + ' ' + H; if (key === this.key) return; this.key = key; this.W = W; this.H = H; if (this.m) { gl.deleteTexture(this.m); for (const f of [this.fm, this.fs]) gl.deleteFramebuffer(f); for (const r of this.rb) gl.deleteRenderbuffer(r); }
    this.m = Gpu.texture(W, H); this.fm = Gpu.frame([this.m]); this.fs = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs); const n = Math.min(this.most, q > 1.4 ? 2 : 4); this.rb = [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([f, a]) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; });
  },
  maps(t) {                                               // Dicke und Farbe des Wassers aus dem Farbbild des Tanks
    const d = t.dye || (t.dye = new Dye(t)), gl = Gpu.gl; d.refresh(); if (this.for !== d.key) { this.for = d.key; for (const q of this.tx || []) gl.deleteTexture(q); for (const f of this.fx || []) gl.deleteFramebuffer(f); this.tx = [Gpu.texture(d.CW, d.CH, true), Gpu.texture(d.CW, d.CH, true), Gpu.texture(d.CW, d.CH, true), Gpu.texture(d.FW, d.FH)]; this.fx = this.tx.map(q => Gpu.frame([q])); }
    const [a, b, h, c] = this.tx, box = d.box, dim = [t.w, t.h]; gl.bindVertexArray(Gpu.none); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); const run = (i, p, set) => { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fx[i]); gl.viewport(0, 0, i === 3 ? d.FW : d.CW, i === 3 ? d.FH : d.CH); Gpu.use(p, set); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    run(0, Gpu.calm, { B: d.s[1], dim, box, way: [1, 0], size: this.deep * .5, first: 0 }); run(1, Gpu.calm, { B: a, dim, box, way: [0, 1], size: this.deep * .5, first: 0 }); run(2, this.pt, { S: d.s[1], B: d.b, V: b, size: t.s, deep: this.deep + 1 }); run(3, this.pc, { D: d.d[0], A: d.a, B: d.b, dim, box, vivid: t.vivid }); return [h, c, box, dim];
  },
  draw(c, R) {
    if (!this.init()) return false; const gl = Gpu.gl, t = R.tank; this.now = (this.now || 0) + 1; this.aim(R); this.size(); const [H, C, box, dim] = this.maps(t), { q, W } = this, Hh = this.H, Z = this.deep;
    const cam = { r0: this.r0, r1: this.r1, r2: this.r2, lens: this.lens, area: [view.cw, view.ch] }, all = []; const m = this.h * .3; for (const x of [-m, this.w + m]) for (const y of [-50, this.h + 40]) for (const z of [-Z - m, Z + m]) all.push(this.dot(x, y, z));
    const x0 = clamp(Math.floor(Math.min(...all.map(p => p[0])) * q), 0, W), x1 = clamp(Math.ceil(Math.max(...all.map(p => p[0])) * q), 0, W), y0 = clamp(Math.floor(Math.min(...all.map(p => p[1])) * q), 0, Hh), y1 = clamp(Math.ceil(Math.max(...all.map(p => p[1])) * q), 0, Hh), w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return true;
    const span = Math.max(20, t.n * t.area / t.w), top = this.h / 2 - span; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs); gl.viewport(0, 0, W, Hh); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, Hh - y1, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, this.NONE); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); Gpu.use(this.pm, { ...cam, pool: [top, span, 0, t.n ? 1 : 0] }); this.scene(R); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fs); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fm); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.SCISSOR_TEST);
    if (Gpu.cv.width < w || Gpu.cv.height < h) { Gpu.cv.width = Math.max(Gpu.cv.width, w); Gpu.cv.height = Math.max(Gpu.cv.height, h); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.bindVertexArray(Gpu.none); const mid = t.n ? t.mean().map(v => v / 255) : [0, 0, 0];
    Gpu.use(this.pw, { ...cam, H, C, M: this.m, half3: [this.w / 2, this.h / 2, Z], glow: mid, foot: [this.w / 2 + 12, this.h / 2 + 27, Z + 12], box, dim, view4: [x0 / q, y0 / q, w / q, h / q], level: [top, span], none: this.NONE, time: R.time, size: t.s, steps: [20, 15, 11][Pace.level] }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); Gpu.rim(0, 0, w, h);
    c.save(); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(Gpu.cv, 0, Gpu.cv.height - h, w, h, x0 / q, y0 / q, w / q, h / q); c.restore();
    if (this.now % 240 === 0) for (const [k, m] of this.meshes) if (this.now - m.used > 200) this.gone(k); return true;
  },
  pace(fps) { this.slow = fps < 38 ? this.slow + 1 : 0; if (this.slow > 3 && this.ease > .3) { this.ease *= .7; this.slow = 0; } }      // kommt die Grafikkarte nicht nach, wird das Bild etwas gröber
};
