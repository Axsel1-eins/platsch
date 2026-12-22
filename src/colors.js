/* =====================================================================
   FARBEN, MUSTER, ZEICHEN
   Die ersten 12 Farben bleiben immer normal. Farbe 13 bis 24 bekommen je
   nach Größe des Levels ein Muster, ein Zeichen oder beides, siehe marksFor.
   Der Abstand jeder neuen Farbe zu allen anderen ist größer als der
   kleinste unter den ersten 10.
   ===================================================================== */
const PALETTE = [
  ['Cyan', '#19d3fa'], ['Magenta', '#d91bb8'], ['Gelb', '#ffe01b'], ['Orange', '#ff8412'], ['Königsblau', '#2350f5'],
  ['Grün', '#4fd12c'], ['Rot', '#e8152d'], ['Violett', '#7f2ee6'], ['Pink', '#ffa6d2'], ['Türkis', '#078f84'],
  ['Weiß', '#fffaff'], ['Braun', '#933d00'], ['Mint', '#59ffbf', 'waves'], ['Weinrot', '#610019', 'rings'],
  ['Taubenblau', '#8591ff', 'back'], ['Tannengrün', '#003400', 'grid'], ['Salbei', '#b6bf8e', 'zigzag'], ['Pflaume', '#7a007e', 'bigdots'],
  ['Neonrosa', '#fe6aff', 'bars'], ['Petrol', '#015066', 'plus'], ['Ocker', '#a07f00', 'checker'], ['Schwarz', '#1c0707', 'lines'],
  ['Altrosa', '#c67891', 'triangles'], ['Graulila', '#72629a', 'diamonds']
];
const COLOR_NAMES = PALETTE.map(p => p[0]), COLORS = PALETTE.map(p => p[1]);
const PLAIN = 12;                                         // so viele Farben kommen ohne jede Hilfe aus

// Hilfen zum Unterscheiden: bis 12 Farben keine, bis 16 nur Muster, bis 20 nur Zeichen, darüber beides
function marksFor(count, setting) {
  const pattern = count > PLAIN && count <= 16 || count > 20, auto = count > 16;
  return {
    pattern: pattern || (setting === 'off' && count > PLAIN),   // ohne Zeichen helfen immer die Muster
    labels: setting === 'auto' ? (auto ? 'symbols' : 'off') : setting,
    from: setting === 'auto' ? PLAIN : 0                  // automatisch nur auf den neuen Farben, selbst gewählt auf allen
  };
}

const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
// Farben mischen wie beim Malen: gerechnet wird mit Rot, Gelb und Blau, damit Blau und Gelb Grün ergeben (Verfahren nach Sugita)
const toPaint = ([r, g, b]) => {
  const w = Math.min(r, g, b); r -= w; g -= w; b -= w;
  const y = Math.min(r, g), p = [r - y, (g + y) / 2, (b + g - y) / 2], k = Math.max(...p) / (Math.max(r, g, b) || 1) || 1;
  const dark = 1 - Math.max(r, g, b) - w;
  return p.map(v => v / k + dark);
};
const fromPaint = ([r, y, b]) => {
  const d = Math.min(r, y, b); r -= d; y -= d; b -= d;
  const m = Math.min(y, b), c = [r + y - m, y + m, 2 * (b - m)], top = Math.max(r, y, b), k = Math.max(...c) / (top || 1) || 1;
  const white = 1 - top - d;
  return c.map(v => clamp((v / k + white) * 255, 0, 255));
};
// Mischt zwei Farben; ein Ausgleich verhindert, dass gemischte Farben blass werden
const blend = (a, b, t) => {
  const p = a.map((v, i) => lerp(v, b[i], t)), low = Math.min(...p), top = Math.max(...p);
  if (top - low < 1e-6) return p;
  const k = Math.max(1, (lerp(Math.max(...a), Math.max(...b), t) - low) / (top - low));
  return p.map(v => Math.min(1, low + (v - low) * k));
};
const hexOf = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const paintOf = c => toPaint(channels(ink(c)).map(v => v / 255));
const luminance = hex => {
  const [r, g, b] = channels(hex).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
};
// Schriftfarbe mit dem größeren Kontrast auf einer Farbfläche
const inkOn = hex => { const l = luminance(hex); return 1.05 / (l + .05) > (l + .05) / .063 ? '#ffffff' : '#1c0f3e'; };

