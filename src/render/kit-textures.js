/**
 * Textures of the workbench materials (see src/workshop/catalog.js), painted on canvases the
 * first time they are used. Every texture says how many centimeters one tile covers, so
 * cardboard, foam beads or duct tape keep their real scale on any part.
 *
 * The labels are generic designs made for RocketForge; no real brand is shown.
 */
import { noiseField, rng } from './textures.js';

const cache = new Map();

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  return t;
}

const hexToRgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const shade = (h, k) => `rgb(${hexToRgb(h).map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`;

/** Adds fine noise to what is already painted, `amount` in 0..255. */
function grain(ctx, w, h, amount, seed = 7, stretchX = 1, stretchY = 1) {
  const r = rng(seed), img = ctx.getImageData(0, 0, w, h), d = img.data;
  const cols = Math.ceil(w / stretchX), rows = Math.ceil(h / stretchY);
  const n = Float32Array.from({ length: cols * rows }, () => (r() - 0.5) * amount);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = n[Math.floor(y / stretchY) * cols + Math.floor(x / stretchX)], i = (y * w + x) * 4;
    d[i] += v; d[i + 1] += v; d[i + 2] += v;
  }
  ctx.putImageData(img, 0, 0);
}

/** Paints per pixel from f(u, v) -> [r, g, b] in 0..255. */
function pixels(ctx, w, h, f) {
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = f(x / w, y / h), i = (y * w + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

const fill = (ctx, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(0, 0, w, h); };

/** Repeats a drawing around the tile so its edges match. */
function wrapDraw(w, h, x, y, r, draw) {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
    if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) draw(x + dx, y + dy);
  }
}

/* ------------------------------------------------------------------ */
/* Tiling materials: [tile cm, painter(ctx, size, tone), bump?]        */
/* ------------------------------------------------------------------ */

