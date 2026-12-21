// Zeichnet die App-Symbole ohne Zusatzpakete: ein Reagenzglas mit vier Farben auf dunklem Grund
'use strict';
const zlib = require('zlib');
const crc = buf => { let c, r = ~0; for (const b of buf) { c = (r ^ b) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xEDB88320 : c >>> 1; r = r >>> 8 ^ c; } return ~r >>> 0; };
const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out; };
const LIQUID = [[255, 222, 30], [255, 133, 20], [226, 28, 180], [26, 212, 252]];

// Farbe an der Stelle x, y (0 bis 1). Alles Wichtige liegt in der Mitte, damit runde Ausschnitte passen.
function color(x, y) {
  const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), back = mixed([74, 34, 146], [14, 11, 50], y);
  const half = .125, end = .68, dx = Math.abs(x - .5), glass = y < end ? dx - half : Math.hypot(dx, y - end) - half;
  if (Math.abs(y - .195) < .024 && dx < .175) return [240, 243, 255];
  if (y < .2) return back;
  if (Math.abs(glass) < .013) return [226, 232, 255];
  if (glass > 0) return back;
  const top = .3 + .012 * Math.sin(x * 26);
  if (y < top) return mixed(back, [255, 255, 255], .1);
  const c = LIQUID[Math.min(3, Math.floor((y - top) / (.805 - top) * 4))];
  return x > .415 && x < .443 && y < .7 ? mixed(c, [255, 255, 255], .5) : c;
}
module.exports = size => {
  const raw = Buffer.alloc(size * (size * 3 + 1)), n = 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let i = 0; i < n * n; i++) color((x + (i % n + .5) / n) / size, (y + (Math.floor(i / n) + .5) / n) / size).forEach((v, k) => { sum[k] += v / (n * n); });
    sum.forEach((v, k) => { raw[y * (size * 3 + 1) + 1 + x * 3 + k] = Math.round(v); });
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};
