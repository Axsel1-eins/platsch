/* =====================================================================
   LANDSCHAFT  –  Himmel, Berge und Farben für alle Seiten
   ===================================================================== */
const SCHRIFT = 'ui-rounded, "SF Pro Rounded", "Segoe UI Variable Display", "Segoe UI", Roboto, system-ui, sans-serif';
const hell = (f, k) => { const n = parseInt(f.slice(1), 16), q = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))); return `rgb(${q.join(',')})`; };      // k über 0 heller, unter 0 dunkler
const LAND = {
  wiese: { himmel: ['#5cc4ff', '#c9f0ff'], berge: ['#9fdcf0', '#7ccfae', '#56b97c'], gras: '#6fdc4e', rand: '#3f9e34', erde: ['#a8683a', '#5b3420'], deko: 'baum', sonne: '#fff6c2' },
  wueste: { himmel: ['#ff9d5c', '#ffe3a8'], berge: ['#f6b27a', '#e58f5e', '#cf7146'], gras: '#ffd982', rand: '#d99a45', erde: ['#d98a4e', '#7a3f26'], deko: 'kaktus', sonne: '#fff0b0' },
  winter: { himmel: ['#7fb6ee', '#e6f3ff'], berge: ['#c3dcf5', '#a3c5ea', '#86aedb'], gras: '#ffffff', rand: '#a9cdf0', erde: ['#7d9cc4', '#3a5480'], deko: 'tanne', sonne: '#ffffff', schnee: true },
  stadt: { himmel: ['#1a1050', '#7a2f8f'], berge: ['#3a2478', '#2b1a63', '#1f124d'], gras: '#36f0d0', rand: '#1aa79a', erde: ['#35246e', '#150c38'], deko: 'laterne', stadt: true, sterne: true, dunkel: true },
  mond: { himmel: ['#070414', '#1f1750'], berge: ['#3b3a5c', '#4b4a70', '#5d5c86'], gras: '#dadbe8', rand: '#a0a2bd', erde: ['#8b8da8', '#3b3c58'], deko: 'fels', sterne: true, erdball: true, dunkel: true },
  zucker: { himmel: ['#ff9ed2', '#ffe9f4'], berge: ['#ffc2e2', '#e9a5ea', '#c98bea'], gras: '#ff6fae', rand: '#d63d86', erde: ['#8c5136', '#4b2718'], deko: 'lolli', sonne: '#fffbe0' }
};
const Landschaft = {
  himmel(c, w, h, L, k, t0) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, L.himmel[0]); g.addColorStop(.8, L.himmel[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); const m = Math.min(w, h);
    if (L.sterne) { c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const x = (i * 137.5 - k.x * .02) % w, y = (i * 71.3) % (h * .7); c.globalAlpha = .35 + .6 * ((i * 7) % 10) / 10; c.fillRect(x < 0 ? x + w : x, y, i % 9 ? 1.6 : 2.8, i % 9 ? 1.6 : 2.8); } c.globalAlpha = 1; }
    if (L.sonne) { const x = w * .78, y = h * .2; const q = c.createRadialGradient(x, y, 0, x, y, m * .34); q.addColorStop(0, L.sonne); q.addColorStop(.22, L.sonne); q.addColorStop(.26, 'rgba(255, 250, 220, .4)'); q.addColorStop(1, 'rgba(255, 250, 220, 0)'); c.fillStyle = q; c.fillRect(x - m * .4, y - m * .4, m * .8, m * .8); }
    if (L.erdball) { const x = w * .76, y = h * .22, r = m * .11; const q = c.createRadialGradient(x - r * .4, y - r * .4, r * .1, x, y, r); q.addColorStop(0, '#8fe0ff'); q.addColorStop(.6, '#2f7dff'); q.addColorStop(1, '#0e2a80'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.save(); c.clip(); c.fillStyle = '#4bd07c'; for (const [u, v, s] of [[-.3, -.2, .42], [.4, .3, .35], [.1, -.7, .3]]) { c.beginPath(); c.ellipse(x + u * r, y + v * r, r * s, r * s * .6, u * 2, 0, 7); c.fill(); } c.restore(); }
    if (!L.dunkel) { c.fillStyle = 'rgba(255, 255, 255, .75)'; const W = w + 260, n = Math.max(3, Math.min(9, Math.round(W / 235)));      // gleichmäßig verteilt, damit sie sich am Handy nicht stapeln
      for (let i = 0; i < n; i++) { const s = 25 + i * 7 % 19, x = (((i + .3 * (i % 2)) * W / n - k.x * .05 - t0 * 4) % W + W) % W - 130, y = h * (.07 + .075 * (i * 2 % 5)) + 14, b = y + s * .86; c.beginPath(); c.arc(x, y, s, 0, 7); c.moveTo(x + s * 1.9, y + s * .24); c.arc(x + s * 1.12, y + s * .24, s * .62, 0, 7); c.moveTo(x - s * .5, y + s * .3); c.arc(x - s * 1.06, y + s * .3, s * .56, 0, 7); c.roundRect(x - s * 1.62, y + s * .1, s * 3.36, b - y - s * .1, s * .38); c.fill(); } }
    L.berge.forEach((f, i) => {                           // drei Ketten, je näher, desto schneller
      const t = .06 + i * .09, u = k.x * t, b = h * (.5 + i * .09) - (k.y - 700) * t * .5, a = h * (.13 - i * .02); c.fillStyle = f; if (L.stadt) { const B = 46 + i * 20; for (let j = Math.floor(u / B); j * B - u < w + B; j++) { const z = Math.abs(Math.sin(j * 91.7 + i * 13)), H = a * (.7 + 1.9 * z), x = j * B - u; c.fillRect(x, b - H + a, B - 4, h); if (i === 2) { c.fillStyle = 'rgba(255, 224, 120, .5)'; for (let y = b - H + a + 10; y < b + a * 2; y += 17) for (let p = 8; p < B - 14; p += 15) if (Math.sin(j * 17 + y * .3 | 0 + p * 5.1) > .25) c.fillRect(Math.round(x + p), Math.round(y), 6, 8); c.fillStyle = f; } } return; }
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 12; x += 12) { const p = (x + u) / (230 - i * 32); c.lineTo(x, b - a * (Math.sin(p) * .55 + Math.sin(p * 2.3 + i * 2) * .3 + .4)); } c.lineTo(w, h); c.fill();
    });
  },
  schnee(c, w, h, k, t0) { c.fillStyle = 'rgba(255, 255, 255, .85)'; for (let i = 0; i < 60; i++) { const t = .4 + (i % 5) * .16, x = ((i * 173.3 - k.x * t * k.z + Math.sin(t0 + i) * 14) % (w + 20) + w + 20) % (w + 20) - 10, y = (i * 97.7 + t0 * 60 * t - k.y * .3) % (h + 20); c.beginPath(); c.arc(x, y < 0 ? y + h + 20 : y, 1.2 + t * 2, 0, 7); c.fill(); } }
};
