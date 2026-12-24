/* =====================================================================
   FARBE AUF DER GRAFIKKARTE  –  zeichnet einen Tank (tank.js)
   Die Teilchen sagen nur, wo Wasser ist und wohin es strömt. Die Farbe
   selbst liegt als feines Bild darüber und wird von der Strömung
   mitgezogen. So entstehen lange, glatte Schlieren mit klaren Kanten,
   egal wie groß die Teilchen sind. Gemischt wird in Malfarben (rot, gelb,
   blau und ihr Höchstwert), erst zum Schluss wird daraus Licht.
   Tanks mit mehreren Stoffen (kinds) haben ein zweites Bild: wie viel Farbe
   im Wasser gelöst ist und wo es schäumt. Wasser lässt Licht durch, Öl ist
   golden und wölbt sich, wo es an Wasser grenzt.
   Kann ein Gerät das nicht, zeichnet Tank.paint auf herkömmliche Weise.
   ===================================================================== */
const Gpu = {
  ok: null, gl: null, cv: null, gen: 0,
  HEAD: '#version 300 es\nprecision highp float; precision highp sampler2D;\n',
  QUAD: 'out vec2 uv; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; uv = q; gl_Position = vec4(q * 2. - 1., 0, 1); }',
  /* Lichtnetz: Wellen biegen das Licht. Ein feines Gitter wird so verschoben, wie sie es ablenken; je enger es zusammenrückt, desto heller wird es dort. Das Bild lässt sich nahtlos kacheln */
  NET: 512,
  NETV: `uniform float time, power; uniform int N; out vec2 a;
    void main() { int c = gl_VertexID / 6, k = gl_VertexID % 6; vec2 g = vec2(c % N, c / N) + vec2(k == 1 || k == 2 || k == 4, k == 2 || k == 4 || k == 5), p = g / float(N) * 1.5 - .25, d = vec2(0); a = p;
      vec2 w[10] = vec2[10](vec2(1, 2), vec2(2, -1), vec2(-2, 2), vec2(3, 1), vec2(-1, 3), vec2(3, -2), vec2(1, -4), vec2(4, 2), vec2(-3, -3), vec2(0, 5));
      for (int i = 0; i < 10; i++) { float f = float(i), l = length(w[i]); d += w[i] / (l * l) * cos(6.2831853 * dot(w[i], p) + time * (.55 + .28 * l) * (i % 2 > 0 ? 1. : -1.) + f * 2.1); } gl_Position = vec4((p + d * power) * 2. - 1., 0, 1); }`,
  NETF: `in vec2 a; uniform float dim; out vec4 o; void main() { vec2 x = dFdx(a), y = dFdy(a); o = vec4(min(abs(x.x * y.y - x.y * y.x) * dim * dim, 14.) * .25); }`,
  // Gemeinsames Licht für alles Flüssige: light macht aus Malfarbe Licht, lively hält sie leuchtend, wet gibt ihr Rundung und Glanz (n zeigt aus der Haut heraus, flach = 0, 0, 1)
  LIGHT: `vec3 light(vec4 c) {
      float lo = min(c.x, min(c.y, c.z)), hi = max(c.x, max(c.y, c.z)), up = hi - lo < 1e-4 ? 1. : max(1., (c.w - lo) / (hi - lo)); vec3 q = (c.xyz - lo) * up;
      float top = max(q.x, max(q.y, q.z)), m = min(q.y, q.z); vec3 l = vec3(q.x + q.y - m, q.y + m, 2. * (q.z - m)); float s = max(l.x, max(l.y, l.z)) / max(top, 1e-5); s = s > 0. ? s : 1.; return clamp(l / s + 1. - min(1., top + lo), 0., 1.);
    }
    vec3 lively(vec3 c, float k) { float lo = .8 * min(c.r, min(c.g, c.b)), hi = max(c.r, max(c.g, c.b)); return mix(c, clamp((c - lo) * .965 / max(.05, hi - lo), 0., 1.), k); }
    float shine(vec3 n) {                                  // Fenster und Leuchte, die sich in einer gewölbten Haut spiegeln
      vec3 r = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.); float w1 = smoothstep(-.78, -.66, r.x) * smoothstep(-.3, -.42, r.x) * smoothstep(-.93, -.8, r.y) * smoothstep(.34, .1, r.y), w3 = smoothstep(-.86, -.74, r.y) * smoothstep(-.46, -.6, r.y) * smoothstep(.5, .2, abs(r.x)); return (.9 * w1 + .5 * w3 * (1. - w1)) * smoothstep(-.1, .15, r.z);
    }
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
  DOTS: `layout(location=0) in float ax; layout(location=1) in float ay; layout(location=2) in float ar; layout(location=3) in float ag; layout(location=4) in float ab; layout(location=5) in float at; layout(location=6) in float aa; layout(location=7) in float au; layout(location=8) in float av; layout(location=14) in float ax0;
    
    #ifdef STUFF
    layout(location=9) in float aw; layout(location=10) in float ao; layout(location=11) in float am; layout(location=12) in float as; layout(location=13) in float ah; layout(location=15) in float aj; out vec4 kind;
    #endif
    uniform vec4 box; uniform vec3 dot3; out vec4 col; out float fresh; flat out vec4 egg;
    void main() { vec2 q = (vec2(ax, ay) - box.xy) / box.zw; gl_Position = vec4(q * 2. - 1., 0, 1); gl_PointSize = dot3.x; col = vec4(ar, ag, ab, at); fresh = clamp(1. - (dot3.y - aa) / .3, 0., 1.);
      float v = length(vec2(au, av)), k = 1. + min(1.1, v / 420.), r = .62 + .75 * pow(ax0, 2.); 
      #ifdef STUFF
      kind = vec4(aw, ao, min(am, 1.), am > 1.5 ? clamp(ah / 1100., .3, 1.) : 0.); if (as > 0. || aj > 0.) { gl_Position = vec4(3, 3, 3, 1); gl_PointSize = 1.; }                  // Sand (GRITF) und Pudding (Mold) werden für sich gezeichnet
      #endif
      egg = vec4(v > 1. ? vec2(au, av) / v : vec2(0, 1), 1. / (r * k), sqrt(k) / r); }`,
  DOTF: `uniform vec3 dot3; in vec4 col; in float fresh; flat in vec4 egg; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
    #ifdef STUFF
    in vec4 kind; layout(location=2) out vec4 k;
    #endif
    void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; float w = (1. - d) * (1. - d), u = dot(q, egg.xy) * egg.z, z = dot(q, vec2(-egg.y, egg.x)) * egg.w, e = max(0., 1. - (u * u + z * z) * dot3.z); float m = w * w; 
      #ifdef STUFF
      m *= (1. - kind.y) * (1. - kind.z); k = vec4(w * kind.y, kind.x * m, w * kind.z, w * kind.w);                  // Öl und Honig: wie viel hier ist; Wasser: wie klar es ist; w: Hitze der Lava
      #endif
      a = col * m; b = vec4(w, fresh * m, e * e, m); }`,
  // Strömung zieht die Farbe mit; geschärfte Abtastung (Catmull-Rom), begrenzt auf die Nachbarn, damit nichts überschwingt
  FLOW: `uniform sampler2D D, V, A, B; uniform vec2 dim, texel; uniform vec4 box, grid; uniform float dt, melt, part, soak, tint, quick, heal, pure, lone0; in vec2 uv; layout(location=0) out vec4 o;
    #ifdef STUFF
    uniform sampler2D E, K; layout(location=1) out vec4 o2;      // E: wie viel Farbe gelöst ist, Schaum
    #endif
    vec2 vel(vec2 p) { return texture(V, (p - grid.xy) / grid.zw).xy; }
    vec4 fine(sampler2D D, vec2 u) {
      vec2 s = u / texel, c = floor(s - .5) + .5, f = s - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, p0 = (c - 1.) * texel, p3 = (c + 2.) * texel, pm = (c + w2 / w12) * texel;
      vec4 r = texture(D, vec2(pm.x, p0.y)) * w12.x * w0.y + texture(D, vec2(p0.x, pm.y)) * w0.x * w12.y + texture(D, pm) * w12.x * w12.y + texture(D, vec2(p3.x, pm.y)) * w3.x * w12.y + texture(D, vec2(pm.x, p3.y)) * w12.x * w3.y;
      r /= w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
      ivec2 i = ivec2(c - .5), m = textureSize(D, 0) - 1; vec4 a = texelFetch(D, clamp(i, ivec2(0), m), 0), b = texelFetch(D, clamp(i + ivec2(1, 0), ivec2(0), m), 0), e = texelFetch(D, clamp(i + ivec2(0, 1), ivec2(0), m), 0), g = texelFetch(D, clamp(i + 1, ivec2(0), m), 0);
      if (min(min(a.w, b.w), min(e.w, g.w)) < .99) return vec4(0);                                    // ein Nachbar ohne Farbe: nicht verdünnen, sondern neu holen
      return clamp(r, min(min(a, b), min(e, g)), max(max(a, b), max(e, g)));
    }
    void main() {
      vec2 p = uv * dim, h = p - vel(p) * dt * .5, q = clamp((p - vel(h) * dt) / dim, texel * .5, 1. - texel * .5); vec4 d = fine(D, q);
      #ifdef STUFF
      vec4 e2 = fine(E, q); if (d.w > .5 && e2.w > .5) {     // Farbe löst sich im Wasser: je dünner sie schon ist, desto schneller verschwimmt sie
        vec2 k = texel * 1.5, i = vec2(k.x, 0), j = vec2(0, k.y); vec4 a1 = texture(D, q + i), a2 = texture(D, q - i), a3 = texture(D, q + j), a4 = texture(D, q - j); if (min(min(a1.w, a2.w), min(a3.w, a4.w)) > .99) { vec4 b1 = .25 * (texture(E, q + i) + texture(E, q - i) + texture(E, q + j) + texture(E, q - j)); float h = clamp(soak * (1.1 - b1.x) + melt, 0., .9); d = mix(d, .25 * (a1 + a2 + a3 + a4), h); e2 = mix(e2, b1, h); }
        float g = 1. + tint * dt * (1. - e2.x) * smoothstep(.01, .03, e2.x); if (heal > 0.) { float t = max(d.x, max(d.y, d.z)); if (t > 1e-4) { vec3 w = d.xyz / t; d.xyz *= 1. + (g - 1.) * w * w; } } else d.xyz *= g; d.w = 1. + (d.w - 1.) * g; e2.x *= g;      // ein wenig Farbe färbt viel Wasser, und dabei setzt sich die kräftigste durch
        if (heal > 0.) { float lo = min(d.x, min(d.y, d.z)), hi = max(d.x, max(d.y, d.z)); if (hi > .01) { float k = min(1., pure * dt), t = lo * k; d.xyz = min(vec3(1.), (d.xyz - t) * (hi + max(0., d.w - 1. - hi) * k) / max(hi - t, 1e-4)); } }      // gegen Braun und gegen Blässe, wie Tank.clear
      }
      #else
      if (melt > 0. && d.w > .5) { vec2 k = texel * 1.6; vec4 e = .25 * (texture(D, q + vec2(k.x, 0)) + texture(D, q - vec2(k.x, 0)) + texture(D, q + vec2(0, k.y)) + texture(D, q - vec2(0, k.y))); if (min(min(texture(D, q + k * 1.5).w, texture(D, q - k * 1.5).w), min(texture(D, q + vec2(k.x, -k.y) * 1.5).w, texture(D, q + vec2(-k.x, k.y) * 1.5).w)) > .99) d = mix(d, e, melt); }
      #endif
      if (part > 0. && d.w > .99) {                        // wie Öl und Wasser: Fein vermischt es sich, aber breite, blass gewordene Schlieren werden wieder kräftig. So wird das Becken nie einfarbig.
        vec2 k = 3. / dim, g = 26. / dim, x = vec2(.7071, -.7071); vec4 n = vec4(0), m = vec4(0);
        n += texture(D, q + vec2(k.x, 0)) + texture(D, q - vec2(k.x, 0)) + texture(D, q + vec2(0, k.y)) + texture(D, q - vec2(0, k.y));
        m += texture(D, q + vec2(g.x, 0)) + texture(D, q - vec2(g.x, 0)) + texture(D, q + vec2(0, g.y)) + texture(D, q - vec2(0, g.y)) + texture(D, q + g * x.xx) + texture(D, q - g * x.xx) + texture(D, q + g * x.xy) + texture(D, q - g * x.xy);
        if (n.w > 3.96 && m.w > 7.92) { vec3 e = n.xyz * .25 - m.xyz * .125; e -= (e.x + e.y + e.z) / 3.; float h = length(e); d.xyz = clamp(d.xyz + e * smoothstep(.004, .02, h) * (1. - smoothstep(.1, .22, h)) * part * dt
          #ifdef STUFF
          * e2.x * e2.x
          #endif
          , 0., 1.); }
      }
      vec2 c = (p - box.xy) / box.zw; vec4 b = texture(B, c), a = texture(A, c) / max(b.w, 1e-5); a.w += 1.; float have = step(1e-4, b.w);
      float good = step(.99, d.w), young = b.w > 1e-4 ? b.y / b.w : 0.;                    // d.w unter 1: hier war noch nie Farbe
      float lone = heal > 0. ? smoothstep(lone0, lone0 + .4, young) : smoothstep(.12, .8, young);      // ein einzelnes frisches Teilchen malt keinen Punkt, erst viele zusammen färben
      o = have > .5 ? mix(a, d, good * (1. - quick * lone)) : d * good;
      #ifdef STUFF
      vec4 k = texture(K, c); float all = texture(B, c).x, sat = have > .5 ? 1. - clamp(k.y / b.w, 0., 1.) : e2.x, v = length(vel(p)), wild = smoothstep(420., 1300., v) * smoothstep(4.6, 2.4, all) * (1. - .9 * smoothstep(.1, .6, e2.x));      // wo schnelles Wasser an Luft kommt, wird es weiß; Farbe schäumt kaum
      good *= step(.99, e2.w); o2 = vec4(have > .5 ? mix(sat, e2.x, good * (1. - quick * lone)) : e2.x * good, min(1., e2.y * exp(-dt * 1.5) * good + wild * dt * 5.), 0., step(.5, o.w)); if (good < .5 && have > .5) {                // hier war gerade noch kein Wasser (etwa unter dem Knopf): Es läuft von nebenan zu, darum gilt die Farbe daneben, nicht die eines einzelnen Teilchens
        o = a; if (heal > 0.) { vec4 m = vec4(0); float x = 0., z = 0.; ivec2 top = textureSize(D, 0) - 1; for (int i = 0; i < 16; i++) { float w = float(i) * 2.3999; vec2 g = q + vec2(cos(w), sin(w)) * heal * (.35 + .11 * float(i)) / dim; ivec2 t = clamp(ivec2(g / texel), ivec2(0), top); vec4 n = texelFetch(D, t, 0); if (n.w > .99) { float s = 1. / (1. + float(i) * .4); m += n * s; x += texelFetch(E, t, 0).x * s; z += s; } }
          if (z > 0.) { float h = 1. - smoothstep(.4, .9, young); o = mix(a, m / z, h); o2.x = mix(o2.x, x / z, h); } }
      }
      if (k.x + k.z > .72 * all) { o = vec4(0); o2 = vec4(0); }                                     // unter Öl und Honig ist keine Farbe
      #endif
    }`,
  // Neues Raster, gleiches Bild: Stellt das Spiel auf gröbere oder feinere Teilchen um, zieht das feine Farbbild mit um. Sonst müssten die Teilchen es neu malen, und alle Schlieren wären auf einen Schlag vermischt.
  MOVE: `uniform sampler2D D; in vec2 uv; layout(location=0) out vec4 o;
    #ifdef STUFF
    uniform sampler2D E; layout(location=1) out vec4 o2;
    #endif
    void main() { vec4 d = texture(D, uv); bool ok = d.w > .99; ivec2 m = textureSize(D, 0), i = min(ivec2(uv * vec2(m)), m - 1); o = ok ? d : texelFetch(D, i, 0);
      #ifdef STUFF
      o2 = ok ? texture(E, uv) : texelFetch(E, i, 0);
      #endif
    }`,
  // glättet die Dichte: Aus ihr kommt die Rundung, sonst glitzert jedes Teilchen einzeln
  /* Die Oberfläche entlang der Strömung glätten: Ein Strahl aus einzelnen Reihen bekommt so einen glatten Rand, ruhendes Wasser bleibt, wie es ist */
  COMB: `uniform sampler2D S, V; uniform vec2 dim; uniform vec4 box, grid; uniform float size; in vec2 uv; out vec4 o;
    void main() { vec2 p = box.xy + uv * box.zw, v = texture(V, (p - grid.xy) / grid.zw).xy; float l = length(v), k = smoothstep(60., 260., l); vec4 a = texture(S, uv); if (k <= 0.) { o = a; return; } vec2 e = v / l * size * 1.05 * k / box.zw; o = a * .28 + (texture(S, uv + e * .5) + texture(S, uv - e * .5)) * .22 + (texture(S, uv + e) + texture(S, uv - e)) * .14; }`,
  CALM: `uniform sampler2D B; uniform vec2 dim, way; uniform vec4 box; uniform float size, first; in vec2 uv; out vec4 o;
    #ifdef STUFF
    #define VEC vec4
    uniform sampler2D K; vec4 G(vec2 q) { return first < .5 ? texture(B, q) : vec4(texture(B, q).x, texture(K, q).xzw); }
    #else
    #define VEC float
    float G(vec2 q) { return texture(B, q).x; }
    #endif
    VEC at(vec2 p) {
      p = abs(p); p = dim - abs(dim - p); vec2 k = 1. / box.zw; VEC w = G((p - box.xy) * k); if (first < .5) return w; float r = 2.2 * size;             // an der Wand gespiegelt, sonst wirkt das Wasser dort dünn
      if (p.x < r) w += G((vec2(-p.x, p.y) - box.xy) * k); if (p.x > dim.x - r) w += G((vec2(2. * dim.x - p.x, p.y) - box.xy) * k); if (p.y < r) w += G((vec2(p.x, -p.y) - box.xy) * k); if (p.y > dim.y - r) w += G((vec2(p.x, 2. * dim.y - p.y) - box.xy) * k); return w;
    }
    void main() { vec2 p = box.xy + uv * box.zw; VEC s = at(p) * .268; for (int i = 1; i < 5; i++) { float k = float(i) * .5; s += (at(p + way * size * k) + at(p - way * size * k)) * .268 * exp(-k * k * .9); } 
      #ifdef STUFF
      o = s;
      #else
      o = vec4(s);
      #endif
    }`,
  /* Zwischen zwei Rechenschritten (60 je Sekunde) fließt das Bild mit der Strömung weiter. ahead: wie weit das Bild vom letzten Schritt entfernt ist, unter null heißt: noch auf dem Weg dorthin */
  GLIDE: `uniform sampler2D V; uniform vec4 grid; uniform float ahead;
    vec2 glide(vec2 p, vec2 dim) { if (ahead == 0.) return p; vec2 v = texture(V, (p - grid.xy) / grid.zw).xy; v = texture(V, (p - v * ahead * .5 - grid.xy) / grid.zw).xy; return clamp(p - v * ahead, vec2(.5), dim - .5); }
  `,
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
      vec2 p = glide(vec2(uv.x, 1. - uv.y) * dim, dim), w = F(p); float s = texture(S, (p - box.xy) / box.zw).x, f = max((mix(w.x, s, soft) - cut) / 1.4, max((w.y - .42) * .9 * (1. - .7 * smoothstep(.6, 1.6, s)), (s - 1.15) * .8)), px = f / max(fwidth(f), 1e-5), al = clamp(px + .5, 0., 1.); if (al <= 0.) { o = vec4(0); return; }
      vec4 d = texture(D, p / dim), a = texture(A, (p - box.xy) / box.zw) / max(B1(p).w, 1e-5); d = d.w > .97 ? vec4(d.xyz, d.w - 1.) : a;
      vec3 c = lively(light(d), vivid);                                       // leuchtend statt braun oder beige
      if (base.w > 0.) c = mix(c, base.xyz + amp.xyz * sin(p.x / dim.x * 9. + amp.w), base.w);
      float t = high(p), e = size * .5, in1 = dot(p - dim * .5, down); vec3 n = vec3(0, 0, 1);
      if (t < 1.) { vec2 g = vec2(high(p + vec2(e, 0)) - high(p - vec2(e, 0)), high(p + vec2(0, e)) - high(p - vec2(0, e))) / (2. * e); n = normalize(vec3(-g * size * 2.4 * (1. - t), sqrt(1. - (1. - t) * (1. - t)) + .05)); }
      c = mix(c, vec3(.06, .015, .17), deep.z * smoothstep(deep.x, deep.y, in1)); o = vec4(wet(c, n, 1.) * al, al);
    }`,
  // Wasser, Öl und Farbe: durchsichtig, golden, deckend
  WEB: `float web(vec2 p, float t) {                       // Lichtnetz, das die Wellen ins Wasser werfen
      vec2 q = p * .017; float s = 0.; for (int i = 0; i < 3; i++) { q = mat2(.8, .6, -.6, .8) * q * 1.22 + vec2(t * .19, -t * .15); q += .6 * vec2(sin(q.y * 1.3 + t * .5), sin(q.x * 1.2 - t * .4)); s += abs(sin(q.x) + sin(q.y)); } return pow(clamp(1. - s * .3, 0., 1.), 2.6); }
  `,
  BODY: `vec4 lake = vec4(0); uniform sampler2D S, D, E, A, B, K;      // lake: was man durch klares Wasser sieht, falls die Rückwand bekannt ist
    uniform vec2 dim; uniform vec4 box; uniform float size, vivid, time, relief; in vec2 uv; out vec4 o;
    vec2 B1(vec2 p) { return texture(B, (p - box.xy) / box.zw).xz; }
    vec2 F(vec2 p) { vec2 b = B1(p); float w = b.x, r = 2.2 * size;
      if (p.x < r) w += B1(vec2(-p.x, p.y)).x; if (p.x > dim.x - r) w += B1(vec2(2. * dim.x - p.x, p.y)).x; if (p.y < r) w += B1(vec2(p.x, -p.y)).x; if (p.y > dim.y - r) w += B1(vec2(p.x, 2. * dim.y - p.y)).x; return vec2(w, b.y); }
    float high(vec2 p) { vec2 q = (p - box.xy) / box.zw; float s = texture(S, q).x; return clamp(max((s - .7) / 2.8, (texture(B, q).z - .42) * 1.5 * (1. - smoothstep(.5, 1.5, s))), 0., 1.); }
    float oily(vec2 p) { vec2 s = texture(S, (p - box.xy) / box.zw).xy; return s.y / max(s.x, 1e-3); }
    float gummy(vec2 p) { vec3 s = texture(S, (p - box.xy) / box.zw).xyz; return s.z / max(s.x, 1e-3); }
    float dense(vec2 p) { vec4 e = texture(E, p / dim); return e.w > .97 ? e.x : 0.; }
    /* Farbe und Deckkraft an der Stelle p; z: 0 oben, 1 unten; full: wie sehr es deckende Farbe ist; glint: Glanz auf dem Öl */
    vec4 stuff(vec2 p, float z, vec4 base, vec4 amp, out float full, out float glint) {
      vec2 at = (p - box.xy) / box.zw; glint = 0.;
      vec4 d = texture(D, p / dim), b = texture(B, at), a = texture(A, at) / max(b.w, 1e-5), x = texture(E, p / dim); float have = step(1e-4, b.w); bool ok = d.w > .97 && x.w > .97; float ink = ok ? x.x : have * (1. - clamp(texture(K, at).y / max(b.w, 1e-5), 0., 1.)); d = ok ? vec4(d.xyz, d.w - 1.) : a;
      vec3 hue = lively(light(min(d / max(ink, .02), 1.)), vivid), sea = mix(vec3(.36, .68, .96), vec3(.07, .2, .5), z); float net = web(p, time) * (1. - .75 * z), clear = mix(.3, .58, z);
      full = 1. - exp(-4.6 * ink); vec2 h = vec2(3.5, 0); vec2 gi = vec2(dense(p + h) - dense(p - h), dense(p + h.yx) - dense(p - h.yx)); float lit = clamp(dot(gi, vec2(.5, .86)) * 1.1, -.3, .3) * relief;      // Schleier haben eine helle und eine dunkle Seite
      vec3 c = mix(lake.a > 0. ? lake.rgb : sea * (.92 + .5 * net), hue * (1. + lit), full); float cover = lake.a > 0. ? 1. : mix(clear + .22 * net, 1., full);
      if (base.w > 0.) { c = mix(c, base.xyz + amp.xyz * sin(p.x / dim.x * 9. + amp.w), base.w); cover = mix(cover, 1., base.w); }
      // Öl
      #ifdef WATERY
      float oil = 0.;
      #else
      float phi = oily(p), fw = max(fwidth(phi), 1e-4), oil = clamp((phi - .5) / fw + .5, 0., 1.);
      if (phi > .04 && phi < .999 || oil > 0.) {
        float r = size * .7; vec2 g = vec2(oily(p + vec2(r, 0)) - oily(p - vec2(r, 0)), oily(p + vec2(0, r)) - oily(p - vec2(0, r))) / (2. * r); float k = clamp((phi - .5) / .46, 0., 1.), up = sqrt(1. - (1. - k) * (1. - k)); vec3 m = normalize(vec3(-g * size * 2.6 * (1. - k), up + .08));
        vec3 gold = mix(vec3(1., .79, .2), vec3(.93, .55, .06), clamp(z * .6 + .25 * (1. - up), 0., 1.)); gold *= .62 + .38 * up + .16 * dot(m, vec3(-.395, -.677, .621)); gold += vec3(1., .72, .2) * .55 * (1. - up) * smoothstep(.1, .9, dot(m.xy, vec2(.5, .866))) + .1 * net * vec3(1., .9, .5);      // gebündeltes Licht auf der Rückseite
        c = mix(c * (1. - .35 * smoothstep(.12, .5, phi) * (1. - oil)), gold, oil); cover = mix(max(cover, .5 * smoothstep(.2, .5, phi)), .84, oil); glint = shine(m) * oil * (1. - k) * 1.1; full *= 1. - oil;
      }
      // Honig: dicht und bernsteinfarben, das Licht glüht unten in ihm nach
      float psi = gummy(p), gw = max(fwidth(psi), 1e-4), gum = clamp((psi - .5) / gw + .5, 0., 1.);
      if (gum > 0.) {
        float r = size * .7; vec2 g = vec2(gummy(p + vec2(r, 0)) - gummy(p - vec2(r, 0)), gummy(p + vec2(0, r)) - gummy(p - vec2(0, r))) / (2. * r); float k = clamp((psi - .5) / .46, 0., 1.), up = sqrt(1. - (1. - k) * (1. - k)), body = high(p); vec3 m = normalize(vec3(-g * size * 2.6 * (1. - k), up + .08));
        vec3 amber = mix(vec3(1., .70, .10), vec3(.80, .34, .02), smoothstep(.1, 1., body * .75 + z * .35)); amber *= .78 + .22 * up + .14 * dot(m, vec3(-.395, -.677, .621)); amber += vec3(1., .62, .12) * (.38 * (1. - body) + .1 * net * (1. - body));
        vec4 s4 = texture(S, (p - box.xy) / box.zw); float hot = s4.w / max(s4.z, 1e-3), lava = smoothstep(.02, .12, hot);
        if (lava > 0.) {                                   // Lava: innen gelb, außen rot, dunkle Haut, wo sie abkühlt
          vec2 q = p * .055 + vec2(time * .12, -time * .07); q += .8 * vec2(sin(q.y * 1.7 + time * .3), sin(q.x * 1.4)); float n = abs(sin(q.x) + sin(q.y * 1.3 + 1.)) * .5, t = hot + .16 * (body - .7) - .2 * n * (1. - .5 * smoothstep(.8, 1., hot));
          vec3 fire = mix(vec3(.13, .06, .08), vec3(.62, .07, .02), smoothstep(.42, .58, t)); fire = mix(fire, vec3(1., .33, .02), smoothstep(.56, .74, t)); fire = mix(fire, vec3(1., .82, .3), smoothstep(.76, 1.02, t)); amber = mix(amber, fire * (.9 + .1 * up), lava); }
        c = mix(c, amber, gum); cover = mix(cover, mix(.95, 1., lava), gum); glint = max(glint, shine(m) * gum * (1. - k) * (1. - .8 * lava)); full *= 1. - gum; oil = max(oil, gum);
      }
      #endif
      float foam = ok ? smoothstep(.03, .7, x.y) * (1. - oil) : 0.; c = mix(c, vec3(.94, .98, 1.), foam * .8); cover = max(cover, foam * .85);
      return vec4(c, cover);
    }
`,
  /* Licht im Becken: sun = an, Richtung, in die es fällt, sparsam. wall: Rückwand, shade: was Schatten wirft, net: Lichtnetz */
  STUFF: `uniform vec2 down; uniform vec4 base, amp, sun; uniform vec3 deep; uniform float cut, soft; uniform sampler2D wall, shade, net; float bright = 1., shaft = 0.;
    vec3 look(vec2 p, vec3 n) {
      float d = max(0., dot(p - dim * .5, down) - deep.x); vec2 L = sun.yz, side = vec2(-L.y, L.x), wave = vec2(sin(p.y * .043 + time * 1.4) + .5 * sin(p.y * .11 - time * 2.1), sin(p.x * .037 - time * 1.1) + .5 * sin(p.x * .09 + time * 1.7)) * 1.3 * smoothstep(0., 60., d), q = clamp(p + wave - n.xy * size * 2.4 * (1. - n.z), vec2(1), dim - 1.);
      vec3 back = pow(texture(wall, q / dim).rgb, vec3(2.2)); float near = textureLod(shade, (q - vec2(9., 15.)) / dim, 1.).a, far = clamp(d / 190., 0., 3.); vec2 m = q + side * d * .1 + 46. * vec2(sin(q.y * .0113 + .6 * sin(q.x * .0041)), sin(q.x * .0091 + 1.7 + .8 * sin(q.y * .0057)));      // verbogen, damit sich das Netz nicht sichtbar wiederholt
      float ca = textureLod(net, m / 270., far).x * 2.7 + textureLod(net, vec2(m.x * .62 - m.y * .78, m.x * .78 + m.y * .62) / 410. + .31, far).x * 1.5, u = dot(p, side) / 460., fade = exp(-d * .0021);
      float ray = textureLod(net, vec2(u + time * .008, time * .012), 3.).x * 2.5 + textureLod(net, vec2(u * 2.3 - time * .014, .37 + time * .019), 2.6).x * 1.5, open = 1., s = 6., k = sun.w > 0. ? 1.6 : 1.3;
      for (int i = 0; i < 17; i++) { vec2 r = p - L * s; if (s > 420.) break; open *= 1. - (sun.w > 0. ? .62 : .42) * textureLod(shade, r / dim, clamp(log2(s * .2 * (k - 1.) * 1.3), 0., 5.)).a * (1. - s / 430.); s *= k; }      // zur Sonne hin tasten: Steht etwas im Weg? Je weiter weg, desto weicher
      bright = mix(.2, 1., open); ray = smoothstep(.7, 1.9, ray); shaft = .13 * ray * bright * fade * smoothstep(0., 60., d); back *= (1. - .5 * near) * mix(.42, 1., bright) * (.62 + .5 * min(ca, 5.) * fade * bright); vec3 c = back * exp(-(.30 + d * .0021) * vec3(1.5, .34, .13)) * 1.35;
      c += mix(vec3(.02, .24, .38), vec3(.006, .06, .19), smoothstep(0., 420., d)) * (1. - exp(-.30 - d * .0024)) * (.4 + .6 * bright) + vec3(.13, .38, .50) * ray * bright * fade * smoothstep(0., 40., d) * .30; return pow(c, vec3(1. / 2.2));
    }
    void main() {
      vec2 p = glide(vec2(uv.x, 1. - uv.y) * dim, dim), w = F(p), at = (p - box.xy) / box.zw; float s = texture(S, at).x, f = max((mix(w.x, s, soft) - cut) / 1.4, max((w.y - .42) * .9 * (1. - .7 * smoothstep(.6, 1.6, s)), (s - 1.15) * .8)), al = clamp(f / max(fwidth(f), 1e-5) + .5, 0., 1.); if (al <= 0.) { o = vec4(0); return; }
      float z = smoothstep(deep.x, deep.y, dot(p - dim * .5, down)), t = high(p), e = size * .5, full, glint; vec3 n = vec3(0, 0, 1);
      if (t < 1.) { vec2 g = vec2(high(p + vec2(e, 0)) - high(p - vec2(e, 0)), high(p + vec2(0, e)) - high(p - vec2(0, e))) / (2. * e); n = normalize(vec3(-g * size * 2.4 * (1. - t), sqrt(1. - (1. - t) * (1. - t)) + .05)); }
      if (sun.x > .5) lake = vec4(look(p, n), 1); vec4 m = stuff(p, z, base, amp, full, glint); vec3 c = m.rgb; float cover = m.a; if (sun.x > .5) c *= mix(1., mix(.72, 1., bright) * (1.05 - .3 * smoothstep(0., 460., dot(p - dim * .5, down) - deep.x) + shaft), full); c = mix(c, vec3(.06, .015, .17), deep.z * z * max(full, base.w));
      // Haut: deckende Farbe glänzt wie Lack, klares Wasser spiegelt am Rand
      float rim = 1. - n.z, fres = (.04 + .8 * pow(rim, 2.6)) * smoothstep(.01, .2, rim), sh = shine(n); vec3 r = vec3(2. * n.z * n.xy, 0.), room = mix(vec3(.16, .16, .42), vec3(.9, .96, 1.), smoothstep(.4, -.9, r.y));
      vec3 glass = mix(c * (.82 + .3 * dot(n, vec3(-.395, -.677, .621))), room, fres) + c * .5 * smoothstep(.2, .85, rim) * smoothstep(.25, .95, dot(n.xy, vec2(.5, .866))); glass = mix(glass, vec3(1), .85 * sh); float ga = clamp(max(cover, fres) + .85 * sh, 0., 1.);
      float solid = max(full, base.w); vec3 q = mix(glass, wet(c, n, 1.), solid); float qa = mix(ga, 1., solid); q = mix(q, vec3(1., .98, .9), clamp(glint, 0., 1.)); qa = max(qa, glint); o = vec4(q * qa * al, qa * al);
    }`,
  // Sand: jedes Teilchen ein Häufchen aus einzelnen Körnern, zuerst (layer 0) der dunkle Grund, damit nichts durchscheint
  GRITV: `layout(location=0) in float ax; layout(location=1) in float ay; layout(location=12) in float as; uniform sampler2D S; uniform vec4 box; uniform vec2 dim, shift; uniform float size, zoom, layer; flat out float seed, damp; flat out vec2 turn;
    void main() { vec2 p = vec2(ax, ay) - shift; float k = fract(sin(as * 9871.37) * 43758.5453); gl_Position = as > 0. ? vec4(p.x / dim.x * 2. - 1., 1. - p.y / dim.y * 2., 0, 1) : vec4(3, 3, 3, 1); gl_PointSize = as * size * (layer < .5 ? 1.7 : 2.3) * zoom + 1.;
      seed = k; float a = k * 6.2831; turn = vec2(cos(a), sin(a)); damp = smoothstep(.5, 1.6, texture(S, (p - box.xy) / box.zw).x); }`,
  GRITF: `uniform float layer, zoom, size; flat in float seed, damp; flat in vec2 turn; out vec4 o;
    void main() { vec2 q = gl_PointCoord * 2. - 1.; float px = 1.7 / (size * zoom); vec3 c;
      if (layer < .5) { float d = length(q), al = clamp((1. - d) / (px * 1.4) , 0., 1.); if (al <= 0.) discard; c = mix(vec3(.66, .47, .25), vec3(.80, .61, .35), seed); c *= mix(1., .55, damp); o = vec4(c * al, al); return; }
      q = vec2(q.x * turn.x - q.y * turn.y, q.x * turn.y + q.y * turn.x); o = vec4(0);
      for (int i = 0; i < 6; i++) { float f = float(i), a = f * 2.39996 + seed * 3., h = fract(seed * (17.3 + f * 7.1)), d = sqrt((f + .4) / 6.) * .74, r = .23 + .11 * h; vec2 e = (q - vec2(cos(a), sin(a)) * d) / r; float l = dot(e, e), al = clamp((1. - sqrt(l)) * r / px, 0., 1.); if (al <= 0.) continue;
        vec2 w = vec2(e.x * turn.x + e.y * turn.y, -e.x * turn.y + e.y * turn.x); vec3 g = h < .1 ? vec3(.99, .95, .84) : h < .2 ? vec3(.63, .44, .25) : mix(vec3(.84, .65, .38), vec3(.98, .85, .57), fract(h * 5.7)); float t = .84 + .3 * dot(w, vec2(-.4, -.75)); g *= t; g *= mix(1., .58, damp); o = vec4(mix(o.rgb, g, al), max(o.a, al)); }
      if (o.a <= 0.) discard; o.rgb *= o.a; }`,
  init() {
    if (this.ok !== null) return this.ok;
    this.ok = false;
    try {
      const old = this.cv, cv = this.cv = old || document.createElement('canvas'), gl = this.gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return false;
      if (!old) cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; }); if (!old) cv.addEventListener('webglcontextrestored', () => { this.gen++; this.ok = null; });         // so lange übernimmt die einfache Zeichnung, danach wird alles neu angelegt
      const make = (v, f, more = '') => {
        const p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, this.HEAD + more + text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i).name; at[u] = gl.getUniformLocation(p, u); } return { p, at };
      };
      this.dots = make(this.DOTS, this.DOTF); this.flow = make(this.QUAD, this.FLOW); this.calm = make(this.QUAD, this.CALM); this.comb = make(this.QUAD, this.COMB); this.look = make(this.QUAD, this.LIGHT + this.GLIDE + this.LOOK); this.make = make; const K = '#define STUFF\n'; this.dots2 = make(this.DOTS, this.DOTF, K); this.flow2 = make(this.QUAD, this.FLOW, K); this.move = make(this.QUAD, this.MOVE); this.move2 = make(this.QUAD, this.MOVE, K); this.calm2 = make(this.QUAD, this.CALM, K); this.look2 = make(this.QUAD, this.LIGHT + this.GLIDE + this.WEB + this.BODY + this.STUFF); this.sandy = make(this.GRITV, this.GRITF);
      this.none = gl.createVertexArray(); this.ok = gl.getError() === gl.NO_ERROR;
      const t = this.texture(8, 8), f = this.frame([t]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false; gl.deleteFramebuffer(f); gl.deleteTexture(t);
      this.slow = this.ok && this.probe();
    } catch (e) { this.ok = false; console.warn('Ohne Grafikkarte: ' + e.message); }
    return this.ok;
  },
  /* In Firefox kostet jeder Weg von der Grafikkarte aufs Blatt Zeit, und zwar je Bildpunkt. Dort wird nur der Ausschnitt geholt, in dem etwas ist, und jedes Bild nur einmal. */
  probe() {
    const v = document.createElement('canvas'), c = v.getContext('2d'), gl = this.gl, cv = this.cv; v.width = v.height = cv.width = cv.height = 512; let best = 1e9;
    for (let k = 0; k < 3 && best > 2.5; k++) { const at = performance.now(); for (let i = 0; i < 4; i++) { gl.clearColor(0, 0, 0, i / 9); gl.clear(gl.COLOR_BUFFER_BIT); c.drawImage(cv, 0, 0); } best = Math.min(best, performance.now() - at); } return best > 2.5;
  },
  /* Ziel für den Ausschnitt x, y, w, h (von oben gezählt) eines Bildes W × H. Zurück: woher man ihn danach nimmt, und um wie viel er verschoben ist */
  area(W, H, x, y, w, h) {
    const gl = this.gl, cv = this.cv, low = H - y - h, S = this.slow; if (S) { const a = w + 31 & ~31, b = h + 31 & ~31; if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } } else if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(S ? -x : 0, S ? -low : 0, W, H); return { from: S ? [cv, 0, cv.height - h, w, h] : [cv, x, cv.height - H + y, w, h], off: S ? [x, low] : [0, 0], at: S ? [0, 0, w, h] : [x, low, w, h] };
  },
  texture(w, h, two) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, two ? gl.RG16F : gl.RGBA16F, w, h, 0, two ? gl.RG : gl.RGBA, gl.FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  },
  frame(list) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); list.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; },
  pyramid(wrap) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; },      // mit kleineren Fassungen für weiche Schatten
  /* das Lichtnetz dieses Augenblicks, höchstens einmal je Bild */
  netting(time) {
    const gl = this.gl; if (!this.netT || this.netGen !== this.gen) { this.netGen = this.gen; this.webs = this.make(this.NETV, this.NETF); this.netT = this.pyramid(gl.REPEAT); gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RGBA16F, this.NET, this.NET); this.netF = this.frame([this.netT]); this.netAt = -1; } if (this.netAt === time) return this.netT; this.netAt = time;
    const N = typeof Pace === 'object' && Pace.level ? 90 : 140, { p, at } = this.webs; gl.bindFramebuffer(gl.FRAMEBUFFER, this.netF); gl.viewport(0, 0, this.NET, this.NET); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(p); gl.uniform1f(at.time, time * .9); gl.uniform1f(at.power, .052); gl.uniform1i(at.N, N); gl.uniform1f(at.dim, this.NET); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, N * N * 6); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.netT); gl.generateMipmap(gl.TEXTURE_2D); return this.netT;
  },
  /* Bildpunkte je Einheit: möglichst wie auf dem Schirm (z), aber nur so viele, wie das Gerät flüssig schafft; least darf es immer sein */
  zoom(z, w, h, least = 2) { const most = [2.6e6, 1.3e6, 7e5][typeof Pace === 'object' ? Pace.level : 0] * (view.dpr > 2 ? .6 : 1); return Math.min(z, Math.max(Math.min(view.dpr, least), Math.sqrt(most / (w * h)))); },
  rim(x, y, w, h) {                                      // leerer Rand um das fertige Bild, sonst schimmern beim Verkleinern Reste vom Bild davor herein
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); for (const q of [[x - 4, y - 4, w + 8, 4], [x - 4, y + h, w + 8, 4], [x - 4, y, 4, h], [x + w, y, 4, h]]) { gl.scissor(...q); gl.clear(gl.COLOR_BUFFER_BIT); } gl.disable(gl.SCISSOR_TEST);
  },
  use(q, set) { const gl = this.gl; gl.useProgram(q.p); let unit = 0; for (const k of Object.keys(set)) { const v = set[k], at = q.at[k]; if (at === undefined) continue; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at, unit++); } else if (typeof v === 'number') gl.uniform1f(at, v); else gl['uniform' + v.length + 'fv'](at, v); } }
};

