/* =====================================================================
   NASS  –  zeichnet Strahlen, Klumpen und Tropfen auf der Grafikkarte
   Jedes Stück Farbe ist eine weiche Kugel. Wo sich zwei berühren,
   fließen sie zusammen, wie echte Flüssigkeit mit Oberflächenspannung.
   Aus der Dicke entsteht die Rundung, aus der Rundung das Licht: Schatten,
   Leuchten auf der Rückseite und ein Fenster, das sich darin spiegelt.
   Kann ein Gerät das nicht, malt Stream.draw auf herkömmliche Weise.
   ===================================================================== */
const Wet = {
  N: 11, MOST: 9000, n: 0, calm: 0, on: false, key: '',
  // je Stück: Ort, Halbmesser quer und längs, Richtung, Malfarbe, Ferne, Gewicht
  VERT: `layout(location=0) in vec4 spot; layout(location=1) in vec4 ink; layout(location=2) in vec3 more; uniform vec3 area; out vec2 q; out vec4 col; out vec3 way;
    void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float s = sin(more.x), c = cos(more.x); vec2 e = q * (spot.zw + 1.), p = spot.xy + vec2(e.x * c - e.y * s, e.x * s + e.y * c); q *= (spot.zw + 1.) / spot.zw; gl_Position = vec4(p.x / area.x * 2. - 1., 1. - p.y / area.y * 2., 0, 1); col = ink; way = vec3(more.yz, min(spot.z, spot.w)); }`,
  FRAG: `in vec2 q; in vec4 col; in vec3 way; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
    void main() { float d = dot(q, q); if (d > 1.) discard; float w = (1. - d) * (1. - d) * way.y, m = w * w; m *= m; a = col * m; b = vec4(w, m, way.x * m, way.z * w); }`,
  LOOK: `uniform sampler2D A, B; uniform vec2 dot2, off; uniform float alpha, calm; out vec4 o;
    float Z(ivec2 p) { return sqrt(texelFetch(B, clamp(p, ivec2(0), textureSize(B, 0) - 1), 0).x) - .5; }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy + off); vec4 b = texelFetch(B, p, 0); if (b.x < .02) { o = vec4(0); return; }
      vec2 g = vec2(Z(p + ivec2(1, 0)) - Z(p - ivec2(1, 0)), Z(p - ivec2(0, 1)) - Z(p + ivec2(0, 1))) * .5; float z = sqrt(b.x) - .5, al = clamp(z / max(length(g), .004) + .5, 0., 1.); if (al <= 0.) { o = vec4(0); return; }
      float R = b.w / b.x * dot2.x, m = 1.; int e = int(clamp(R * calm + .5, 0., 14.));
      if (e > 1) { g *= .25; z *= .25; m = .25; for (int i = 0; i < 8; i++) { float t = float(i) * .7854; ivec2 s = ivec2(round(vec2(cos(t), sin(t)) * float(e))); float v = Z(p + s) + .5; z += v * .09375 - .046875; g += vec2(cos(t), -sin(t)) * v * .1875 / float(e); } }      // breiter getastet: die einzelnen Teilchen verschwinden, die Form bleibt
      vec3 n = normalize(vec3(-g * R * .62, sqrt(max(z, 0.)) + .06)); vec4 k = texelFetch(A, p, 0) / max(b.y, 1e-6); float far = b.z / max(b.y, 1e-6);
      vec3 c = wet(lively(light(k), .6), n, clamp(R / dot2.x / 9., 0., 1.)); c = mix(c, vec3(.13, .07, .3), far * .6); al *= alpha; o = vec4(c * al, al);
    }`,
  init() {
    if (this.bad || !Gpu.init()) return false; if (this.gen === Gpu.gen) return true; this.gen = Gpu.gen; this.key = ''; this.a = null; const gl = Gpu.gl;
    try { this.dots = Gpu.make(this.VERT, this.FRAG); this.look = Gpu.make(Gpu.QUAD, Gpu.LIGHT + this.LOOK); } catch (e) { console.warn('Nass: ' + e.message); this.bad = true; return false; }
    this.data = new Float32Array(this.N * this.MOST); this.vao = gl.createVertexArray(); this.buf = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    [[0, 4, 0], [1, 4, 16], [2, 3, 32]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, this.N * 4, at); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null); return true;
  },
  fit(w, h) {
    const key = w + ' ' + h; if (key === this.key) return; this.key = key; const gl = Gpu.gl; if (this.a) { gl.deleteTexture(this.a); gl.deleteTexture(this.b); gl.deleteFramebuffer(this.f); }
    this.w = w; this.h = h; this.a = Gpu.texture(w, h); this.b = Gpu.texture(w, h); this.f = Gpu.frame([this.a, this.b]);
  },
  put(x, y, a, b, turn, p, far = 0, weight = 1) {         // ein Stück Farbe; a quer, b längs
    if (this.n >= this.MOST) return; const m = Math.max(a, b) + 2, d = this.data, i = this.n++ * this.N; if (x - m < this.x0) this.x0 = x - m; if (x + m > this.x1) this.x1 = x + m; if (y - m < this.y0) this.y0 = y - m; if (y + m > this.y1) this.y1 = y + m;
    d[i] = x; d[i + 1] = y; d[i + 2] = a; d[i + 3] = b; d[i + 4] = p[0]; d[i + 5] = p[1]; d[i + 6] = p[2]; d[i + 7] = p[3]; d[i + 8] = turn; d[i + 9] = far; d[i + 10] = weight;
  },
  /* alles, was f zeichnet, fließt zu einer Fläche zusammen; clip: nur dort */
  batch(c, f, calm = 0) {
    if (this.on || !this.init()) { this.calm = Math.max(this.calm, calm); f(); return; } this.on = true; this.calm = calm; this.n = 0; this.x0 = this.y0 = 1e9; this.x1 = this.y1 = -1e9; try { f(); } finally { this.on = false; } if (!this.n) return;
    const gl = Gpu.gl, z = c.getTransform().a || 1, q = Gpu.zoom(z, c.canvas.width / z, c.canvas.height / z), x0 = Math.max(0, Math.floor(this.x0 * q)), y0 = Math.max(0, Math.floor(this.y0 * q)); this.fit(Math.ceil(c.canvas.width / z * q), Math.ceil(c.canvas.height / z * q)); const w = Math.min(this.w, Math.ceil(this.x1 * q)) - x0, h = Math.min(this.h, Math.ceil(this.y1 * q)) - y0; if (w < 1 || h < 1) return;
    const low = this.h - y0 - h; gl.disable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, low, w, h); gl.viewport(0, 0, this.w, this.h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * this.N); Gpu.use(this.dots, { area: [this.w / q, this.h / q, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.disable(gl.BLEND); gl.bindVertexArray(Gpu.none); if (Gpu.slow) { this.strips(c, q, x0, y0, w, h, low); return; } const to = Gpu.area(this.w, this.h, x0, y0, w, h); gl.scissor(...to.at); Gpu.use(this.look, { off: to.off, A: this.a, B: this.b, dot2: [q, 0], alpha: 1, calm: this.calm }); gl.drawArrays(gl.TRIANGLES, 0, 3); Gpu.rim(...to.at);
    c.drawImage(...to.from, x0 / q, y0 / q, w / q, h / q);
  },
  /* Wo das Kopieren teuer ist: Spalten ohne Farbe weglassen, die übrigen dicht nebeneinander legen, einmal holen und dann verteilen */
  strips(c, q, x0, y0, w, h, low) {
    const gl = Gpu.gl, B = 24, d = this.data, on = this.cols && this.cols.length > this.w / B + 2 ? this.cols.fill(0) : (this.cols = new Uint8Array(Math.ceil(this.w / B) + 4)); for (let i = 0; i < this.n; i++) { const k = i * this.N, m = Math.max(d[k + 2], d[k + 3]) + 2; for (let e = Math.max(0, Math.floor((d[k] - m) * q / B)), z = Math.min(on.length - 1, Math.floor((d[k] + m) * q / B)); e <= z; e++) on[e] = 1; }
    const list = []; let sum = 0; for (let e = 0; e < on.length; e++) if (on[e]) { let z = e; while (on[z + 1]) z++; const a = Math.max(x0, e * B), b = Math.min(x0 + w, (z + 1) * B); if (b > a) { list.push([a, b - a, sum]); sum += b - a + 8; } e = z; } if (!list.length) return;
    const to = Gpu.area(this.w, this.h, 0, y0, sum, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    for (const [a, b, at] of list) { gl.viewport(at - a, -low, this.w, this.h); gl.scissor(at, 0, b, h); Gpu.use(this.look, { off: [a - at, low], A: this.a, B: this.b, dot2: [q, 0], alpha: 1, calm: this.calm }); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.SCISSOR_TEST);
    const v = this.keep || (this.keep = document.createElement('canvas')), g = v.getContext('2d'); if (v.width < sum || v.height < h) { v.width = Math.max(v.width, sum); v.height = Math.max(v.height, h); } g.clearRect(0, 0, sum, h); g.drawImage(...to.from, 0, 0, sum, h); for (const [a, b, at] of list) c.drawImage(v, at, 0, b, h, a / q, y0 / q, b / q, h / q);
  }
};