/* Muster werden vierfach vergrößert auf eine Kachel von 12 Einheiten gezeichnet. */
const TILE = 12, TILE_K = 4;
const PATTERNS = {
  bigdots: c => { c.arc(6, 6, 3.3, 0, 7); c.fill(); },
  back: c => { for (const o of [-12, 0, 12]) { c.moveTo(o - 2, -2); c.lineTo(o + 14, 14); } c.lineWidth = 3; c.stroke(); },
  bars: c => { c.rect(1.5, 0, 2.5, 12); c.rect(7.5, 0, 2.5, 12); c.fill(); },
  lines: c => { c.rect(0, 2, 12, 2); c.rect(0, 8, 12, 2); c.fill(); },
  grid: c => { c.rect(0, 5, 12, 1.8); c.rect(5, 0, 1.8, 12); c.fill(); },
  checker: c => { c.rect(0, 0, 6, 6); c.rect(6, 6, 6, 6); c.fill(); },
  zigzag: c => { for (const y of [3, 9]) { c.moveTo(-1, y + 2.5); c.lineTo(3, y - 1.5); c.lineTo(9, y + 1.5 + 2); c.lineTo(13, y - 1.5); } c.lineWidth = 1.7; c.stroke(); },
  waves: c => { for (const y of [3, 9]) { c.moveTo(-3, y); c.quadraticCurveTo(0, y - 4, 3, y); c.quadraticCurveTo(6, y + 4, 9, y); c.quadraticCurveTo(12, y - 4, 15, y); } c.lineWidth = 1.8; c.stroke(); },
  rings: c => { c.arc(6, 6, 3.6, 0, 7); c.lineWidth = 1.7; c.stroke(); },
  plus: c => { c.rect(5, 2, 2, 8); c.rect(2, 5, 8, 2); c.fill(); },
  triangles: c => { c.moveTo(6, 2); c.lineTo(10.5, 10); c.lineTo(1.5, 10); c.fill(); },
  diamonds: c => { c.moveTo(6, 1); c.lineTo(11, 6); c.lineTo(6, 11); c.lineTo(1, 6); c.fill(); }
};
const patternCache = [];
function patternOf(i, target) {
  if (!PALETTE[i][2]) return null;
  if (patternCache[i]) return patternCache[i];
  const tile = document.createElement('canvas');
  tile.width = tile.height = TILE * TILE_K;
  const c = tile.getContext('2d'), dark = luminance(COLORS[i]) < .2;
  c.scale(TILE_K, TILE_K);
  c.fillStyle = c.strokeStyle = dark ? 'rgba(255,255,255,.40)' : 'rgba(40,10,60,.30)';
  c.beginPath(); PATTERNS[PALETTE[i][2]](c);
  return patternCache[i] = target.createPattern(tile, 'repeat');
}

/* Zeichen für die Beschriftung, je Farbe eines, etwa 13 Einheiten groß */
const SYMBOLS = [
  'M5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0Z',
  'M0-6L6 5H-6Z',
  'M-5-5H5V5H-5Z',
  'M0-7L6 0L0 7L-6 0Z',
  'M0-7L1.8-2.300L6.700-2.200L2.800.9L4.100 5.700L0 2.900L-4.100 5.700L-2.800.9L-6.700-2.200L-1.800-2.300Z',
  'M-2-6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z',
  'M0 6C-10-1-5-7 0-2.500C5-7 10-1 0 6Z',
  'M-7-2.200H7V2.200H-7Z',
  'M-6-3.500L-3.500-6L0-2.500L3.500-6L6-3.500L2.500 0L6 3.500L3.500 6L0 2.500L-3.500 6L-6 3.500L-2.500 0Z',
  'M2-6A6.200 6.200 0 1 0 2 6A7.500 7.500 0 0 1 2-6Z',
  'M6 0A6 6 0 1 1-6 0A6 6 0 1 1 6 0ZM2.800 0A2.800 2.800 0 1 0-2.800 0A2.800 2.800 0 1 0 2.800 0Z',      // Ring
  'M0 6L-6-5H6Z',                                                                                          // Dreieck nach unten
  'M0-7C2.500-3 5-.5 5 2A5 5 0 0 1-5 2C-5-.5-2.500-3 0-7Z',                                                 // Tropfen
  'M2-7L-5 1.200H-.8L-2 7L5-1.700H.8Z',                                                                     // Blitz
  'M0-7L6 0H2.300V6H-2.300V0H-6Z',                                                                          // Pfeil nach oben
  'M0 7L-6 0H-2.300V-6H2.300V0H6Z',                                                                         // Pfeil nach unten
  'M-5-6H5L1.200 0L5 6H-5L-1.200 0Z',                                                                       // Sanduhr
  'M-3.200-5.600H3.200L6.400 0L3.200 5.600H-3.200L-6.400 0Z',                                               // Sechseck
  'M-6-5.500H-2.700V5.500H-6ZM-1.600-5.500H1.600V5.500H-1.600ZM2.700-5.500H6V5.500H2.700Z',                 // drei Balken
  'M-6 3A6 6 0 0 1 6 3Z',                                                                                  // Halbkreis
  'M0-6L6-1H4V6H-4V-1H-6Z',                                                                                // Haus
  'M-1 0A2.800 2.800 0 1 1-6.600 0A2.800 2.800 0 1 1-1 0ZM6.600 0A2.800 2.800 0 1 1 1 0A2.800 2.800 0 1 1 6.600 0Z',   // zwei Punkte
  'M-6-6H-1.800V1.800H6V6H-6Z',                                                                             // Winkel
  'M-5.500-5.500L0-1.500L5.500-5.500V-.5L0 3.500L-5.500-.5ZM-5.500 2L0 6L5.500 2V4.500L0 8.500L-5.500 4.500Z'   // Doppelwinkel
].map(d => new Path2D(d));
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWX';
