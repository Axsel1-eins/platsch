/* =====================================================================
   FARBE AUF DER GRAFIKKARTE  –  zeichnet einen Tank (tank.js)
   Die Teilchen sagen nur, wo Wasser ist und wohin es strömt. Die Farbe
   selbst liegt als feines Bild darüber und wird von der Strömung
   mitgezogen. So entstehen lange, glatte Schlieren mit klaren Kanten,
   egal wie groß die Teilchen sind. Gemischt wird in Malfarben (rot, gelb,
   blau und ihr Höchstwert), erst zum Schluss wird daraus Licht.
   Kann ein Gerät das nicht, zeichnet Tank.paint auf herkömmliche Weise.
   ===================================================================== */
const Gpu = {
  ok: null, gl: null, cv: null, gen: 0,
  HEAD: '#version 300 es\nprecision highp float; precision highp sampler2D;\n',
  QUAD: 'out vec2 uv; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; uv = q; gl_Position = vec4(q * 2. - 1., 0, 1); }',
  // Gemeinsames Licht für alles Flüssige: light macht aus Malfarbe Licht, lively hält sie leuchtend, wet gibt ihr Rundung und Glanz (n zeigt aus der Haut heraus, flach = 0, 0, 1)
  LIGHT: `vec3 light(vec4 c) {
      float lo = min(c.x, min(c.y, c.z)), hi = max(c.x, max(c.y, c.z)), up = hi - lo < 1e-4 ? 1. : max(1., (c.w - lo) / (hi - lo)); vec3 q = (c.xyz - lo) * up;
      float top = max(q.x, max(q.y, q.z)), m = min(q.y, q.z); vec3 l = vec3(q.x + q.y - m, q.y + m, 2. * (q.z - m)); float s = max(l.x, max(l.y, l.z)) / max(top, 1e-5); s = s > 0. ? s : 1.; return clamp(l / s + 1. - min(1., top + lo), 0., 1.);
    }
    vec3 lively(vec3 c, float k) { float lo = .8 * min(c.r, min(c.g, c.b)), hi = max(c.r, max(c.g, c.b)); return mix(c, clamp((c - lo) * .965 / max(.05, hi - lo), 0., 1.), k); }
    vec3 wet(vec3 c, vec3 n, float k) {
      float l = dot(n, vec3(-.395, -.677, .621)), rim = 1. - n.z; vec3 deep = c * c * .5 + c * .13 + vec3(.012, 0., .035);
      vec3 o = l < .621 ? mix(deep, c, smoothstep(-.5, .621, l)) : c + (1. - c) * .2 * (l - .621) / .379;
      o += c * (.62 * k) * smoothstep(.2, .85, rim) * smoothstep(.25, .95, dot(n.xy, vec2(.5, .866)));            // Licht geht hindurch und sammelt sich auf der Rückseite
      vec3 r = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.), room = mix(vec3(.12, .06, .3), vec3(.87, .91, 1.), smoothstep(.35, -.95, r.y)); o = mix(o, room, (.05 + .7 * pow(rim, 3.)) * smoothstep(.01, .2, rim));
      float w1 = smoothstep(-.78, -.66, r.x) * smoothstep(-.3, -.42, r.x) * smoothstep(-.93, -.8, r.y) * smoothstep(.34, .1, r.y), w2 = smoothstep(.62, .72, r.x) * smoothstep(.9, .8, r.x) * smoothstep(-.6, -.3, r.y) * smoothstep(.6, .3, r.y), w3 = smoothstep(-.86, -.74, r.y) * smoothstep(-.46, -.6, r.y) * smoothstep(.5, .2, abs(r.x));
      return mix(o, vec3(1.), (.86 * w1 + .22 * w2 + .5 * w3 * (1. - w1)) * smoothstep(-.1, .15, r.z) * (.55 + .45 * k));
    }
  `,
  // Jedes Teilchen streut seine Farbe weich in die Umgebung: a = Farbe mal Gewicht, b = Gewicht, Anteil frischer Farbe, enger Kern für einzelne Tropfen (egg: verschieden groß und in Flugrichtung gestreckt)
  DOTS: `layout(location=0) in float ax; layout(location=1) in float ay; layout(location=2) in float ar; layout(location=3) in float ag; layout(location=4) in float ab; layout(location=5) in float at; layout(location=6) in float aa; layout(location=7) in float au; layout(location=8) in float av;
    uniform vec4 box; uniform vec3 dot3; out vec4 col; out float fresh; flat out vec4 egg;
    void main() { vec2 q = (vec2(ax, ay) - box.xy) / box.zw; gl_Position = vec4(q * 2. - 1., 0, 1); gl_PointSize = dot3.x; col = vec4(ar, ag, ab, at); fresh = clamp(1. - (dot3.y - aa) / .3, 0., 1.);
      float v = length(vec2(au, av)), k = 1. + min(1.1, v / 420.), r = .62 + .75 * pow(fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453), 2.); egg = vec4(v > 1. ? vec2(au, av) / v : vec2(0, 1), 1. / (r * k), sqrt(k) / r); }`,
  DOTF: `uniform vec3 dot3; in vec4 col; in float fresh; flat in vec4 egg; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
    void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; float w = (1. - d) * (1. - d), u = dot(q, egg.xy) * egg.z, z = dot(q, vec2(-egg.y, egg.x)) * egg.w, e = max(0., 1. - (u * u + z * z) * dot3.z); float m = w * w; a = col * m; b = vec4(w, fresh * m, e * e, m); }`,
  // Strömung zieht die Farbe mit; geschärfte Abtastung (Catmull-Rom), begrenzt auf die Nachbarn, damit nichts überschwingt
  FLOW: `uniform sampler2D D, V, A, B; uniform vec2 dim, texel; uniform vec4 box, grid; uniform float dt, melt, part; in vec2 uv; out vec4 o;
    vec2 vel(vec2 p) { return texture(V, (p - grid.xy) / grid.zw).xy; }
    vec4 fine(vec2 u) {
      vec2 s = u / texel, c = floor(s - .5) + .5, f = s - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, p0 = (c - 1.) * texel, p3 = (c + 2.) * texel, pm = (c + w2 / w12) * texel;
      vec4 r = texture(D, vec2(pm.x, p0.y)) * w12.x * w0.y + texture(D, vec2(p0.x, pm.y)) * w0.x * w12.y + texture(D, pm) * w12.x * w12.y + texture(D, vec2(p3.x, pm.y)) * w3.x * w12.y + texture(D, vec2(pm.x, p3.y)) * w12.x * w3.y;
      r /= w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
      ivec2 i = ivec2(c - .5), m = textureSize(D, 0) - 1; vec4 a = texelFetch(D, clamp(i, ivec2(0), m), 0), b = texelFetch(D, clamp(i + ivec2(1, 0), ivec2(0), m), 0), e = texelFetch(D, clamp(i + ivec2(0, 1), ivec2(0), m), 0), g = texelFetch(D, clamp(i + 1, ivec2(0), m), 0);
      if (min(min(a.w, b.w), min(e.w, g.w)) < .99) return vec4(0);                                    // ein Nachbar ohne Farbe: nicht verdünnen, sondern neu holen
      return clamp(r, min(min(a, b), min(e, g)), max(max(a, b), max(e, g)));
    }
    void main() {
      vec2 p = uv * dim, h = p - vel(p) * dt * .5, q = clamp((p - vel(h) * dt) / dim, texel * .5, 1. - texel * .5); vec4 d = fine(q);
      if (melt > 0. && d.w > .5) { vec2 k = texel * 1.6; vec4 e = .25 * (texture(D, q + vec2(k.x, 0)) + texture(D, q - vec2(k.x, 0)) + texture(D, q + vec2(0, k.y)) + texture(D, q - vec2(0, k.y))); if (min(min(texture(D, q + k * 1.5).w, texture(D, q - k * 1.5).w), min(texture(D, q + vec2(k.x, -k.y) * 1.5).w, texture(D, q + vec2(-k.x, k.y) * 1.5).w)) > .99) d = mix(d, e, melt); }
      if (part > 0. && d.w > .99) {                        // wie Öl und Wasser: Fein vermischt es sich, aber breite, blass gewordene Schlieren werden wieder kräftig. So wird das Becken nie einfarbig.
        vec2 k = 3. / dim, g = 26. / dim, x = vec2(.7071, -.7071); vec4 n = vec4(0), m = vec4(0);
        n += texture(D, q + vec2(k.x, 0)) + texture(D, q - vec2(k.x, 0)) + texture(D, q + vec2(0, k.y)) + texture(D, q - vec2(0, k.y));
        m += texture(D, q + vec2(g.x, 0)) + texture(D, q - vec2(g.x, 0)) + texture(D, q + vec2(0, g.y)) + texture(D, q - vec2(0, g.y)) + texture(D, q + g * x.xx) + texture(D, q - g * x.xx) + texture(D, q + g * x.xy) + texture(D, q - g * x.xy);
        if (n.w > 3.96 && m.w > 7.92) { vec3 e = n.xyz * .25 - m.xyz * .125; e -= (e.x + e.y + e.z) / 3.; float h = length(e); d.xyz = clamp(d.xyz + e * smoothstep(.004, .02, h) * (1. - smoothstep(.1, .22, h)) * part * dt, 0., 1.); }
      }
      vec2 c = (p - box.xy) / box.zw; vec4 b = texture(B, c), a = texture(A, c) / max(b.w, 1e-5); a.w += 1.; float have = step(1e-4, b.w);
      float good = step(.99, d.w), young = b.w > 1e-4 ? b.y / b.w : 0.;                    // d.w unter 1: hier war noch nie Farbe
      o = have > .5 ? mix(a, d, good * (1. - .55 * smoothstep(.12, .8, young))) : d * good;
    }`,
  // glättet die Dichte: Aus ihr kommt die Rundung, sonst glitzert jedes Teilchen einzeln
  CALM: `uniform sampler2D B; uniform vec2 dim, way; uniform vec4 box; uniform float size, first; in vec2 uv; out vec4 o;
    float at(vec2 p) {
      p = abs(p); p = dim - abs(dim - p); vec2 k = 1. / box.zw; float w = texture(B, (p - box.xy) * k).x; if (first < .5) return w; float r = 2.2 * size;             // an der Wand gespiegelt, sonst wirkt das Wasser dort dünn
      if (p.x < r) w += texture(B, (vec2(-p.x, p.y) - box.xy) * k).x; if (p.x > dim.x - r) w += texture(B, (vec2(2. * dim.x - p.x, p.y) - box.xy) * k).x; if (p.y < r) w += texture(B, (vec2(p.x, -p.y) - box.xy) * k).x; if (p.y > dim.y - r) w += texture(B, (vec2(p.x, 2. * dim.y - p.y) - box.xy) * k).x; return w;
    }
    void main() { vec2 p = box.xy + uv * box.zw; float s = at(p) * .268; for (int i = 1; i < 5; i++) { float k = float(i) * .5; s += (at(p + way * size * k) + at(p - way * size * k)) * .268 * exp(-k * k * .9); } o = vec4(s); }`,
  LOOK: `uniform sampler2D S, D, A, B; uniform vec2 dim, down; uniform vec4 box, core, base, amp; uniform vec3 deep; uniform float size, cut, vivid, soft; in vec2 uv; out vec4 o;
    vec4 B1(vec2 p) { return texture(B, (p - box.xy) / box.zw); }
    float gap(vec2 p) { vec2 q = abs(p - core.xy) - vec2(core.z, 0.); return length(max(q, 0.)) - core.w; }
    vec2 F(vec2 p) {                                       // Dichte und einzelne Tropfen; an der Wand gespiegelt, sonst wirkt das Wasser dort dünn
      vec4 b = B1(p); float w = b.x, r = 2.2 * size;
      if (p.x < r) w += B1(vec2(-p.x, p.y)).x; if (p.x > dim.x - r) w += B1(vec2(2. * dim.x - p.x, p.y)).x; if (p.y < r) w += B1(vec2(p.x, -p.y)).x; if (p.y > dim.y - r) w += B1(vec2(p.x, 2. * dim.y - p.y)).x;
      if (core.w > 0.) w *= 1. + 1.2 * smoothstep(-r * .8, 0., gap(p)); return vec2(w, b.z);
    }
    float high(vec2 p) { vec2 q = (p - box.xy) / box.zw; float s = texture(S, q).x; return clamp(max((s - .7) / 2.8, (texture(B, q).z - .42) * 1.5 * (1. - smoothstep(.5, 1.5, s))), 0., 1.); }      // 0 am Rand, 1 mitten im Wasser; ein einzelner Tropfen zählt nur, wo er allein ist
    void main() {
      vec2 p = vec2(uv.x, 1. - uv.y) * dim, w = F(p); float s = texture(S, (p - box.xy) / box.zw).x, f = max((mix(w.x, s, soft) - cut) / 1.4, max((w.y - .42) * .9 * (1. - .7 * smoothstep(.6, 1.6, s)), (s - 1.15) * .8)), px = f / max(fwidth(f), 1e-5), al = clamp(px + .5, 0., 1.); if (al <= 0.) { o = vec4(0); return; }
      vec4 d = texture(D, p / dim), a = texture(A, (p - box.xy) / box.zw) / max(B1(p).w, 1e-5); d = d.w > .97 ? vec4(d.xyz, d.w - 1.) : a;
      vec3 c = lively(light(d), vivid);                                       // leuchtend statt braun oder beige
      if (base.w > 0.) c = mix(c, base.xyz + amp.xyz * sin(p.x / dim.x * 9. + amp.w), base.w);
      float t = high(p), e = size * .5, in1 = dot(p - dim * .5, down); vec3 n = vec3(0, 0, 1);
      if (t < 1.) { vec2 g = vec2(high(p + vec2(e, 0)) - high(p - vec2(e, 0)), high(p + vec2(0, e)) - high(p - vec2(0, e))) / (2. * e); n = normalize(vec3(-g * size * 2.4 * (1. - t), sqrt(1. - (1. - t) * (1. - t)) + .05)); }
      c = mix(c, vec3(.06, .015, .17), deep.z * smoothstep(deep.x, deep.y, in1)); o = vec4(wet(c, n, 1.) * al, al);
    }`,
  init() {
    if (this.ok !== null) return this.ok;
    this.ok = false;
    try {
      const old = this.cv, cv = this.cv = old || document.createElement('canvas'), gl = this.gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return false;
      if (!old) cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; Room.lost(); }); if (!old) cv.addEventListener('webglcontextrestored', () => { this.gen++; this.ok = null; });         // so lange übernimmt die einfache Zeichnung, danach wird alles neu angelegt
      const make = (v, f) => {
        const p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, this.HEAD + text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i).name; at[u] = gl.getUniformLocation(p, u); } return { p, at };
      };
      this.dots = make(this.DOTS, this.DOTF); this.flow = make(this.QUAD, this.FLOW); this.calm = make(this.QUAD, this.CALM); this.look = make(this.QUAD, this.LIGHT + this.LOOK); this.make = make;
      this.none = gl.createVertexArray(); this.ok = gl.getError() === gl.NO_ERROR;
      const t = this.texture(8, 8), f = this.frame([t]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false; gl.deleteFramebuffer(f); gl.deleteTexture(t);
    } catch (e) { this.ok = false; console.warn('Ohne Grafikkarte: ' + e.message); }
    return this.ok;
  },
  texture(w, h, two) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, two ? gl.RG16F : gl.RGBA16F, w, h, 0, two ? gl.RG : gl.RGBA, gl.FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  },
  frame(list) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); list.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; },
  rim(x, y, w, h) {                                      // leerer Rand um das fertige Bild, sonst schimmern beim Verkleinern Reste vom Bild davor herein
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); for (const q of [[x - 4, y - 4, w + 8, 4], [x - 4, y + h, w + 8, 4], [x - 4, y, 4, h], [x + w, y, 4, h]]) { gl.scissor(...q); gl.clear(gl.COLOR_BUFFER_BIT); } gl.disable(gl.SCISSOR_TEST);
  },
  use(q, set) { const gl = this.gl; gl.useProgram(q.p); let unit = 0; for (const k of Object.keys(set)) { const v = set[k], at = q.at[k]; if (at === undefined) continue; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at, unit++); } else if (typeof v === 'number') gl.uniform1f(at, v); else gl['uniform' + v.length + 'fv'](at, v); } }
};