const S = 512;
const TILES = {
  // Spiral wound paper tube: fibers and the diagonal seams
  spiral: [9, (c, s, tone = '#b89b72') => {
    fill(c, s, s, tone); grain(c, s, s, 26, 3, 7, 1); grain(c, s, s, 12, 5);
    c.lineWidth = 2;
    for (const [dx, a] of [[0, 0.5], [6, 0.18]]) {
      c.strokeStyle = `rgba(60,38,15,${a})`;
      for (const o of [-s, 0, s]) { c.beginPath(); c.moveTo(o + dx, 0); c.lineTo(o + s + dx, s); c.stroke(); }
    }
    const r = rng(4);
    for (let i = 0; i < 90; i++) { c.fillStyle = r() > 0.5 ? 'rgba(70,45,20,.35)' : 'rgba(255,240,210,.3)'; c.fillRect(r() * s, r() * s, 4 + r() * 8, 1); }
  }],
  cardstock: [8, (c, s, tone) => { fill(c, s, s, tone); grain(c, s, s, 12, 9); }],
  cardboard: [6, (c, s) => {
    fill(c, s, s, '#b98d5c'); grain(c, s, s, 20, 3, 1, 9); grain(c, s, s, 12, 5);
    for (let x = 0; x < s; x += s / 10) { const g = c.createLinearGradient(x, 0, x + s / 10, 0); g.addColorStop(0, 'rgba(70,40,10,.16)'); g.addColorStop(0.5, 'rgba(255,230,190,.12)'); g.addColorStop(1, 'rgba(70,40,10,.16)'); c.fillStyle = g; c.fillRect(x, 0, s / 10, s); }
  }],
  pizza: [16, (c, s) => {
    fill(c, s, s, '#efe6d5'); grain(c, s, s, 12, 3);
    c.fillStyle = '#c2410c'; c.font = `900 ${s * 0.2}px sans-serif`; c.textAlign = 'center'; c.fillText('PIZZA', s / 2, s * 0.32);
    c.beginPath(); c.moveTo(s * 0.5, s * 0.92); c.lineTo(s * 0.28, s * 0.5); c.quadraticCurveTo(s * 0.5, s * 0.4, s * 0.72, s * 0.5); c.closePath(); c.fillStyle = '#d97706'; c.fill();
    for (const [x, y] of [[0.45, 0.56], [0.58, 0.58], [0.5, 0.7]]) { c.beginPath(); c.arc(s * x, s * y, s * 0.035, 0, 7); c.fillStyle = '#b91c1c'; c.fill(); }
  }],
  cereal: [14, (c, s) => {
    const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#fbbf24'); g.addColorStop(1, '#f97316'); fill(c, s, s, g);
    c.fillStyle = '#1e3a8a'; c.font = `900 ${s * 0.17}px sans-serif`; c.textAlign = 'center'; c.fillText('CEREAL', s / 2, s * 0.28);
    const r = rng(2);
    for (let i = 0; i < 26; i++) { c.lineWidth = s * 0.018; c.strokeStyle = ['#92400e', '#b45309', '#fde68a'][i % 3]; c.beginPath(); c.arc(r() * s, s * (0.45 + r() * 0.5), s * 0.035, 0, 7); c.stroke(); }
  }],
  carton: [12, (c, s) => {
    fill(c, s, s, '#f8fafc'); c.fillStyle = '#1d4ed8'; c.fillRect(0, s * 0.62, s, s * 0.38);
    c.beginPath(); c.moveTo(0, s * 0.62); c.bezierCurveTo(s * 0.3, s * 0.5, s * 0.6, s * 0.75, s, s * 0.62); c.lineTo(s, s); c.lineTo(0, s); c.fill();
    c.fillStyle = '#1e3a8a'; c.font = `800 ${s * 0.15}px sans-serif`; c.textAlign = 'center'; c.fillText('LEITE', s / 2, s * 0.32); grain(c, s, s, 6);
  }],
  // Expanded polystyrene: packed beads
  styrofoam: [4, (c, s) => {
    fill(c, s, s, '#dfe4ea');
    const r = rng(11), d = s / 13;
    for (let j = 0; j < 15; j++) for (let i = 0; i < 13; i++) {
      const x = (i + (j % 2) / 2 + (r() - 0.5) * 0.4) * d, y = (j + (r() - 0.5) * 0.4) * d * 0.87, q = d * (0.5 + r() * 0.12);
      wrapDraw(s, s, x, y, q, (px, py) => {
        const g = c.createRadialGradient(px - q * 0.25, py - q * 0.25, 0, px, py, q);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#f5f7fa'); g.addColorStop(1, 'rgba(205,212,221,.9)');
        c.fillStyle = g; c.beginPath(); c.arc(px, py, q, 0, 7); c.fill();
      });
    }
  }, 0.03],
  foam: [3, (c, s, tone) => {
    fill(c, s, s, tone); grain(c, s, s, 18, 5, 2, 2);
    const r = rng(8);
    for (let i = 0; i < 900; i++) { c.fillStyle = r() > 0.4 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 3, 0, 7); c.fill(); }
  }, 0.015],
  foamboard: [8, (c, s, tone) => { fill(c, s, s, tone); grain(c, s, s, 6, 3); }],
  // Corrugated plastic: straight flutes seen through the skin
  flute: [4, (c, s, tone) => {
    fill(c, s, s, tone);
    const n = 10, w = s / n;
    for (let i = 0; i < n; i++) {
      const g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(0.14, 'rgba(0,0,0,.06)'); g.addColorStop(0.5, 'rgba(255,255,255,.2)'); g.addColorStop(0.86, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
      c.fillStyle = g; c.fillRect(i * w, 0, w, s);
    }
  }, 0.02],
  plastic: [6, (c, s, tone) => { fill(c, s, s, tone); grain(c, s, s, 5, 3); }],
  paint: [5, (c, s, tone) => { fill(c, s, s, tone); grain(c, s, s, 7, 3, 2, 2); }, 0.004],
  // Desktop 3D printing: 0.2 mm layers drawn a little larger so they can be seen
  printed: [1.2, (c, s, tone) => {
    fill(c, s, s, tone);
    for (let y = 0; y < s; y += s / 24) { const g = c.createLinearGradient(0, y, 0, y + s / 24); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(0.4, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = g; c.fillRect(0, y, s, s / 24); }
  }, 0.01],
  balsa: [7, (c, s) => {
    const n = noiseField(rng(5), 24), m = noiseField(rng(6), 6);
    pixels(c, s, s, (u, v) => { const k = 0.9 + 0.09 * Math.sin((u * 46 + n(u, v * 0.25) * 5) * 6.283) * 0.6 + 0.06 * m(u, v); return [238 * k, 216 * k, 172 * k]; });
    const r = rng(4); c.fillStyle = 'rgba(120,85,40,.35)'; for (let i = 0; i < 260; i++) c.fillRect(r() * s, r() * s, 1, 5 + r() * 14);
  }],
  wood: [10, (c, s, tone = '#c98d4b') => {
    const [R, G, B] = hexToRgb(tone), n = noiseField(rng(15), 8), m = noiseField(rng(16), 64);
    pixels(c, s, s, (u, v) => { const k = 0.8 + 0.18 * (0.5 + 0.5 * Math.sin((u * 14 + n(u, v * 0.5) * 3.2) * 6.283)) + 0.08 * m(u * 1, v * 0.125); return [R * k, G * k, B * k]; });
  }],
  mdf: [6, (c, s) => { fill(c, s, s, '#a87d50'); grain(c, s, s, 36, 3, 2, 2); grain(c, s, s, 18, 4); }],
  popsicle: [6, (c, s) => {
    fill(c, s, s, '#e4c592'); grain(c, s, s, 18, 3, 1, 14);
    for (let i = 0; i < 6; i++) { const x = i * s / 6; c.fillStyle = shade('#e4c592', 0.94 + (i % 3) * 0.05); c.globalAlpha = 0.5; c.fillRect(x, 0, s / 6, s); c.globalAlpha = 1; c.fillStyle = 'rgba(60,35,10,.75)'; c.fillRect(x, 0, 3, s); }
  }, 0.02],
  bamboo: [20, (c, s) => {
    fill(c, s, s, '#d2ae5e'); grain(c, s, s, 26, 3, 3, 60); grain(c, s, s, 10, 4);
    for (const y of [s * 0.25, s * 0.75]) { const g = c.createLinearGradient(0, y - 14, 0, y + 14); g.addColorStop(0, 'rgba(90,60,15,0)'); g.addColorStop(0.45, 'rgba(90,60,15,.65)'); g.addColorStop(0.55, 'rgba(255,240,190,.55)'); g.addColorStop(1, 'rgba(90,60,15,0)'); c.fillStyle = g; c.fillRect(0, y - 14, s, 28); }
  }, 0.03],
  carbon: [1.6, (c, s) => {
    const n = 8, w = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const warp = ((x - y) % 4 + 4) % 4 < 2;
      const g = warp ? c.createLinearGradient(x * w, 0, (x + 1) * w, 0) : c.createLinearGradient(0, y * w, 0, (y + 1) * w);
      g.addColorStop(0, '#0a0c10'); g.addColorStop(0.5, warp ? '#3a404b' : '#262b34'); g.addColorStop(1, '#0a0c10');
      c.fillStyle = g; c.fillRect(x * w, y * w, w, w);
    }
  }, 0.004],
  fiberglass: [2, (c, s, tone = '#d9e6c8') => {
    fill(c, s, s, tone); const n = 16, w = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.22)' : 'rgba(60,80,30,.12)'; c.fillRect(x * w + 1, y * w + 1, w - 2, w - 2); }
  }],
  metal: [6, (c, s, tone = '#c9d0d8') => { fill(c, s, s, tone); grain(c, s, s, 26, 3, 1, 90); grain(c, s, s, 8, 4); }],
  tin: [11, (c, s) => {
    fill(c, s, s, '#c4cad1'); grain(c, s, s, 18, 3, 1, 60);
    for (let i = 0; i < 12; i++) { const y = s * (0.25 + i * 0.045), g = c.createLinearGradient(0, y, 0, y + s * 0.045); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.5, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = g; c.fillRect(0, y, s, s * 0.045); }
  }],
  // Tennis ball felt
  felt: [5, (c, s) => {
    fill(c, s, s, '#c6dc3c');
    const r = rng(21); c.lineWidth = 1;
    for (let i = 0; i < 5200; i++) { const x = r() * s, y = r() * s, a = r() * 6.3; c.strokeStyle = r() > 0.5 ? 'rgba(240,255,140,.35)' : 'rgba(95,115,10,.3)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); c.stroke(); }
  }, 0.04],
  // Duct tape: cloth threads under a shiny skin
  duct: [2, (c, s, tone) => {
    fill(c, s, s, tone); const n = 32, w = s / n;
    for (let i = 0; i < n; i++) { c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(i * w, 0, 1.5, s); c.fillRect(0, i * w, s, 1.5); c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect(i * w + 2, 0, 1.5, s); c.fillRect(0, i * w + 2, s, 1.5); }
  }, 0.008],
  masking: [3, (c, s, tone) => { fill(c, s, s, tone); grain(c, s, s, 22, 3, 2, 26); }, 0.01],
  foil: [9, (c, s) => {
    fill(c, s, s, '#c6ccd4'); const r = rng(31);
    for (let i = 0; i < 260; i++) {
      const x = r() * s, y = r() * s, q = 14 + r() * 50, a = r() * 6.3;
      wrapDraw(s, s, x, y, q, (px, py) => {
        c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${0.1 + r() * 0.35})` : `rgba(70,80,95,${0.08 + r() * 0.25})`;
        c.beginPath(); c.moveTo(px + Math.cos(a) * q, py + Math.sin(a) * q); c.lineTo(px + Math.cos(a + 2.3) * q, py + Math.sin(a + 2.3) * q * 0.5); c.lineTo(px + Math.cos(a + 4) * q * 0.7, py + Math.sin(a + 4) * q); c.fill();
      });
    }
  }, 0.03],
  news: [14, (c, s) => {
    fill(c, s, s, '#ded9cc'); grain(c, s, s, 14, 3); const r = rng(5);
    const cols = 3, w = s / cols;
    for (let k = 0; k < cols; k++) {
      c.fillStyle = '#1f2328'; c.font = `900 ${s * 0.05}px serif`; c.textAlign = 'left';
      c.fillText(['NOTÍCIAS', 'FOGUETE', 'CIÊNCIA'][k], k * w + 8, s * 0.07 + k * s * 0.22);
      for (let y = 0; y < 50; y++) { const yy = y * s / 50; if (Math.abs(yy - s * 0.05 - k * s * 0.22) < s * 0.05) continue; let x = k * w + 8; while (x < (k + 1) * w - 16) { const q = 5 + r() * 16; c.fillStyle = 'rgba(35,38,42,.62)'; c.fillRect(x, yy + 3, Math.min(q, (k + 1) * w - 10 - x), 3.4); x += q + 4; } }
    }
    c.fillStyle = '#8d8a81'; c.fillRect(w + 10, s * 0.55, w - 22, s * 0.2);
  }],
  gift: [8, (c, s) => {
    fill(c, s, s, '#be123c'); const r = rng(9);
    for (let i = 0; i < 16; i++) { const x = (i % 4 + 0.5 + (Math.floor(i / 4) % 2) * 0.5) * s / 4, y = (Math.floor(i / 4) + 0.5) * s / 4; wrapDraw(s, s, x, y, 40, (px, py) => star(c, px, py, 24 + r() * 5, i % 2 ? '#fde047' : '#fff1f2')); }
  }],
  stars: [10, (c, s) => {
    fill(c, s, s, '#1e1b4b'); const r = rng(13);
    for (let i = 0; i < 34; i++) { const x = r() * s, y = r() * s, q = 5 + r() * 20; wrapDraw(s, s, x, y, q, (px, py) => star(c, px, py, q, ['#fde047', '#f8fafc', '#a5b4fc'][i % 3])); }
  }],
  checker: [5, (c, s) => { fill(c, s, s, '#f8fafc'); c.fillStyle = '#111827'; const w = s / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) c.fillRect(x * w, y * w, w, w); }],
  stripes: [6, (c, s) => { fill(c, s, s, '#f8fafc'); c.fillStyle = '#dc2626'; c.fillRect(0, 0, s, s * 0.34); c.fillStyle = '#1d4ed8'; c.fillRect(0, s * 0.5, s, s * 0.16); }],
  flames: [12, (c, s) => {
    fill(c, s, s, '#111827');
    for (const [h, col] of [[0.8, '#dc2626'], [0.62, '#f97316'], [0.42, '#fde047']]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, s);
      const n = 6, w = s / n;
      for (let i = 0; i < n; i++) { const t = s - s * h * (0.7 + 0.3 * ((i * 7) % 5) / 4); c.bezierCurveTo(i * w + w * 0.1, s * 0.75, i * w + w * 0.25, t + s * 0.2, i * w + w * 0.55, t); c.bezierCurveTo(i * w + w * 0.55, t + s * 0.2, i * w + w * 0.9, s * 0.72, (i + 1) * w, s * 0.86); }
      c.lineTo(s, s); c.closePath(); c.fill();
    }
  }],
  hazard: [7, (c, s) => { fill(c, s, s, '#facc15'); c.strokeStyle = '#111827'; c.lineWidth = s * 0.34; for (const o of [-s, 0, s]) { c.beginPath(); c.moveTo(o - 90, -90); c.lineTo(o + s + 90, s + 90); c.stroke(); } }],
  cloth: [2, (c, s, tone) => { fill(c, s, s, tone); const n = 8, w = s / n; c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 2; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * w, 0); c.lineTo(i * w, s); c.moveTo(0, i * w); c.lineTo(s, i * w); c.stroke(); } grain(c, s, s, 8, 3); }],
  clay: [5, (c, s, tone) => { fill(c, s, s, tone); const n = noiseField(rng(3), 7); const [R, G, B] = hexToRgb(tone); pixels(c, s, s, (u, v) => { const k = 0.86 + 0.24 * n(u, v); return [Math.min(255, R * k), Math.min(255, G * k), Math.min(255, B * k)]; }); }, 0.05],
  sand: [3, (c, s, tone) => { fill(c, s, s, tone); grain(c, s, s, 90, 3, 2, 2); }, 0.01],
  stone: [6, (c, s) => { const n = noiseField(rng(3), 8), m = noiseField(rng(4), 48); pixels(c, s, s, (u, v) => { const k = 105 + 55 * n(u, v) + 45 * m(u, v); return [k, k * 0.98, k * 0.94]; }); }, 0.03],
  straw: [3, (c, s, tone) => { fill(c, s, s, '#f8fafc'); c.strokeStyle = tone; c.lineWidth = s * 0.24; for (const o of [-s, 0, s]) { c.beginPath(); c.moveTo(o - 40, -40); c.lineTo(o + s + 40, s + 40); c.stroke(); } }],
  cd: [12, (c, s) => {
    const g = c.createConicGradient ? c.createConicGradient(0.4, s / 2, s / 2) : c.createLinearGradient(0, 0, s, s);
    ['#c7d2e0', '#a78bfa', '#67e8f9', '#e2e8f0', '#86efac', '#fde68a', '#fca5a5', '#e2e8f0', '#c7d2e0'].forEach((k, i) => g.addColorStop(i / 8, k));
    fill(c, s, s, g); c.strokeStyle = 'rgba(255,255,255,.16)'; for (let r = 40; r < s; r += 5) { c.beginPath(); c.arc(s / 2, s / 2, r, 0, 7); c.stroke(); }
  }],
  xray: [20, (c, s) => {
    fill(c, s, s, '#0b1a2a'); c.strokeStyle = 'rgba(200,225,240,.5)'; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) { c.lineWidth = 15; c.beginPath(); c.ellipse(s / 2, s * (0.16 + i * 0.11), s * 0.36, s * 0.1, 0, Math.PI * 0.05, Math.PI * 0.95); c.stroke(); }
    c.fillStyle = 'rgba(220,235,245,.55)'; for (let i = 0; i < 13; i++) c.fillRect(s * 0.46, i * s / 13, s * 0.08, s / 16);
  }],
  ruler: [10, (c, s, tone = '#fef3c7') => {
    fill(c, s, s, tone); c.fillStyle = '#1f2937'; c.font = `600 ${s * 0.05}px sans-serif`; c.textAlign = 'center';
    for (let i = 0; i < 100; i++) { const x = i * s / 100, h = i % 10 === 0 ? 0.11 : i % 5 === 0 ? 0.08 : 0.05; c.fillRect(x, 0, 2, s * h); if (i % 10 === 0) c.fillText(String(i / 10), x + s * 0.03, s * 0.16); }
  }],
  card: [8.5, (c, s) => {
    const g = c.createLinearGradient(0, 0, s, s); g.addColorStop(0, '#312e81'); g.addColorStop(1, '#0891b2'); fill(c, s, s, g);
    c.fillStyle = '#eab308'; c.fillRect(s * 0.1, s * 0.3, s * 0.15, s * 0.12); c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 4; i++) c.fillRect(s * (0.1 + i * 0.2), s * 0.56, s * 0.15, s * 0.05);
  }],
  pcb: [3, (c, s) => {
    fill(c, s, s, '#166534'); const r = rng(6); c.strokeStyle = '#22c55e'; c.lineWidth = 4;
    for (let i = 0; i < 14; i++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 90, y); c.lineTo(x + 130, y + 40); c.stroke(); }
    c.fillStyle = '#0f172a'; c.fillRect(s * 0.3, s * 0.3, s * 0.35, s * 0.3); c.fillStyle = '#cbd5e1'; for (let i = 0; i < 6; i++) { c.fillRect(s * (0.32 + i * 0.055), s * 0.26, 10, 18); c.fillRect(s * (0.32 + i * 0.055), s * 0.605, 10, 18); }
  }],
};
TILES.rubber = [6, TILES.plastic[1]];
TILES.glass = TILES.rubber;

function star(c, x, y, q, col) {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? q * 0.42 : q; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.fill();
}

/** Tiling texture of a surface: { map, tile, bump } or null for plain or clear surfaces. */
export function surfaceTexture(surface, tone) {
  const def = TILES[surface];
  if (!def) return null;
  const key = `${surface}|${tone || ''}`;
  if (!cache.has(key)) {
    const size = ['plastic', 'cardstock', 'paint', 'foamboard', 'rubber', 'glass'].includes(surface) ? 128 : S;
    const [c, ctx] = makeCanvas(size);
    def[1](ctx, size, tone);
    const map = toTexture(c);
    cache.set(key, { map, tile: def[0], bump: def[2] || 0, canvas: c });
  }
  return cache.get(key);
}

/* ------------------------------------------------------------------ */
/* Cut edges of sheets: u along the edge (tile cm), v = thickness      */
/* ------------------------------------------------------------------ */

const EDGES = {
  flute: [0.8, (c, w, h, tone) => { fill(c, w, h, shade(tone, 0.25)); c.fillStyle = tone; c.fillRect(0, 0, w, h * 0.16); c.fillRect(0, h * 0.84, w, h * 0.16); for (let i = 0; i < 2; i++) c.fillRect(i * w / 2, 0, w * 0.07, h); }],
  cardboard: [1.4, (c, w, h) => { fill(c, w, h, '#4e3517'); c.strokeStyle = '#cda06c'; c.lineWidth = h * 0.14; c.beginPath(); for (let x = 0; x <= w; x++) c.lineTo(x, h / 2 + Math.sin(x / w * 6.283 * 2) * h * 0.3); c.stroke(); c.fillStyle = '#cda06c'; c.fillRect(0, 0, w, h * 0.13); c.fillRect(0, h * 0.87, w, h * 0.13); }],
  foamboard: [3, (c, w, h, tone) => { fill(c, w, h, '#f1f5f9'); grain(c, w, h, 22, 3, 3, 3); c.fillStyle = shade(tone, 0.75); c.fillRect(0, 0, w, h * 0.06); c.fillRect(0, h * 0.94, w, h * 0.06); }],
  wood: [4, (c, w, h) => { ['#d9ae74', '#a8743c', '#e2bd87', '#a8743c', '#d9ae74'].forEach((k, i) => { c.fillStyle = k; c.fillRect(0, i * h / 5, w, h / 5 + 1); }); grain(c, w, h, 20, 3, 6, 1); }],
  pizza: [1, (c, w, h) => { fill(c, w, h, '#8a6233'); c.fillStyle = '#efe6d5'; c.fillRect(0, 0, w, h * 0.2); }],
};

export function edgeTexture(surface, tone) {
  const def = EDGES[surface];
  if (!def) return null;
  const key = `edge|${surface}|${tone || ''}`;
  if (!cache.has(key)) {
    const [c, ctx] = makeCanvas(256, 64);
    def[1](ctx, 256, 64, tone || '#ffffff');
    cache.set(key, { map: toTexture(c), tile: def[0] });
  }
  return cache.get(key);
}

/* ------------------------------------------------------------------ */
/* Printed wraps: one picture around the whole object                  */
/* ------------------------------------------------------------------ */

function bubbles(c, w, h, col, n, seed) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const q = 3 + r() * h * 0.06; c.fillStyle = col; c.globalAlpha = 0.25 + r() * 0.5; const y = r() * h; wrapDraw(w, h * 9, r() * w, y, q, (x, yy) => { c.beginPath(); c.arc(x, yy, q, 0, 7); c.fill(); }); }
  c.globalAlpha = 1;
}
function words(c, w, h, text, size, col, y = 0.62, outline = null) {
  c.font = `italic 900 ${h * size}px "Arial Black", Impact, sans-serif`; c.textAlign = 'center';
  for (const x of [w * 0.25, w * 0.75]) {
    if (outline) { c.lineWidth = h * 0.06; c.strokeStyle = outline; c.lineJoin = 'round'; c.strokeText(text, x, h * y); }
    c.fillStyle = col; c.fillText(text, x, h * y);
  }
}
function smallPrint(c, w, h, col) {
  c.fillStyle = col;
  for (const x0 of [w * 0.005, w * 0.505]) {
    for (let i = 0; i < 9; i++) c.fillRect(x0, h * (0.12 + i * 0.05), w * (0.035 + (i % 3) * 0.008), h * 0.018);
    c.fillStyle = '#ffffff'; c.fillRect(x0, h * 0.62, w * 0.055, h * 0.26); c.fillStyle = '#111827';
    for (let i = 0; i < 16; i++) if (i % 3) c.fillRect(x0 + w * 0.004 + i * w * 0.0029, h * 0.65, w * (i % 2 ? 0.0011 : 0.002), h * 0.17);
    c.fillStyle = col;
  }
}
const gradient = (c, h, ...stops) => { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };

const WRAPS = {
  cola: (c, w, h) => { fill(c, w, h, gradient(c, h, '#4a0d12', '#7f1420', '#4a0d12')); bubbles(c, w, h, '#f59e0b', 60, 3); c.fillStyle = '#f59e0b'; c.fillRect(0, 0, w, h * 0.05); c.fillRect(0, h * 0.95, w, h * 0.05); words(c, w, h, 'COLA', 0.46, '#fff7e6', 0.64, '#2a0508'); smallPrint(c, w, h, '#fde68a'); },
  guarana: (c, w, h) => { fill(c, w, h, gradient(c, h, '#0f7a3a', '#22a455', '#0c5f2d')); const r = rng(8); for (let i = 0; i < 22; i++) { c.fillStyle = '#dc2626'; const x = r() * w, y = r() * h; c.beginPath(); c.arc(x, y, h * 0.06, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(x, y + 2, h * 0.02, 0, 7); c.fill(); } words(c, w, h, 'GUARANÁ', 0.3, '#fef9c3', 0.6, '#064e2b'); smallPrint(c, w, h, '#dcfce7'); },
  orange: (c, w, h) => { fill(c, w, h, gradient(c, h, '#fb923c', '#f97316', '#ea580c')); for (const x of [0.5, 0]) { c.fillStyle = '#fed7aa'; c.beginPath(); c.arc(w * x + (x ? 0 : w * 0.99), h * 0.5, h * 0.4, 0, 7); c.fill(); } bubbles(c, w, h, '#fff7ed', 40, 5); words(c, w, h, 'LARANJA', 0.3, '#ffffff', 0.6, '#9a3412'); smallPrint(c, w, h, '#fff7ed'); },
  lemon: (c, w, h) => { fill(c, w, h, gradient(c, h, '#a3e635', '#4d7c0f')); bubbles(c, w, h, '#fefce8', 60, 5); words(c, w, h, 'LIMÃO', 0.38, '#fefce8', 0.62, '#365314'); smallPrint(c, w, h, '#ecfccb'); },
  classic: (c, w, h) => { fill(c, w, h, '#f5ead2'); c.fillStyle = '#7f1d1d'; c.fillRect(0, h * 0.12, w, h * 0.76); c.fillStyle = '#d4a94a'; c.fillRect(0, h * 0.16, w, h * 0.03); c.fillRect(0, h * 0.81, w, h * 0.03); words(c, w, h, 'REFRI', 0.4, '#f5ead2', 0.64); smallPrint(c, w, h, '#f5ead2'); },
  returnable: (c, w, h) => { fill(c, w, h, '#f8fafc'); c.fillStyle = '#9f1239'; c.fillRect(0, h * 0.7, w, h * 0.3); words(c, w, h, 'COLA', 0.4, '#9f1239', 0.52); c.font = `800 ${h * 0.12}px sans-serif`; c.fillStyle = '#fff'; for (const x of [0.25, 0.75]) c.fillText('RETORNÁVEL', w * x, h * 0.89); smallPrint(c, w, h, '#475569'); },
  water: (c, w, h) => { fill(c, w, h, gradient(c, h, '#e0f2fe', '#7dd3fc', '#0284c7')); c.fillStyle = '#f8fafc'; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(i * w / 8 - w / 16, h * 0.75); c.lineTo(i * w / 8, h * (0.4 - (i % 2) * 0.12)); c.lineTo(i * w / 8 + w / 16, h * 0.75); c.fill(); } words(c, w, h, 'ÁGUA', 0.36, '#0c4a6e', 0.6, '#f0f9ff'); smallPrint(c, w, h, '#075985'); },
  sport: (c, w, h) => { fill(c, w, h, '#f59e0b'); c.fillStyle = '#111827'; for (let i = -2; i < 14; i++) { c.beginPath(); c.moveTo(i * w / 10, 0); c.lineTo(i * w / 10 + w / 22, 0); c.lineTo(i * w / 10 - w / 14 + w / 22, h); c.lineTo(i * w / 10 - w / 14, h); c.fill(); } words(c, w, h, 'SPORT', 0.4, '#ffffff', 0.64, '#111827'); },
  colacan: (c, w, h) => { fill(c, w, h, gradient(c, h, '#c9d0d8', '#7f1420', '#7f1420', '#5b0f18', '#c9d0d8')); bubbles(c, w, h, '#f59e0b', 70, 3); words(c, w, h, 'COLA', 0.3, '#fff7e6', 0.58, '#2a0508'); smallPrint(c, w, h * 0.9, '#fde68a'); },
  energycan: (c, w, h) => { fill(c, w, h, gradient(c, h, '#c9d0d8', '#0f172a', '#0f172a', '#0f172a', '#c9d0d8')); c.fillStyle = '#84cc16'; for (const x of [0.25, 0.75]) { c.beginPath(); [[0.02, -0.33], [-0.05, 0.02], [0, 0.02], [-0.03, 0.32], [0.06, -0.06], [0.01, -0.06], [0.05, -0.33]].forEach(([a, b]) => c.lineTo(w * (x + a), h * (0.5 + b))); c.fill(); } smallPrint(c, w, h * 0.9, '#94a3b8'); },
  snack: (c, w, h) => { fill(c, w, h, gradient(c, h, '#15803d', '#facc15', '#f59e0b')); const r = rng(3); for (let i = 0; i < 16; i++) { c.save(); c.translate(r() * w, h * (0.62 + r() * 0.3)); c.rotate(r() * 3); c.fillStyle = '#fde68a'; c.strokeStyle = '#b45309'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, w * 0.045, h * 0.05, 0, 0, 7); c.fill(); c.stroke(); c.restore(); } words(c, w, h, 'BATATA', 0.13, '#ffffff', 0.4, '#14532d'); smallPrint(c, w, h * 0.5, '#14532d'); },
  motor: (c, w, h, tone) => { fill(c, w, h, '#d8c39d'); c.fillStyle = tone; c.fillRect(0, h * 0.2, w, h * 0.5); c.font = `800 ${h * 0.2}px sans-serif`; c.fillStyle = '#fff'; c.textAlign = 'center'; for (const x of [0.25, 0.75]) c.fillText('MOTOR', w * x, h * 0.52); grain(c, w, h, 14, 3); },
};

/** Printed wrap (label, can or box print): u goes once around the object, v from bottom to top. */
export function wrapTexture(name, tone) {
  if (!WRAPS[name]) return null;
  const key = `wrap|${name}|${tone || ''}`;
  if (!cache.has(key)) {
    const w = 1024, h = name.endsWith('can') || name === 'snack' ? 512 : 256;
    const [c, ctx] = makeCanvas(w, h);
    WRAPS[name](ctx, w, h, tone);
    cache.set(key, { map: toTexture(c) });
  }
  return cache.get(key);
}