/* Das Farbbild eines Tanks */
class Dye {
  constructor(tank) { this.t = tank; this.key = ''; this.at = 0; }
  fit() {
    const t = this.t, gl = Gpu.gl, key = [t.w, t.h, t.s, t.cap, t.W, t.H, t.sharp, t.kinds, Gpu.gen].join(); const K = this.kinds = t.kinds;
    if (key === this.key) return; this.key = key; const alive = this.gen === Gpu.gen && this.d, was = alive && t.carry && !!this.e[0] === !!K ? [this.d[0], this.e[0]] : null; if (alive) this.free(was); this.gen = Gpu.gen; t.carry = false;
    this.M = t.s * 2.4; this.k = Math.min(1, 3.4 / t.s); this.CW = Math.ceil((t.w + 2 * this.M) * this.k); this.CH = Math.ceil((t.h + 2 * this.M) * this.k);
    this.FW = Math.ceil(t.w * t.sharp); this.FH = Math.ceil(t.h * t.sharp);
    this.a = Gpu.texture(this.CW, this.CH); this.b = Gpu.texture(this.CW, this.CH); this.mixed = K ? Gpu.texture(this.CW, this.CH) : null; this.coat = Gpu.frame(K ? [this.a, this.b, this.mixed] : [this.a, this.b]); this.s = [0, 1].map(() => Gpu.texture(this.CW, this.CH, !K)); this.fs = this.s.map(q => Gpu.frame([q])); this.v = Gpu.texture(t.W, t.H, true); this.vel = new Float32Array(t.W * t.H * 2);
    this.d = [0, 1].map(() => Gpu.texture(this.FW, this.FH)); this.e = K ? [0, 1].map(() => Gpu.texture(this.FW, this.FH)) : []; this.fd = this.d.map((q, i) => { const f = Gpu.frame(K ? [q, this.e[i]] : [q]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return f; });
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.buf = ['x', 'y', 'r', 'ye', 'b', 'top', 'age', 'vx', 'vy', ...K ? ['wat', 'oil', 'gum', 'sand', 'heat'] : [], 'seed', ...K ? ['gel'] : []].map((name, k) => { const i = name === 'seed' ? 14 : name === 'gel' ? 15 : k, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, t.cap * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 1, gl.FLOAT, false, 0, 0); return [name, b]; });
    gl.bindVertexArray(null); if (!was) return;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(Gpu.none); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fd[0]); gl.viewport(0, 0, this.FW, this.FH); Gpu.use(K ? Gpu.move2 : Gpu.move, K ? { D: was[0], E: was[1] } : { D: was[0] }); gl.drawArrays(gl.TRIANGLES, 0, 3); for (const q of was) if (q) gl.deleteTexture(q);
  }
  free(save) { const gl = Gpu.gl; if (!this.d) return; for (const q of [this.a, this.b, this.v, ...this.mixed ? [this.mixed] : [], ...this.s, ...this.d, ...this.e]) if (!save || !save.includes(q)) gl.deleteTexture(q); for (const q of [this.coat, ...this.fs, ...this.fd]) gl.deleteFramebuffer(q); for (const q of this.buf) gl.deleteBuffer(q[1]); gl.deleteVertexArray(this.vao); this.d = null; }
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
    const t = this.t, gl = Gpu.gl, dt = Math.min(.05, t.time - this.at), n = t.n && Math.min(t.cap, t.n + t.mirror); this.fit();
    const box = this.box = [-this.M, -this.M, t.w + 2 * this.M, t.h + 2 * this.M], dim = [t.w, t.h]; gl.disable(gl.DEPTH_TEST);
    if (dt > 0 || t.fresh) {
      this.at = t.time; t.fresh = false; gl.bindVertexArray(this.vao);
      for (const [k, b] of this.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, t[k], 0, n); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.coat); gl.viewport(0, 0, this.CW, this.CH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const K = this.kinds; Gpu.use(K ? Gpu.dots2 : Gpu.dots, { box: [t.X + box[0], t.Y + box[1], box[2], box[3]], dot3: [4.4 * t.s * this.k, t.time, 4.84] }); if (n) gl.drawArrays(gl.POINTS, 0, n);
      gl.disable(gl.BLEND); gl.bindVertexArray(Gpu.none); this.stream();
      for (const i of [0, 1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs[i]); Gpu.use(K ? Gpu.calm2 : Gpu.calm, { B: i ? this.s[0] : this.b, K: this.mixed, dim, box, way: i ? [0, 1] : [1, 0], size: t.s, first: 1 - i }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.W, t.H, gl.RG, gl.FLOAT, this.vel);
      const grid = [t.gx0 - t.X, t.gy0 - t.Y, t.W * t.C, t.H * t.C]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs[0]); Gpu.use(Gpu.comb, { S: this.s[1], V: this.v, dim, box, grid, size: t.s }); gl.drawArrays(gl.TRIANGLES, 0, 3); this.s.reverse(); this.fs.reverse();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fd[1]); gl.viewport(0, 0, this.FW, this.FH);
      Gpu.use(K ? Gpu.flow2 : Gpu.flow, { E: this.e[0], K: this.mixed, soak: t.smear, heal: t.heal * t.s, pure: t.pure, lone0: t.lone, D: this.d[0], V: this.v, A: this.a, B: this.b, dim, texel: [1 / this.FW, 1 / this.FH], box, grid, dt, melt: clamp((t.melt || 0) + 1 - Math.exp(-t.fuse * dt), 0, .8), part: t.part, tint: t.tint, quick: 1 - Math.pow(1 - t.quick, dt * 60) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.d.reverse(); this.e.reverse(); this.fd.reverse();
    }
  }
  /* Rückwand und Schattenkarte auf die Grafikkarte bringen; ohne sie zeichnet das Wasser wie immer */
  sun(s) {
    if (!s || !this.kinds) return { sun: [0, 0, 1, 0] }; const gl = Gpu.gl, put = (t, cv) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); };
    if (!this.wallT || this.lit !== Gpu.gen) { this.lit = Gpu.gen; this.wallT = Gpu.pyramid(gl.CLAMP_TO_EDGE); this.shadeT = Gpu.pyramid(gl.CLAMP_TO_EDGE); this.wallOf = null; } gl.activeTexture(gl.TEXTURE0); if (this.wallOf !== s.wall) { put(this.wallT, s.wall); this.wallOf = s.wall; } put(this.shadeT, s.shade); return { sun: [1, .35, .937, typeof Pace === 'object' && Pace.level ? 1 : 0], wall: this.wallT, shade: this.shadeT, net: Gpu.netting(this.t.time) };
  }
  /* c: Zeichenfläche in Bildpunkten. look: shade 0–1 Tiefe, gx und gy Richtung nach unten, base Grundfarbe eines Skins */
  draw(c, alpha, look) {
    this.refresh(); const t = this.t, gl = Gpu.gl, box = this.box, dim = [t.w, t.h], sun = this.sun(look.sun);
    /* Bildpunkt auf Bildpunkt: Das Becken wird genau so fein gerechnet, wie es auf dem Schirm steht, auch wenn das Spielfeld vergrößert ist. Sonst wird es beim Vergrößern weich. */
    const M = c.getTransform(), z = Math.hypot(M.a, M.b) || 1, flat = M.a > 0 && Math.abs(M.b) < 1e-6, q = Gpu.zoom(z, t.w, t.h, look.fine), px = Math.round(M.a * t.X + M.e), py = Math.round(M.d * t.Y + M.f), pw = Math.max(1, (t.whole ? c.canvas.width : Math.round(M.a * (t.X + t.w) + M.e)) - px), ph = Math.max(1, (t.whole ? c.canvas.height : Math.round(M.d * (t.Y + t.h) + M.f)) - py);
    const w = Math.max(1, Math.round(flat ? pw * q / z : t.w * q)), h = Math.max(1, Math.round(flat ? ph * q / z : t.h * q)), l = Math.hypot(look.gx, look.gy) || 1, ux = look.gx / l, uy = look.gy / l, far = (Math.abs(ux) * t.w + Math.abs(uy) * t.h) / 2, span = Math.max(20, t.n * t.area / (Math.abs(uy) * t.w + Math.abs(ux) * t.h + 1));
    const [bx, by, bw, bh] = Gpu.slow ? this.wet(w, h) : [0, 0, w, h]; if (bw < 1 || bh < 1) { t.copy = null; return; } const to = Gpu.area(w, h, bx, by, bw, bh); gl.bindVertexArray(Gpu.none);
    const base = look.base || [0, 0, 0], amp = look.amp || [0, 0, 0, 0], r = t.core;
    Gpu.use(this.kinds ? Gpu.look2 : Gpu.look, { E: this.e[0], K: this.mixed, V: this.v, grid: [t.gx0 - t.X, t.gy0 - t.Y, t.W * t.C, t.H * t.C], ahead: t.calm > 40 ? 0 : clamp(t.ahead || 0, -.025, .025), time: t.time + (t.ahead || 0), relief: t.relief, S: this.s[1], soft: look.soft === undefined ? .55 : look.soft, D: this.d[0], A: this.a, B: this.b, dim, down: [ux, uy], box, core: r ? [r.x - t.X, r.y - t.Y, r.w, r.r] : [0, 0, 0, 0], base: [...base.map(v => v / 255), look.base ? look.tint || .62 : 0], amp: [amp[0] / 255, amp[1] / 255, amp[2] / 255, amp[3]], deep: [far - span, far, look.shade || 0], size: t.s, cut: look.cut || 1.9, vivid: look.base ? 0 : t.vivid, ...sun }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.kinds && t.sandy && t.n) { gl.bindVertexArray(this.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const layer of [0, 1]) { Gpu.use(Gpu.sandy, { S: this.s[1], box, dim, shift: [t.X, t.Y], size: t.s, zoom: q, layer }); gl.drawArrays(gl.POINTS, 0, t.n); } gl.disable(gl.BLEND); gl.bindVertexArray(Gpu.none); }
    Gpu.rim(...to.at); t.copy = to.from;
    if (Gpu.slow) { const v = this.keep || (this.keep = document.createElement('canvas')), g = v.getContext('2d'); if (v.width < bw || v.height < bh) { v.width = Math.max(v.width, bw); v.height = Math.max(v.height, bh); } g.clearRect(0, 0, bw, bh); g.drawImage(...to.from, 0, 0, bw, bh); t.copy = [v, 0, 0, bw, bh]; }
    const kx = pw / w, ky = ph / h; t.lies = flat ? [px + bx * kx, py + by * ky, bw * kx, bh * ky] : null; t.part4 = [t.X + bx / w * t.w, t.Y + by / h * t.h, bw / w * t.w, bh / h * t.h]; t.stamp(c, alpha);
  }
  wet(w, h) {                                             // der Ausschnitt in Bildpunkten, in dem überhaupt Flüssigkeit ist
    const { n, x, y, X, Y, s } = this.t; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const a = x[i], b = y[i]; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; } if (!n) return [0, 0, 0, 0];
    const m = 3.2 * s, kx = w / this.t.w, ky = h / this.t.h, a = Math.max(0, Math.floor((x0 - X - m) * kx)), b = Math.max(0, Math.floor((y0 - Y - m) * ky)); return [a, b, Math.min(w, Math.ceil((x1 - X + m) * kx)) - a, Math.min(h, Math.ceil((y1 - Y + m) * ky)) - b];
  }
}