/* Das Farbbild eines Tanks */
class Dye {
  constructor(tank) { this.t = tank; this.key = ''; this.at = 0; }
  fit() {
    const t = this.t, gl = Gpu.gl, key = [t.w, t.h, t.s, t.cap, t.W, t.H, t.sharp, Gpu.gen].join();
    if (key === this.key) return; this.key = key; if (this.gen === Gpu.gen) this.free(); this.gen = Gpu.gen;
    this.M = t.s * 2.4; this.k = Math.min(1, 3.4 / t.s); this.CW = Math.ceil((t.w + 2 * this.M) * this.k); this.CH = Math.ceil((t.h + 2 * this.M) * this.k);
    this.FW = Math.ceil(t.w * t.sharp); this.FH = Math.ceil(t.h * t.sharp);
    this.a = Gpu.texture(this.CW, this.CH); this.b = Gpu.texture(this.CW, this.CH); this.coat = Gpu.frame([this.a, this.b]); this.s = [0, 1].map(() => Gpu.texture(this.CW, this.CH, true)); this.fs = this.s.map(q => Gpu.frame([q])); this.v = Gpu.texture(t.W, t.H, true); this.vel = new Float32Array(t.W * t.H * 2);
    this.d = [0, 1].map(() => Gpu.texture(this.FW, this.FH)); this.fd = this.d.map(q => { const f = Gpu.frame([q]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return f; });
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.buf = ['x', 'y', 'r', 'ye', 'b', 'top', 'age', 'vx', 'vy'].map((name, i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, t.cap * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 1, gl.FLOAT, false, 0, 0); return [name, b]; });
    gl.bindVertexArray(null);
  }
  free() { const gl = Gpu.gl; if (!this.d) return; for (const q of [this.a, this.b, this.v, ...this.s, ...this.d]) gl.deleteTexture(q); for (const q of [this.coat, ...this.fs, ...this.fd]) gl.deleteFramebuffer(q); for (const q of this.buf) gl.deleteBuffer(q[1]); gl.deleteVertexArray(this.vao); this.d = null; }
  clear() { if (!this.d) return; const gl = Gpu.gl; for (const f of this.fd) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
  stream() {                                              // Geschwindigkeit je Zelle, über den Rand des Wassers hinaus fortgesetzt
    const { W, H, u, v, wu, wv } = this.t, o = this.vel, N = W * H, ok = this.ok && this.ok.length === N ? this.ok : (this.ok = new Uint8Array(N)); ok.fill(0);
    for (let c = 0; c < N; c++) { const r = c % W < W - 1 ? c + 1 : c, d = c + W < N ? c + W : c, a = wu[c] > 0, b = wu[r] > 0, e = wv[c] > 0, f = wv[d] > 0; o[2 * c] = a && b ? (u[c] + u[r]) / 2 : a ? u[c] : b ? u[r] : 0; o[2 * c + 1] = e && f ? (v[c] + v[d]) / 2 : e ? v[c] : f ? v[d] : 0; if (a || b || e || f) ok[c] = 1; }
    for (let turn = 2; turn < 4; turn++) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const c = j * W + i; if (ok[c]) continue; let n = 0, x = 0, y = 0; for (const q of [c - 1, c + 1, c - W, c + W]) if (ok[q] && ok[q] < turn) { n++; x += o[2 * q]; y += o[2 * q + 1]; }
      if (n) { o[2 * c] = x / n; o[2 * c + 1] = y / n; ok[c] = turn; }
    }
  }
  refresh() {                                             // Dichte, Strömung und Farbe auf den neuesten Stand bringen
    const t = this.t, gl = Gpu.gl, dt = Math.min(.05, t.time - this.at), n = t.n && t.n + t.mirror; this.fit();
    const box = this.box = [-this.M, -this.M, t.w + 2 * this.M, t.h + 2 * this.M], dim = [t.w, t.h]; gl.disable(gl.DEPTH_TEST);
    if (dt > 0 || t.fresh) {
      this.at = t.time; t.fresh = false; gl.bindVertexArray(this.vao);
      for (const [k, b] of this.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, t[k], 0, n); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.coat); gl.viewport(0, 0, this.CW, this.CH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      Gpu.use(Gpu.dots, { box: [t.X + box[0], t.Y + box[1], box[2], box[3]], dot3: [4.4 * t.s * this.k, t.time, 4.84] }); if (n) gl.drawArrays(gl.POINTS, 0, n);
      gl.disable(gl.BLEND); gl.bindVertexArray(Gpu.none); this.stream();
      for (const i of [0, 1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs[i]); Gpu.use(Gpu.calm, { B: i ? this.s[0] : this.b, dim, box, way: i ? [0, 1] : [1, 0], size: t.s, first: 1 - i }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.W, t.H, gl.RG, gl.FLOAT, this.vel);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fd[1]); gl.viewport(0, 0, this.FW, this.FH);
      Gpu.use(Gpu.flow, { D: this.d[0], V: this.v, A: this.a, B: this.b, dim, texel: [1 / this.FW, 1 / this.FH], box, grid: [t.gx0 - t.X, t.gy0 - t.Y, t.W * t.C, t.H * t.C], dt, melt: clamp(t.melt || 0, 0, .8), part: t.part }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.d.reverse(); this.fd.reverse();
    }
  }
  /* c: Zeichenfläche in Bildpunkten. look: shade 0–1 Tiefe, gx und gy Richtung nach unten, base Grundfarbe eines Skins */
  draw(c, alpha, look) {
    this.refresh(); const t = this.t, gl = Gpu.gl, box = this.box, dim = [t.w, t.h];
    const q = Math.min(view.dpr, look.fine || 2), w = Math.round(t.w * q), h = Math.round(t.h * q), l = Math.hypot(look.gx, look.gy) || 1, ux = look.gx / l, uy = look.gy / l, far = (Math.abs(ux) * t.w + Math.abs(uy) * t.h) / 2, span = Math.max(20, t.n * t.area / (Math.abs(uy) * t.w + Math.abs(ux) * t.h + 1));
    if (Gpu.cv.width < w || Gpu.cv.height < h) { Gpu.cv.width = Math.max(Gpu.cv.width, w); Gpu.cv.height = Math.max(Gpu.cv.height, h); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.bindVertexArray(Gpu.none);
    const base = look.base || [0, 0, 0], amp = look.amp || [0, 0, 0, 0], r = t.core;
    Gpu.use(Gpu.look, { S: this.s[1], soft: look.soft === undefined ? .55 : look.soft, D: this.d[0], A: this.a, B: this.b, dim, down: [ux, uy], box, core: r ? [r.x - t.X, r.y - t.Y, r.w, r.r] : [0, 0, 0, 0], base: [...base.map(v => v / 255), look.base ? look.tint || .62 : 0], amp: [amp[0] / 255, amp[1] / 255, amp[2] / 255, amp[3]], deep: [far - span, far, look.shade || 0], size: t.s, cut: look.cut || 1.9, vivid: look.base ? 0 : t.vivid }); gl.drawArrays(gl.TRIANGLES, 0, 3); Gpu.rim(0, 0, w, h);
    t.copy = [Gpu.cv, 0, Gpu.cv.height - h, w, h]; c.save(); c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(Gpu.cv, 0, Gpu.cv.height - h, w, h, t.X, t.Y, t.w, t.h); c.restore();
  }
}
